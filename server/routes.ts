import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { Router, type NextFunction, type Request, type Response } from "express";
import {
  assistantRespond,
  CAPABILITIES,
  generateFiles,
  planBlueprint,
  validateChangePatch,
  verifyBotToken,
} from "./agent";
import { createBotProject, validateEmojiOption } from "./builder";
import {
  clearSessionCookie,
  maintenanceGate,
  requireAdmin,
  requireAuth,
  setSessionCookie,
  type AuthedRequest,
} from "./auth";
import { createCommunityRouter } from "./community-routes";
import { config } from "./config";
import { HttpError } from "./errors";
import {
  createProjectFile,
  deleteProjectFile,
  listProjectFiles,
  readProjectFile,
  renameProjectFile,
  writeProjectFile,
} from "./files";
import { createTelegramLinkCode, officialBotStatus } from "./official-bot";
import { broadcastAll, broadcastProject, issueWsTicket, realtimeStats } from "./realtime";
import { completeRegistration, startTelegramRegistration } from "./registration";
import {
  deleteProjectRuntime,
  getLogs,
  installProject,
  isRunning,
  MAX_RUNNING_PER_USER,
  MAX_RUNNING_TOTAL,
  OWNER_ID_PATTERN,
  runningCountForUser,
  runningStats,
  runTerminalCommand,
  startProject,
  statusForClient,
  stopProject,
  TOKEN_PATTERN,
} from "./runner";
import {
  addActivity,
  canAfford,
  chargeCredits,
  clearConversation,
  conversationKey,
  createUser,
  deleteUserRecord,
  findProjectById,
  findUserByEmail,
  findUserById,
  findUserByUsername,
  getConversation,
  getPersistenceMode,
  publicProject,
  publicUser,
  refundCredits,
  removeProjectRecord,
  saveConversation,
  saveState,
  state,
  updateUser,
  type ChatMessageRecord,
  type ConversationRecord,
  type ProjectRecord,
} from "./store";

type Handler = (req: AuthedRequest, res: Response, next: NextFunction) => Promise<unknown> | unknown;

function ah(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthedRequest, res, next)).catch(next);
  };
}

function publicSettings() {
  return {
    generationCost: state.settings.generationCost,
    chatCost: state.settings.chatCost,
    debugCost: state.settings.debugCost,
    signupCredits: state.settings.signupCredits,
    maintenanceEnabled: state.settings.maintenanceEnabled,
    maintenanceMessage: state.settings.maintenanceMessage,
  };
}

function officialBotInfo() {
  return { username: config.officialBotUsername, url: config.officialBotUrl };
}

/* ------------------------------- input validation ------------------------------ */

function validateName(value: unknown): string {
  const name = String(value ?? "").replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 60) throw new HttpError(400, "Bot name must be between 2 and 60 characters.");
  return name;
}

function validateDescription(value: unknown): string {
  const description = String(value ?? "").trim();
  if (description.length < 10) throw new HttpError(400, "Describe your bot in at least 10 characters.");
  if (description.length > 3000) throw new HttpError(400, "Description must be 3000 characters or fewer.");
  return description;
}

function validateToken(value: unknown): string {
  const token = String(value ?? "").trim();
  if (!TOKEN_PATTERN.test(token)) throw new HttpError(400, "That does not look like a Telegram bot token. Copy the full token from @BotFather.");
  return token;
}

function validateOwnerId(value: unknown): string {
  const ownerId = String(value ?? "").trim();
  if (!OWNER_ID_PATTERN.test(ownerId)) throw new HttpError(400, "Owner ID must be your numeric Telegram user ID (3–20 digits). Send /id to @Telebot_officialBot to get it.");
  return ownerId;
}

function validateEmail(value: unknown): string {
  const email = String(value ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) throw new HttpError(400, "Enter a valid email address.");
  return email;
}

function validateUsername(value: unknown): string {
  const username = String(value ?? "").trim();
  if (!/^[A-Za-z0-9_.-]{3,24}$/.test(username)) throw new HttpError(400, "Username must be 3–24 characters: letters, numbers, dots, dashes or underscores.");
  return username;
}

function validatePassword(value: unknown): string {
  const password = String(value ?? "");
  if (password.length < 8) throw new HttpError(400, "Password must be at least 8 characters.");
  if (password.length > 120) throw new HttpError(400, "Password is too long.");
  return password;
}

