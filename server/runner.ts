import { spawn, type ChildProcess } from "child_process";
import { randomUUID } from "crypto";
import fs from "fs";
import path from "path";
import { checkSyntax } from "./agent";
import { config } from "./config";
import { HttpError } from "./errors";
import { materializeProject, normalizeRelPath, projectDir, removeProjectDir } from "./files";
import { broadcastProject } from "./realtime";
import { addActivity, saveState, state, type ProjectRecord } from "./store";

export const MAX_RUNNING_PER_USER = 2;
export const MAX_RUNNING_TOTAL = 6;
export const TOKEN_PATTERN = /^\d{5,}:[A-Za-z0-9_-]{20,}$/;
export const OWNER_ID_PATTERN = /^\d{3,20}$/;

interface RuntimeState {
  child: ChildProcess | null;
  installing: boolean;
  busy: boolean;
  stopRequested: boolean;
  logs: string[];
  startedAt: number | null;
}

const runtimes = new Map<string, RuntimeState>();
let shuttingDown = false;

/** Stop every child process without marking projects as stopped, so they resume after the next boot. */
export async function shutdownAllBots(): Promise<void> {
  shuttingDown = true;
  const children: ChildProcess[] = [];
  for (const runtime of runtimes.values()) {
    runtime.stopRequested = true;
    if (runtime.child && runtime.child.exitCode === null) children.push(runtime.child);
  }
  for (const child of children) {
    try { child.kill("SIGTERM"); } catch { /* ignore */ }
  }
  if (children.length) {
    await new Promise<void>((resolve) => {
      let remaining = children.length;
      const timer = setTimeout(() => {
        for (const child of children) {
          try { if (child.exitCode === null) child.kill("SIGKILL"); } catch { /* ignore */ }
        }
        resolve();
      }, 2500);
      timer.unref?.();
      for (const child of children) {
        child.once("exit", () => {
          remaining -= 1;
          if (remaining <= 0) {
            clearTimeout(timer);
            resolve();
          }
        });
      }
    });
  }
}

function runtimeOf(projectId: string): RuntimeState {
  let runtime = runtimes.get(projectId);
  if (!runtime) {
    runtime = { child: null, installing: false, busy: false, stopRequested: false, logs: [], startedAt: null };
    runtimes.set(projectId, runtime);
  }
  return runtime;
}

export function isRunning(projectId: string): boolean {
  const child = runtimes.get(projectId)?.child;
  return Boolean(child && child.exitCode === null && !child.killed);
}

export function getLogs(projectId: string): string[] {
  return runtimeOf(projectId).logs.slice();
}

export function runningStats(): { running: number; installing: number; total: number } {
  let running = 0;
  let installing = 0;
  for (const project of state.projects) {
    if (isRunning(project.id)) running += 1;
    if (runtimes.get(project.id)?.installing) installing += 1;
  }
  return { running, installing, total: running + installing };
}

export function runningCountForUser(userId: string): number {
  return state.projects.filter((p) => p.userId === userId && isRunning(p.id)).length;
}

function stripAnsi(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/\u001b\[[0-9;]*[A-Za-z]/g, "");
}

function appendLog(projectId: string, line: string): void {
  const clean = stripAnsi(line).replace(/\r$/, "");
  if (!clean.trim()) return;
  const runtime = runtimeOf(projectId);
  runtime.logs.push(clean);
  if (runtime.logs.length > 400) runtime.logs.splice(0, runtime.logs.length - 400);
  broadcastProject(projectId, { type: "log", line: clean });
}

function attachLineReader(stream: NodeJS.ReadableStream | null, onLine: (line: string) => void): void {
  if (!stream) return;
  let buffer = "";
  stream.on("data", (chunk: Buffer | string) => {
    buffer += chunk.toString();
    let index = buffer.indexOf("\n");
    while (index !== -1) {
      onLine(buffer.slice(0, index).replace(/\r$/, ""));
      buffer = buffer.slice(index + 1);
      index = buffer.indexOf("\n");
    }
    if (buffer.length > 8000) {
      onLine(buffer);
      buffer = "";
    }
  });
  stream.on("end", () => {
    if (buffer.trim()) onLine(buffer);
    buffer = "";
  });
}

function childEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const allow = [
    "PATH", "Path", "HOME", "USERPROFILE", "SystemRoot", "SYSTEMROOT", "windir", "WINDIR",
    "TEMP", "TMP", "TMPDIR", "APPDATA", "LOCALAPPDATA", "ComSpec", "COMSPEC", "LANG", "LC_ALL",
    "SHELL", "XDG_CACHE_HOME", "npm_config_cache", "NPM_CONFIG_CACHE",
  ];
  const env: NodeJS.ProcessEnv = {};
  for (const key of allow) {
    if (process.env[key] !== undefined) env[key] = process.env[key];
  }
  env.NODE_ENV = "production";
  env.FORCE_COLOR = "0";
  env.NO_COLOR = "1";
  return { ...env, ...extra };
}

function npmSpawn(args: string[], cwd: string) {
  const isWindows = process.platform === "win32";
  return spawn(isWindows ? "npm.cmd" : "npm", args, {
    cwd,
    env: childEnv(),
    shell: isWindows,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function setStatus(project: ProjectRecord, status: ProjectRecord["status"], extra: { lastError?: string | null } = {}): Promise<void> {
  project.status = status;
  if (extra.lastError !== undefined) project.lastError = extra.lastError;
  project.updatedAt = new Date().toISOString();
  broadcastProject(project.id, { type: "status", status: project.status, lastError: project.lastError, startedAt: project.startedAt });
  await saveState();
}

function needsInstall(project: ProjectRecord): boolean {
  const dir = projectDir(project.id);
  const telegrafDir = path.join(dir, "node_modules", "telegraf");
  const pkg = path.join(dir, "package.json");
  return !fs.existsSync(telegrafDir) || !fs.existsSync(pkg);
}

async function runNpmInstall(project: ProjectRecord): Promise<{ ok: boolean; error?: string }> {
  const runtime = runtimeOf(project.id);
  runtime.installing = true;
  try {
    await setStatus(project, "installing", { lastError: null });
    await materializeProject(project);
    appendLog(project.id, "[install] npm install --no-audit --no-fund --omit=dev");
    const result = await new Promise<{ code: number | null; error?: string }>((resolve) => {
      let child: ChildProcess;
      try {
        child = npmSpawn(["install", "--no-audit", "--no-fund", "--omit=dev"], projectDir(project.id));
      } catch (error: any) {
        resolve({ code: 1, error: error.message });
        return;
      }
      const timer = setTimeout(() => {
        appendLog(project.id, "[install] timed out after 4 minutes");
        try { child.kill("SIGKILL"); } catch { /* ignore */ }
      }, 240_000);
      attachLineReader(child.stdout, (line) => appendLog(project.id, line));
      attachLineReader(child.stderr, (line) => appendLog(project.id, line));
      child.on("error", (error) => {
        clearTimeout(timer);
        resolve({ code: 1, error: error.message });
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve({ code });
      });
    });
    if (result.code === 0) {
      project.installedAt = new Date().toISOString();
      appendLog(project.id, "[install] dependencies installed");
      await addActivity("install", `Installed dependencies for ${project.name}`, project.userId, project.id, false);
      await setStatus(project, "stopped", { lastError: null });
      return { ok: true };
    }
    const message = result.error || "npm install failed — check the output above.";
    appendLog(project.id, `[install] failed: ${message}`);
    await addActivity("error", `Install failed for ${project.name}: ${message}`, project.userId, project.id, false);
    await setStatus(project, "error", { lastError: message });
    return { ok: false, error: message };
  } finally {
    runtime.installing = false;
  }
}

export async function installProject(project: ProjectRecord): Promise<{ ok: boolean; error?: string }> {
  const runtime = runtimeOf(project.id);
  if (runtime.installing) throw new HttpError(409, "Dependencies are already being installed.");
  if (runtime.busy && !runtime.installing) throw new HttpError(409, "The bot is currently starting. Try again in a moment.");
  if (isRunning(project.id)) throw new HttpError(409, "Stop the bot before reinstalling dependencies.");
  return runNpmInstall(project);
}

export async function startProject(project: ProjectRecord): Promise<void> {
  const runtime = runtimeOf(project.id);
  if (runtime.busy || runtime.installing || isRunning(project.id)) return;
  runtime.busy = true;
  runtime.stopRequested = false;
  try {
    for (const core of ["package.json", "config.js", "index.js", "commands.js"]) {
      if (project.files[core] === undefined) {
        await setStatus(project, "error", { lastError: `Missing core file: ${core}` });
        appendLog(project.id, `[runner] cannot start: missing ${core}`);
        return;
      }
    }
    for (const file of ["package.json", "config.js", "index.js", "commands.js"]) {
      const check = checkSyntax(file, project.files[file]);
      if (!check.ok) {
        const message = `Syntax error in ${file}: ${check.error}`;
        appendLog(project.id, `[runner] ${message}`);
        await addActivity("error", `${project.name}: ${message}`, project.userId, project.id, false);
        await setStatus(project, "error", { lastError: message });
        return;
      }
    }
    await materializeProject(project);
    if (needsInstall(project)) {
      appendLog(project.id, "[runner] dependencies missing — installing before start");
      const install = await runNpmInstall(project);
      if (!install.ok) return;
    }
    if (runtime.stopRequested) {
      await setStatus(project, "stopped");
      return;
    }
    appendLog(project.id, `[runner] starting ${project.name}...`);
    await setStatus(project, "starting", { lastError: null });
    const botEnv: Record<string, string> = {
      BOT_TOKEN: project.token,
      OWNER_ID: project.ownerId,
      BOT_NAME: project.name,
      TELEGRAM_API_BASE: config.telegramApiBase,
    };
    // Only override the bot's built-in AI provider chain when the server operator
    // explicitly configured an endpoint (local tests/dev). Production bots use the chain.
    if (config.aiBaseUrlExplicit) botEnv.AI_BASE_URL = config.aiBaseUrl;
    const child = spawn(process.execPath, ["index.js"], {
      cwd: projectDir(project.id),
      env: childEnv(botEnv),
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    runtime.child = child;
    runtime.startedAt = Date.now();
    runtime.stopRequested = false;
    project.startedAt = new Date().toISOString();
    await addActivity("start", `Started ${project.name}`, project.userId, project.id, false);
    await setStatus(project, "running", { lastError: null });

    attachLineReader(child.stdout, (line) => appendLog(project.id, line));
    attachLineReader(child.stderr, (line) => appendLog(project.id, line));

    child.on("error", async (error) => {
      runtime.child = null;
      runtime.startedAt = null;
      project.startedAt = null;
      appendLog(project.id, `[runner] process error: ${error.message}`);
      await setStatus(project, "error", { lastError: error.message });
    });

    let finalizing = false;
    child.on("exit", async (code, signal) => {
      if (finalizing) return;
      finalizing = true;
      if (shuttingDown) {
        if (runtime.child === child) runtime.child = null;
        return;
      }
      const requested = runtime.stopRequested;
      if (runtime.child === child) {
        runtime.child = null;
        runtime.startedAt = null;
      }
      project.startedAt = null;
      if (requested) {
        appendLog(project.id, "[runner] bot stopped");
        await addActivity("stop", `Stopped ${project.name}`, project.userId, project.id, false);
        await setStatus(project, "stopped");
        return;
      }
      const suffix = signal ? `signal ${signal}` : `code ${code}`;
      const message = `Bot process exited unexpectedly (${suffix}).`;
      appendLog(project.id, `[runner] ${message}`);
      await addActivity("error", `${project.name}: ${message}`, project.userId, project.id, false);
      if (code === 0) await setStatus(project, "stopped", { lastError: null });
      else await setStatus(project, "error", { lastError: message });
    });
  } catch (error: any) {
    appendLog(project.id, `[runner] failed to start: ${error.message}`);
    await setStatus(project, "error", { lastError: error.message || "Failed to start bot" });
  } finally {
    runtime.busy = false;
  }
}

export async function stopProject(project: ProjectRecord): Promise<void> {
  const runtime = runtimeOf(project.id);
  runtime.stopRequested = true;
  const child = runtime.child;
  if (child && child.exitCode === null) {
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        try { child.kill("SIGKILL"); } catch { /* ignore */ }
        finish();
      }, 5000);
      child.once("exit", finish);
      try {
        child.kill("SIGTERM");
      } catch {
        finish();
      }
    });
  }
  if (runtime.child) {
    runtime.child = null;
  }
  runtime.startedAt = null;
  if (shuttingDown) return;
  if (project.status !== "stopped" || project.startedAt) {
    if (!runtime.busy) {
      project.startedAt = null;
      await addActivity("stop", `Stopped ${project.name}`, project.userId, project.id, false);
      await setStatus(project, "stopped");
    }
  } else if (project.status === "stopped") {
    broadcastProject(project.id, { type: "status", status: "stopped", lastError: project.lastError, startedAt: null });
  }
}

export async function deleteProjectRuntime(project: ProjectRecord): Promise<void> {
  try {
    await stopProject(project);
  } catch {
    /* ignore */
  }
  runtimes.delete(project.id);
  await removeProjectDir(project.id);
}

export async function resumeProjects(): Promise<void> {
  const candidates = state.projects.filter((p) => p.status === "running" || p.status === "starting" || p.status === "installing");
  if (candidates.length === 0) return;
  for (const project of candidates) {
    project.status = "stopped";
    project.startedAt = null;
  }
  await saveState();
  const resumeable = candidates.filter((p) => TOKEN_PATTERN.test(p.token) && OWNER_ID_PATTERN.test(p.ownerId));
  if (resumeable.length === 0) return;
  console.log(`[runner] resuming ${resumeable.length} bot(s) after boot`);
  (async () => {
    for (const project of resumeable) {
      const runtime = runtimeOf(project.id);
      appendLog(project.id, "[runner] server restarted — resuming this bot");
      runtime.stopRequested = false;
      await startProject(project);
    }
  })().catch((error) => console.error("[runner] resume loop failed:", error.message));
}

/* ---------------------------------- terminal --------------------------------- */

const TERMINAL_FORBIDDEN = [";", "&", "|", ">", "<", "`", "$(", ")", "(", "{", "}", "\n", "\r", "\\"];

function tokenizeCommand(raw: string): string[] {
  const tokens: string[] = [];
  const regex = /"([^"]*)"|'([^']*)'|([^\s"']+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    tokens.push(match[1] ?? match[2] ?? match[3] ?? "");
  }
  return tokens;
}