// Hidden "website" field on the sign-up form: humans never see it, form-filling bots do.
function rejectHoneypot(body: unknown): void {
  const trap = body && typeof body === "object" ? (body as Record<string, unknown>).website : undefined;
  if (typeof trap === "string" && trap.trim()) {
    throw new HttpError(400, "Registration could not be verified. Please try again.");
  }
}

/* --------------------------------- rate limiter -------------------------------- */

const buckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(bucket: string, limit: number, windowMs: number) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const key = `${bucket}:${req.ip || "unknown"}`;
    const now = Date.now();
    const entry = buckets.get(key);
    if (!entry || entry.resetAt < now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > limit) return next(new HttpError(429, "Too many requests. Please slow down and try again shortly."));
    next();
  };
}
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of buckets) if (entry.resetAt < now) buckets.delete(key);
}, 60_000).unref?.();

/* ----------------------------------- helpers ----------------------------------- */

function projectDetail(project: ProjectRecord) {
  return {
    ...publicProject(project),
    blueprint: project.blueprint,
    files: listProjectFiles(project),
    alive: isRunning(project.id),
  };
}

function userPayload(user: ReturnType<typeof findUserById>) {
  return user ? publicUser(user) : null;
}

function loadProjectForUser(userId: string, isAdmin: boolean, projectId: string): ProjectRecord {
  const project = findProjectById(projectId);
  if (!project) throw new HttpError(404, "Project not found.");
  if (project.userId !== userId && !isAdmin) throw new HttpError(403, "You do not have access to this project.");
  return project;
}

function loadProject(req: AuthedRequest): ProjectRecord {
  const user = req.user!;
  return loadProjectForUser(user.id, user.isAdmin, String(req.params.id || ""));
}

function validateCost(value: unknown, label: string, max: number): number {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0 || num > max) throw new HttpError(400, `${label} must be a whole number between 0 and ${max}.`);
  return num;
}

/* ------------------------------------ routes ----------------------------------- */