const TERMINAL_HELP = [
  "Allowed commands:",
  "  ls                 list project files",
  "  pwd                show the project directory",
  "  cat <file>         print a project file",
  "  node -v            Node.js version",
  "  node --check <file> syntax-check a JavaScript file",
  "  npm install        install dependencies",
  "  npm ls             list installed packages",
  "  clear              clear the terminal (client-side)",
  "  help               show this list",
].join("\n");

export async function runTerminalCommand(project: ProjectRecord, rawCommand: string): Promise<{ output: string; exitCode: number; durationMs: number; runId: string }> {
  const started = Date.now();
  const runId = randomUUID().slice(0, 8);
  const raw = String(rawCommand || "").trim();
  if (!raw) throw new HttpError(400, "Enter a command.");
  if (raw.length > 240) throw new HttpError(400, "Command is too long.");
  for (const bad of TERMINAL_FORBIDDEN) {
    if (raw.includes(bad)) throw new HttpError(400, "Shell operators and chaining are not supported. Run one simple command at a time.");
  }
  const tokens = tokenizeCommand(raw);
  if (tokens.length === 0) throw new HttpError(400, "Enter a command.");

  let output = "";
  const emit = (line: string) => {
    output += (output ? "\n" : "") + line;
    broadcastProject(project.id, { type: "terminal", runId, line });
  };
  broadcastProject(project.id, { type: "terminal-start", runId, command: raw });

  const finish = (exitCode: number): { output: string; exitCode: number; durationMs: number; runId: string } => {
    broadcastProject(project.id, { type: "terminal-done", runId, exitCode, durationMs: Date.now() - started });
    return { output, exitCode, durationMs: Date.now() - started, runId };
  };

  const cmd = tokens[0].toLowerCase();

  if (cmd === "help") {
    for (const line of TERMINAL_HELP.split("\n")) emit(line);
    return finish(0);
  }

  if (cmd === "clear") {
    return finish(0);
  }

  if (cmd === "pwd") {
    emit(projectDir(project.id));
    return finish(0);
  }

  if (cmd === "ls" || cmd === "dir") {
    const files = Object.keys(project.files).sort();
    emit("total " + files.length + " source file" + (files.length === 1 ? "" : "s"));
    for (const file of files) {
      emit(file.padEnd(24) + " " + Buffer.byteLength(project.files[file], "utf8") + " B");
    }
    if (fs.existsSync(path.join(projectDir(project.id), "node_modules"))) emit("node_modules/ (installed)");
    return finish(0);
  }

  if (cmd === "cat") {
    const target = tokens[1];
    if (!target) {
      emit("Usage: cat <file>");
      return finish(1);
    }
    let rel: string;
    try {
      rel = normalizeRelPath(target);
    } catch (error: any) {
      emit(error.message);
      return finish(1);
    }
    const content = project.files[rel];
    if (content === undefined) {
      emit(`cat: ${rel}: No such file`);
      return finish(1);
    }
    for (const line of content.split("\n")) emit(line);
    return finish(0);
  }

  if (cmd === "node") {
    if (tokens[1] === "-v" || tokens[1] === "--version") {
      emit(process.version);
      return finish(0);
    }
    if (tokens[1] === "--check") {
      const target = tokens[2];
      if (!target) {
        emit("Usage: node --check <file>");
        return finish(1);
      }
      let rel: string;
      try {
        rel = normalizeRelPath(target);
      } catch (error: any) {
        emit(error.message);
        return finish(1);
      }
      if (!/\.(js|mjs|cjs)$/.test(rel)) {
        emit(`node --check only supports JavaScript files: ${rel}`);
        return finish(1);
      }
      const content = project.files[rel];
      if (content === undefined) {
        emit(`node --check: ${rel}: No such file`);
        return finish(1);
      }
      const check = checkSyntax(rel, content);
      if (check.ok) {
        emit(`${rel}: syntax OK`);
        return finish(0);
      }
      emit(`${rel}: ${check.error}`);
      return finish(1);
    }
    emit("Usage: node -v | node --check <file>");
    return finish(1);
  }

  if (cmd === "npm") {
    const sub = (tokens[1] || "").toLowerCase();
    if (sub === "install" || sub === "i") {
      const runtime = runtimeOf(project.id);
      if (runtime.installing) {
        emit("npm install is already running for this project.");
        return finish(1);
      }
      runtime.installing = true;
      try {
        await materializeProject(project);
        const args = tokens.slice(1);
        emit("$ npm " + args.join(" "));
        const result = await new Promise<{ code: number | null; error?: string }>((resolve) => {
          let child: ChildProcess;
          try {
            child = npmSpawn(["install", "--no-audit", "--no-fund", "--omit=dev"], projectDir(project.id));
          } catch (error: any) {
            resolve({ code: 1, error: error.message });
            return;
          }
          const timer = setTimeout(() => {
            emit("[timeout] npm install exceeded 3 minutes and was stopped");
            try { child.kill("SIGKILL"); } catch { /* ignore */ }
          }, 180_000);
          attachLineReader(child.stdout, emit);
          attachLineReader(child.stderr, emit);
          child.on("error", (error) => {
            clearTimeout(timer);
            resolve({ code: 1, error: error.message });
          });
          child.on("close", (code) => {
            clearTimeout(timer);
            resolve({ code });
          });
        });
        if (result.code === 0) {
          project.installedAt = new Date().toISOString();
          project.updatedAt = new Date().toISOString();
          await saveState();
          emit("Dependencies installed.");
          await addActivity("install", `Installed dependencies for ${project.name}`, project.userId, project.id, false);
          return finish(0);
        }
        emit(result.error || `npm install exited with code ${result.code}`);
        return finish(result.code || 1);
      } finally {
        runtime.installing = false;
      }
    }
    if (sub === "ls") {
      await materializeProject(project);
      emit("$ npm ls --depth=0");
      const result = await new Promise<{ code: number | null }>((resolve) => {
        let child: ChildProcess;
        try {
          child = npmSpawn(["ls", "--depth=0"], projectDir(project.id));
        } catch {
          resolve({ code: 1 });
          return;
        }
        const timer = setTimeout(() => {
          try { child.kill("SIGKILL"); } catch { /* ignore */ }
        }, 30_000);
        attachLineReader(child.stdout, emit);
        attachLineReader(child.stderr, emit);
        child.on("error", () => {
          clearTimeout(timer);
          resolve({ code: 1 });
        });
        child.on("close", (code) => {
          clearTimeout(timer);
          resolve({ code });
        });
      });
      return finish(result.code ?? 1);
    }
    emit("Allowed npm commands: npm install, npm ls");
    return finish(1);
  }

  emit(`Command not allowed: ${tokens[0]}. Type "help" to see the allowed commands.`);
  return finish(1);
}

/* ---------------------------------- helpers ---------------------------------- */

export function statusForClient(project: ProjectRecord): string {
  if (isRunning(project.id)) return "running";
  if (runtimes.get(project.id)?.installing) return "installing";
  return project.status;
}