export function createApiRouter(): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({
      ok: true,
      service: "telebot-creator-api",
      version: "2.0.0",
      persistence: getPersistenceMode(),
      running: runningStats(),
      officialBot: officialBotStatus(),
      aiPlanner: config.aiPlanner,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  router.get("/meta", (_req, res) => {
    res.json({
      settings: publicSettings(),
      officialBot: officialBotInfo(),
      registration: { requiresTelegram: config.registerVerification },
      capabilities: CAPABILITIES,
      limits: { maxRunningPerUser: MAX_RUNNING_PER_USER, maxRunningTotal: MAX_RUNNING_TOTAL },
      examples: [
        "A friendly personal assistant that saves notes, sets reminders and tells jokes.",
        "A weather bot for my city with a short daily forecast and a quote of the day.",
        "A study group helper that welcomes new members, runs polls and answers FAQs.",
        "A calculator and AI chat bot that answers any question and converts units.",
      ],
    });
  });

  /* ------------------------------------ auth ----------------------------------- */

  router.post(
    "/auth/register",
    rateLimit("register", 20, 10 * 60_000),
    ah(async (req, res) => {
      rejectHoneypot(req.body);
      if (config.registerVerification) {
        throw new HttpError(
          403,
          "New accounts must be verified through @Telebot_officialBot. Reload the page and create your account again."
        );
      }
      const email = validateEmail(req.body?.email);
      const username = validateUsername(req.body?.username);
      const password = validatePassword(req.body?.password);
      if (findUserByEmail(email)) throw new HttpError(409, "An account with this email already exists.");
      if (findUserByUsername(username)) throw new HttpError(409, "That username is already taken.");
      const user = await createUser({ email, username, password });
      setSessionCookie(res, user.id);
      await addActivity("account", `Account created: ${user.username}`, user.id);
      res.status(201).json({ user: publicUser(user), settings: publicSettings() });
    })
  );

  // Step 1 of a gated sign-up: validate the details and return a one-time Telegram deep link.
  router.post(
    "/auth/register/start",
    rateLimit("register-start", 12, 10 * 60_000),
    ah(async (req, res) => {
      rejectHoneypot(req.body);
      const email = validateEmail(req.body?.email);
      const username = validateUsername(req.body?.username);
      const password = validatePassword(req.body?.password);
      if (!config.registerVerification) {
        throw new HttpError(400, "Telegram verification is not enabled. Create your account from the sign-up form.");
      }
      if (!officialBotStatus().enabled) {
        throw new HttpError(503, "Telegram verification is temporarily unavailable. Please try again shortly.");
      }
      const challenge = await startTelegramRegistration({ email, username, password });
      res.json({ verification: "telegram", ...challenge });
    })
  );

  // Step 2: the browser polls while the official bot marks the pending sign-up verified, then the account is created here.
  router.get(
    "/auth/register/status",
    rateLimit("register-status", 600, 60_000),
    ah(async (req: AuthedRequest, res) => {
      if (!config.registerVerification) throw new HttpError(404, "Telegram verification is not enabled.");
      const token = String(req.query?.token ?? "").trim();
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) {
        throw new HttpError(400, "This verification link is invalid. Start registration again.");
      }
      const result = await completeRegistration(token);
      if (result.status === "pending") {
        res.json({ status: "pending" });
        return;
      }
      if (result.status === "expired") {
        res.json({ status: "expired" });
        return;
      }
      if (result.status === "conflict") throw new HttpError(409, result.message);
      setSessionCookie(res, result.user.id);
      res.json({ status: "completed", user: publicUser(result.user), settings: publicSettings() });
    })
  );

  router.post(
    "/auth/login",
    rateLimit("login", 30, 10 * 60_000),
    ah(async (req, res) => {
      const identifier = String(req.body?.identifier ?? req.body?.email ?? "").trim();
      const password = String(req.body?.password ?? "");
      if (!identifier || !password) throw new HttpError(400, "Enter your email/username and password.");
      const user = findUserByEmail(identifier) || findUserByUsername(identifier);
      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        throw new HttpError(401, "Invalid login details. Check your email/username and password.");
      }
      if (state.settings.maintenanceEnabled && !user.isAdmin) {
        throw new HttpError(503, state.settings.maintenanceMessage || "TeleBot Creator is under maintenance.");
      }
      user.lastLoginAt = new Date().toISOString();
      user.updatedAt = user.lastLoginAt;
      await saveState();
      setSessionCookie(res, user.id);
      res.json({ user: publicUser(user), settings: publicSettings() });
    })
  );

  router.post("/auth/logout", (req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.get("/auth/me", (req: AuthedRequest, res) => {
    res.json({ user: userPayload(req.user), settings: publicSettings() });
  });

  router.post(
    "/ws-ticket",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      res.json({ ticket: issueWsTicket(req.user!.id) });
    })
  );

  /* ---------------------------------- projects --------------------------------- */

  router.get(
    "/projects",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const list = state.projects
        .filter((p) => p.userId === req.user!.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((p) => projectDetail(p));
      res.json({ projects: list, running: runningStats() });
    })
  );

  router.post(
    "/projects",
    requireAuth,
    maintenanceGate,
    rateLimit("generate", 30, 10 * 60_000),
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const result = await createBotProject({
        user,
        name: req.body?.name,
        description: req.body?.description,
        token: req.body?.token,
        ownerId: req.body?.ownerId,
        emojis: req.body?.emojis ?? req.body?.useEmojis ?? req.body?.emoji,
        source: "web",
      });
      res.status(201).json({ project: projectDetail(result.project), user: publicUser(user) });
    })
  );

  router.post(
    "/official-bot/link-code",
    requireAuth,
    rateLimit("link-code", 30, 10 * 60_000),
    ah(async (req: AuthedRequest, res) => {
      const link = createTelegramLinkCode(req.user!.id);
      res.json({ ...link, officialBot: officialBotInfo(), telegramId: req.user!.telegramId || null });
    })
  );

  router.get(
    "/projects/:id",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      res.json({ project: projectDetail(project), logs: getLogs(project.id).slice(-120) });
    })
  );

  router.patch(
    "/projects/:id",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const user = req.user!;
      const body = req.body || {};
      const changes: string[] = [];
      if (body.name !== undefined) {
        project.name = validateName(body.name);
        changes.push("name");
      }
      if (body.description !== undefined) {
        project.description = validateDescription(body.description);
        changes.push("description");
      }
      if (body.ownerId !== undefined) {
        project.ownerId = validateOwnerId(body.ownerId);
        changes.push("owner ID");
      }
      if (body.emojis !== undefined) {
        const emojis = validateEmojiOption(body.emojis, true);
        project.blueprint = { ...project.blueprint, emojis };
        const configFile = project.files["config.js"];
        if (typeof configFile === "string") {
          let updated = configFile.replace(/("emojis"\s*:\s*)(true|false)/, `$1${emojis}`);
          if (updated === configFile && !/"emojis"\s*:/.test(configFile)) {
            updated = configFile.replace(/("websiteUrl"\s*:)/, `"emojis": ${emojis},\n  $1`);
          }
          if (updated !== configFile) project.files["config.js"] = updated;
        }
        changes.push("emoji setting");
      }
      if (body.token !== undefined && String(body.token).trim() !== project.token) {
        const token = validateToken(body.token);
        const verification = await verifyBotToken(token);
        if (!verification.ok) throw new HttpError(400, verification.error || "Telegram rejected this bot token.");
        project.token = token;
        if (verification.username) project.username = verification.username;
        changes.push("token");
        if (isRunning(project.id)) await stopProject(project);
        project.status = "stopped";
        project.lastError = null;
      }
      project.updatedAt = new Date().toISOString();
      await saveState();
      if (changes.length) {
        await addActivity("info", `Updated ${changes.join(", ")} for "${project.name}"`, user.id, project.id, false);
        await saveState();
      }
      res.json({ project: projectDetail(project) });
    })
  );

  router.delete(
    "/projects/:id",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const user = req.user!;
      await deleteProjectRuntime(project);
      await removeProjectRecord(project.id);
      await addActivity("info", `Deleted bot "${project.name}"`, user.id, null);
      res.json({ ok: true });
    })
  );

  router.post(
    "/projects/:id/regenerate",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const user = req.user!;
      const description = req.body?.description !== undefined ? validateDescription(req.body.description) : project.description;
      const emojis =
        req.body?.emojis !== undefined ? validateEmojiOption(req.body.emojis, true) : project.blueprint?.emojis !== false;
      const cost = state.settings.generationCost;
      if (!canAfford(user, cost)) {
        throw new HttpError(402, `Not enough credits. Regenerating costs ${cost} credits and you have ${user.credits}.`);
      }
      await stopProject(project).catch(() => {});
      await chargeCredits(user, cost, `Regenerated bot "${project.name}"`, project.id);
      try {
        const blueprint = await planBlueprint({ name: project.name, description, token: project.token, emojis });
        const files = generateFiles({ name: project.name, description, blueprint, ownerId: project.ownerId, websiteUrl: config.websiteUrl });
        project.description = description;
        project.blueprint = blueprint;
        project.features = blueprint.capabilities;
        project.files = files;
        project.status = "stopped";
        project.installedAt = null;
        project.startedAt = null;
        project.lastError = null;
        project.generationCost = cost;
        project.updatedAt = new Date().toISOString();
        await addActivity("generation", `Regenerated "${project.name}" with the ${blueprint.planner === "ai" ? "AI" : "built-in"} planner`, user.id, project.id, false);
        await saveState();
        broadcastProject(project.id, { type: "files-reset" });
        res.json({ project: projectDetail(project), user: publicUser(user) });
      } catch (error) {
        await refundCredits(user, cost, `Regeneration failed for "${project.name}" — refund`).catch(() => {});
        throw error;
      }
    })
  );

  /* -------------------------------- runner control ------------------------------ */

  router.post(
    "/projects/:id/install",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const result = await installProject(project);
      if (!result.ok) throw new HttpError(500, result.error || "npm install failed.");
      res.json({ ok: true, project: projectDetail(project) });
    })
  );

  router.post(
    "/projects/:id/start",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const user = req.user!;
      if (isRunning(project.id)) throw new HttpError(409, "This bot is already running.");
      if (project.status === "installing" || project.status === "starting") throw new HttpError(409, "The bot is already starting up.");
      if (!TOKEN_PATTERN.test(project.token)) throw new HttpError(400, "The bot token is missing or invalid. Update it in Settings first.");
      if (!OWNER_ID_PATTERN.test(project.ownerId)) throw new HttpError(400, "The owner ID is missing or invalid. Update it in Settings first.");
      if (runningCountForUser(project.userId) >= MAX_RUNNING_PER_USER && project.userId === user.id) {
        throw new HttpError(409, `You can run at most ${MAX_RUNNING_PER_USER} bots at the same time on this plan. Stop another bot first.`);
      }
      if (runningStats().total >= MAX_RUNNING_TOTAL) {
        throw new HttpError(409, "The server is at its running-bot limit right now. Please try again in a moment.");
      }
      if (project.status === "error") project.lastError = null;
      // Respond before launching: startProject validates files synchronously and the
      // client should get its "starting" acknowledgement right away.
      res.json({ ok: true, status: "starting", project: projectDetail(project) });
      setImmediate(() => {
        void startProject(project).catch((error) => console.error("[runner] start failed:", error.message));
      });
    })
  );

  router.post(
    "/projects/:id/stop",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      await stopProject(project);
      res.json({ ok: true, project: projectDetail(project) });
    })
  );

  router.post(
    "/projects/:id/restart",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const user = req.user!;
      if (runningCountForUser(project.userId) >= MAX_RUNNING_PER_USER && project.userId === user.id && !isRunning(project.id)) {
        throw new HttpError(409, `You can run at most ${MAX_RUNNING_PER_USER} bots at the same time. Stop another bot first.`);
      }
      await stopProject(project);
      res.json({ ok: true, status: "starting", project: projectDetail(project) });
      setImmediate(() => {
        void startProject(project).catch((error) => console.error("[runner] restart failed:", error.message));
      });
    })
  );

  /* ------------------------------------ files ----------------------------------- */

  router.get(
    "/projects/:id/files",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      res.json({ files: listProjectFiles(project) });
    })
  );

  router.post(
    "/projects/:id/files",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const file = await createProjectFile(project, String(req.body?.path ?? ""), req.body?.content ?? "");
      await addActivity("file", `Created ${file.path} in "${project.name}"`, req.user!.id, project.id, false);
      await saveState();
      broadcastProject(project.id, { type: "file", action: "created", path: file.path });
      res.status(201).json({ file, files: listProjectFiles(project) });
    })
  );

  router.post(
    "/projects/:id/files/rename",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const renamed = await renameProjectFile(project, String(req.body?.from ?? ""), String(req.body?.to ?? ""));
      await addActivity("file", `Renamed ${renamed.from} to ${renamed.to} in "${project.name}"`, req.user!.id, project.id, false);
      await saveState();
      broadcastProject(project.id, { type: "file", action: "renamed", path: renamed.to });
      res.json({ from: renamed.from, to: renamed.to, files: listProjectFiles(project) });
    })
  );

  router.get(
    "/projects/:id/files/*",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const rel = String((req.params as any)[0] ?? "");
      res.json({ file: readProjectFile(project, rel) });
    })
  );

  router.put(
    "/projects/:id/files/*",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const rel = String((req.params as any)[0] ?? "");
      const file = await writeProjectFile(project, rel, req.body?.content);
      await addActivity("file", `Saved ${file.path} in "${project.name}"`, req.user!.id, project.id, false);
      await saveState();
      broadcastProject(project.id, { type: "file", action: "saved", path: file.path });
      res.json({ file, files: listProjectFiles(project) });
    })
  );

  router.delete(
    "/projects/:id/files/*",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const rel = String((req.params as any)[0] ?? "");
      const removed = await deleteProjectFile(project, rel);
      await addActivity("file", `Deleted ${removed.path} in "${project.name}"`, req.user!.id, project.id, false);
      await saveState();
      broadcastProject(project.id, { type: "file", action: "deleted", path: removed.path });
      res.json({ ok: true, files: listProjectFiles(project) });
    })
  );

  /* ----------------------------------- terminal --------------------------------- */

  router.post(
    "/projects/:id/terminal",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const project = loadProject(req);
      const result = await runTerminalCommand(project, String(req.body?.command ?? ""));
      res.json(result);
    })
  );

  /* ------------------------------------- AI ------------------------------------- */

  router.get(
    "/ai/conversation",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const projectId = typeof req.query.projectId === "string" && req.query.projectId ? req.query.projectId : null;
      if (projectId) {
        const project = findProjectById(projectId);
        if (!project) throw new HttpError(404, "Project not found.");
        if (project.userId !== user.id && !user.isAdmin) throw new HttpError(403, "You do not have access to this project.");
      }
      const conversation = getConversation(user.id, projectId);
      res.json({ messages: conversation?.messages || [], projectId });
    })
  );

  router.delete(
    "/ai/conversation",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const projectId = typeof req.query.projectId === "string" && req.query.projectId ? req.query.projectId : null;
      if (projectId) loadProjectForUser(req.user!.id, req.user!.isAdmin, projectId);
      await clearConversation(req.user!.id, projectId);
      res.json({ ok: true });
    })
  );

  router.post(
    "/ai/chat",
    requireAuth,
    maintenanceGate,
    rateLimit("ai-chat", 60, 60_000),
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const message = String(req.body?.message ?? "").trim();
      if (!message) throw new HttpError(400, "Type a message first.");
      if (message.length > 4000) throw new HttpError(400, "Message is too long (4000 characters max).");
      const mode: "chat" | "debug" = req.body?.mode === "debug" ? "debug" : "chat";
      const projectId = typeof req.body?.projectId === "string" && req.body.projectId ? req.body.projectId : null;
      let project: ProjectRecord | null = null;
      if (projectId) {
        project = findProjectById(projectId) || null;
        if (!project) throw new HttpError(404, "Project not found.");
        if (project.userId !== user.id && !user.isAdmin) throw new HttpError(403, "You do not have access to this project.");
      }
      if (mode === "debug" && !project) throw new HttpError(400, "Open a project to use debug mode.");

      const cost = mode === "debug" ? state.settings.debugCost : state.settings.chatCost;
      if (!canAfford(user, cost)) {
        throw new HttpError(402, `Not enough credits. This ${mode === "debug" ? "debug reply" : "assistant reply"} costs ${cost} credits and you have ${user.credits}.`);
      }

      const key = conversationKey(user.id, projectId);
      const conversation: ConversationRecord =
        getConversation(user.id, projectId) || { key, userId: user.id, projectId, messages: [], updatedAt: new Date().toISOString() };
      const history = conversation.messages.slice();
      const now = new Date().toISOString();
      const userMessage: ChatMessageRecord = { id: randomUUID(), role: "user", content: message, createdAt: now };
      conversation.messages.push(userMessage);
      await saveConversation(conversation);

      const result = await assistantRespond({
        project,
        history,
        message,
        mode,
        logs: project ? getLogs(project.id) : [],
      });

      // Project assistant patches are syntax-checked by validateChangePatch; apply
      // them immediately so describing a command is enough to add it. A change that
      // fails validation or writing stays pending (the old manual Apply flow).
      const messageChanges: NonNullable<ChatMessageRecord["changes"]> = [];
      if (project) {
        for (const change of result.changes) {
          const validated = validateChangePatch(project, change);
          if (validated.ok) {
            try {
              const file = await writeProjectFile(project, validated.change.path, validated.change.content);
              messageChanges.push({
                id: randomUUID(),
                path: file.path,
                content: file.content,
                explanation: validated.change.explanation,
                status: "applied",
              });
              await addActivity("file", `Applied AI patch to ${file.path} in "${project.name}"`, user.id, project.id, false);
              broadcastProject(project.id, { type: "file", action: "applied", path: file.path });
              continue;
            } catch (error: any) {
              console.warn("[ai] auto-apply failed:", error.message);
            }
          }
          messageChanges.push({
            id: randomUUID(),
            path: change.path,
            content: change.content,
            explanation: change.explanation,
            status: "pending",
          });
        }
      }
      const assistantMessage: ChatMessageRecord = {
        id: randomUUID(),
        role: "assistant",
        content: result.reply,
        createdAt: new Date().toISOString(),
        changes: messageChanges,
      };
      conversation.messages.push(assistantMessage);
      await saveConversation(conversation);

      let charged = 0;
      if (result.provider === "ai" && cost > 0) {
        try {
          await chargeCredits(user, cost, mode === "debug" ? "Debug reply" : "AI assistant reply", projectId);
          charged = cost;
        } catch (error: any) {
          console.warn("[ai] credit charge skipped:", error.message);
        }
      }
      await addActivity(
        mode === "debug" ? "debug" : "ai",
        `${mode === "debug" ? "Debugged" : "Asked the assistant"}${project ? ` "${project.name}"` : ""}${charged ? ` (−${charged} credits)` : ""}`,
        user.id,
        projectId,
        false
      );
      await saveState();
      res.json({
        messages: conversation.messages,
        user: publicUser(findUserById(user.id) || user),
        provider: result.provider,
        charged,
        message: assistantMessage,
      });
    })
  );

  router.post(
    "/ai/changes/apply",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const projectId = String(req.body?.projectId ?? "");
      const messageId = String(req.body?.messageId ?? "");
      const changeId = String(req.body?.changeId ?? "");
      const project = loadProjectForUser(user.id, user.isAdmin, projectId);
      const conversation = getConversation(user.id, projectId);
      if (!conversation) throw new HttpError(404, "Conversation not found.");
      const message = conversation.messages.find((m) => m.id === messageId && m.role === "assistant");
      const change = message?.changes?.find((c) => c.id === changeId);
      if (!message || !change) throw new HttpError(404, "Proposed change not found.");
      if (change.status !== "pending") throw new HttpError(409, `This change was already ${change.status}.`);
      const validated = validateChangePatch(project, change);
      if (!validated.ok) throw new HttpError(400, validated.error);
      const file = await writeProjectFile(project, validated.change.path, validated.change.content);
      change.status = "applied";
      await saveConversation(conversation);
      await addActivity("file", `Applied AI patch to ${file.path} in "${project.name}"`, user.id, project.id, false);
      await saveState();
      broadcastProject(project.id, { type: "file", action: "applied", path: file.path });
      res.json({ ok: true, file: { path: file.path, content: file.content }, files: listProjectFiles(project), messages: conversation.messages });
    })
  );

  router.post(
    "/ai/changes/dismiss",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const projectId = String(req.body?.projectId ?? "");
      const messageId = String(req.body?.messageId ?? "");
      const changeId = String(req.body?.changeId ?? "");
      loadProjectForUser(user.id, user.isAdmin, projectId);
      const conversation = getConversation(user.id, projectId);
      const message = conversation?.messages.find((m) => m.id === messageId && m.role === "assistant");
      const change = message?.changes?.find((c) => c.id === changeId);
      if (!message || !change) throw new HttpError(404, "Proposed change not found.");
      if (change.status === "pending") {
        change.status = "dismissed";
        await saveConversation(conversation!);
      }
      res.json({ ok: true, messages: conversation!.messages });
    })
  );

  /* ----------------------------------- activity --------------------------------- */

  router.get(
    "/activity",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const all = user.isAdmin && req.query.all === "1";
      const activities = state.activities.filter((a) => all || a.userId === user.id).slice(0, 150);
      res.json({ activities });
    })
  );

  /* ------------------------------------ admin ----------------------------------- */

  router.get(
    "/admin/overview",
    requireAdmin,
    ah(async (_req: AuthedRequest, res) => {
      const memory = process.memoryUsage();
      res.json({
        stats: {
          users: state.users.length,
          admins: state.users.filter((u) => u.isAdmin).length,
          premium: state.users.filter((u) => u.isPremium).length,
          projects: state.projects.length,
          totalCredits: state.users.reduce((sum, u) => sum + u.credits, 0),
          activities: state.activities.length,
        },
        running: runningStats(),
        officialBot: officialBotStatus(),
        persistence: getPersistenceMode(),
        realtime: realtimeStats(),
        settings: { ...state.settings },
        system: {
          uptimeSeconds: Math.round(process.uptime()),
          memoryMb: Math.round(memory.rss / 1024 / 1024),
          node: process.version,
          aiPlanner: config.aiPlanner,
          aiBaseUrl: config.aiBaseUrl,
          websiteUrl: config.websiteUrl,
        },
        users: state.users
          .slice()
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((u) => publicUser(u)),
        activities: state.activities.slice(0, 60),
        projects: state.projects
          .slice()
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((p) => ({ ...publicProject(p), status: statusForClient(p), ownerUsername: findUserById(p.userId)?.username || "unknown" })),
      });
    })
  );

  router.patch(
    "/admin/users/:id",
    requireAdmin,
    ah(async (req: AuthedRequest, res) => {
      const target = findUserById(String(req.params.id || ""));
      if (!target) throw new HttpError(404, "User not found.");
      const body = req.body || {};
      const updates: Record<string, unknown> = {};
      const notes: string[] = [];

      if (body.credits !== undefined) {
        const value = Number(body.credits);
        if (!Number.isInteger(value) || value < 0 || value > 10_000_000) throw new HttpError(400, "Credits must be a whole number between 0 and 10,000,000.");
        target.credits = value;
        notes.push(`credits set to ${value}`);
      }
      if (body.creditDelta !== undefined) {
        const delta = Number(body.creditDelta);
        if (!Number.isInteger(delta) || Math.abs(delta) > 1_000_000) throw new HttpError(400, "Credit adjustment must be a whole number within ±1,000,000.");
        target.credits = Math.max(0, target.credits + delta);
        notes.push(`credits ${delta >= 0 ? "+" : ""}${delta} → ${target.credits}`);
      }
      if (body.isPremium !== undefined) {
        target.isPremium = Boolean(body.isPremium);
        notes.push(`premium ${target.isPremium ? "on" : "off"}`);
      }
      if (body.isAdmin !== undefined) {
        const value = Boolean(body.isAdmin);
        if (!value && target.id === req.user!.id) throw new HttpError(400, "You cannot remove your own admin access.");
        target.isAdmin = value;
        notes.push(`admin ${target.isAdmin ? "on" : "off"}`);
      }
      if (body.password !== undefined && String(body.password).length > 0) {
        const password = validatePassword(body.password);
        updates.passwordHash = await bcrypt.hash(password, 10);
        notes.push("password reset");
      }
      if (body.username !== undefined) {
        const username = validateUsername(body.username);
        const existing = findUserByUsername(username);
        if (existing && existing.id !== target.id) throw new HttpError(409, "That username is already taken.");
        target.username = username;
        notes.push(`username → ${username}`);
      }
      if (body.email !== undefined) {
        const email = validateEmail(body.email);
        const existing = findUserByEmail(email);
        if (existing && existing.id !== target.id) throw new HttpError(409, "That email is already in use.");
        target.email = email;
        notes.push("email updated");
      }
      Object.assign(target, updates, { updatedAt: new Date().toISOString() });
      await addActivity("admin", `Admin updated ${target.username}: ${notes.join(", ") || "no changes"}`, req.user!.id, null, false);
      await saveState();
      res.json({ user: publicUser(target) });
    })
  );

  router.delete(
    "/admin/users/:id",
    requireAdmin,
    ah(async (req: AuthedRequest, res) => {
      const target = findUserById(String(req.params.id || ""));
      if (!target) throw new HttpError(404, "User not found.");
      if (target.id === req.user!.id) throw new HttpError(400, "You cannot delete your own account from the admin panel.");
      if (target.isAdmin) throw new HttpError(400, "Demote this admin before deleting the account.");
      const owned = state.projects.filter((p) => p.userId === target.id);
      for (const project of owned) {
        await deleteProjectRuntime(project).catch(() => {});
      }
      await deleteUserRecord(target.id);
      await addActivity("admin", `Admin deleted user ${target.username} and ${owned.length} project(s)`, req.user!.id, null);
      res.json({ ok: true });
    })
  );

  router.patch(
    "/admin/settings",
    requireAdmin,
    ah(async (req: AuthedRequest, res) => {
      const body = req.body || {};
      const settings = state.settings;
      if (body.generationCost !== undefined) settings.generationCost = validateCost(body.generationCost, "generationCost", 10000);
      if (body.chatCost !== undefined) settings.chatCost = validateCost(body.chatCost, "chatCost", 10000);
      if (body.debugCost !== undefined) settings.debugCost = validateCost(body.debugCost, "debugCost", 10000);
      if (body.signupCredits !== undefined) settings.signupCredits = validateCost(body.signupCredits, "signupCredits", 100000);
      if (body.maintenanceEnabled !== undefined) settings.maintenanceEnabled = Boolean(body.maintenanceEnabled);
      if (body.maintenanceMessage !== undefined) {
        const text = String(body.maintenanceMessage || "").trim();
        if (!text || text.length > 500) throw new HttpError(400, "Maintenance message must be between 1 and 500 characters.");
        settings.maintenanceMessage = text;
      }
      await addActivity(
        "admin",
        `Admin updated settings${settings.maintenanceEnabled ? " (maintenance mode ON)" : ""}`,
        req.user!.id,
        null,
        false
      );
      await saveState();
      broadcastAll({ type: "settings", settings: publicSettings() });
      res.json({ settings: publicSettings(), raw: { ...settings } });
    })
  );

  router.use(createCommunityRouter());

  return router;
}
