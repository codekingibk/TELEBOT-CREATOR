import { spawnSync } from "child_process";
import { randomBytes } from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { chatCompletion, extractJsonObject, redactSecrets, type LlmMessage } from "./ai";
import { config } from "./config";
import { listProjectFiles, normalizeRelPath } from "./files";
import { state, type Blueprint, type ChatMessageRecord, type CustomCommand, type FaqItem, type ProjectRecord } from "./store";
import { COMMANDS_TEMPLATE, INDEX_TEMPLATE } from "./template-commands";

export interface CapabilityInfo {
  id: string;
  label: string;
  description: string;
  commands: string[];
}

export const CAPABILITIES: CapabilityInfo[] = [
  { id: "notes", label: "Private notes", description: "Save, list and delete personal notes per user.", commands: ["/note", "/notes", "/delnote"] },
  { id: "weather", label: "Live weather", description: "Current conditions for any city via wttr.in.", commands: ["/weather"] },
  { id: "jokes", label: "Jokes", description: "Random jokes on demand.", commands: ["/joke"] },
  { id: "quotes", label: "Quotes", description: "Inspirational quotes with authors.", commands: ["/quote"] },
  { id: "calculator", label: "Calculator", description: "Safe math expressions without eval.", commands: ["/calc"] },
  { id: "reminders", label: "Reminders", description: "Timed reminders delivered in chat.", commands: ["/remind", "/reminders"] },
  { id: "polls", label: "Polls", description: "Inline-button polls with live vote counts.", commands: ["/poll"] },
  { id: "faq", label: "FAQ", description: "Numbered FAQ with keyword matching.", commands: ["/faq"] },
  { id: "ai_chat", label: "AI chat", description: "Free-text questions answered by AI.", commands: ["/ask", "(any text)"] },
  { id: "welcome", label: "Welcome messages", description: "Greets new members in groups.", commands: ["(new members)"] },
  { id: "admin", label: "Admin tools", description: "Owner overview and broadcast to users.", commands: ["/admin", "/broadcast"] },
];

export const CAPABILITY_IDS = CAPABILITIES.map((c) => c.id);
const RESERVED_COMMANDS = new Set([
  "start", "help", "id", "note", "notes", "delnote", "weather", "joke", "quote",
  "calc", "remind", "reminders", "poll", "faq", "ask", "admin", "broadcast",
]);
const CAPABILITY_KEYWORDS: Record<string, RegExp> = {
  notes: /\b(note|notes|todo|to-do|memo|journal|save|bookmark)\b/i,
  weather: /\b(weather|forecast|temperature|rain|climate)\b/i,
  jokes: /\b(joke|jokes|funny|laugh|humou?r|comedy)\b/i,
  quotes: /\b(quote|quotes|motivat|inspir|affirmation)\b/i,
  calculator: /\b(calc|calculator|math|arithmetic|equation|multiply|convert|unit)\b/i,
  reminders: /\b(remind|reminder|alarm|schedule|timer)\b/i,
  polls: /\b(poll|polls|vote|voting|survey|election)\b/i,
  faq: /\b(faq|frequently asked|question|questions|answer|support|help desk)\b/i,
  ai_chat: /\b(ai|chat|chatbot|assistant|gpt|llm|smart|answer questions)\b/i,
  welcome: /\b(welcome|greet|greeting|new member|new members|group)\b/i,
  admin: /\b(admin|owner|broadcast|announce|moderator|moderate)\b/i,
};

const COMMAND_FOR_CAPABILITY: Record<string, [string, string][]> = {
  notes: [["note", "Save a note: /note <text>"], ["notes", "List your saved notes"], ["delnote", "Delete a note: /delnote <id>"]],
  weather: [["weather", "Get weather: /weather <city>"]],
  jokes: [["joke", "Get a random joke"]],
  quotes: [["quote", "Get an inspiring quote"]],
  calculator: [["calc", "Calculate: /calc 2*(3+4)"]],
  reminders: [["remind", "Set a reminder: /remind <minutes> <text>"], ["reminders", "List active reminders"]],
  polls: [["poll", "Create a poll: /poll Question | Option A | Option B"]],
  faq: [["faq", "Browse frequently asked questions"]],
  ai_chat: [["ask", "Ask the AI: /ask <question>"]],
  admin: [["admin", "Owner overview"], ["broadcast", "Owner announcement: /broadcast <message>"]],
};

function cleanText(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!cleaned) return fallback;
  return cleaned.length > max ? cleaned.slice(0, max).trim() : cleaned;
}

function cleanCommandName(value: unknown): string {
  if (typeof value !== "string") return "";
  const name = value.trim().replace(/^\/+/, "").split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24);
  if (!name || RESERVED_COMMANDS.has(name) || !/^[a-z][a-z0-9_]*$/.test(name)) return "";
  return name;
}

export function slugify(value: string): string {
  let slug = String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
  if (!slug) slug = "telegram-bot";
  if (!/^[a-z]/.test(slug)) slug = `tb-${slug}`;
  return slug;
}

function defaultFaq(name: string, description: string, capabilities: string[]): FaqItem[] {
  const labels = capabilities
    .map((id) => CAPABILITIES.find((c) => c.id === id)?.label.toLowerCase())
    .filter(Boolean);
  const abilityText = labels.length ? labels.join(", ") : "answering basic questions";
  return [
    { question: "What can this bot do?", answer: `${name} helps with ${abilityText}.` },
    { question: "How do I see every command?", answer: "Send /help to get the full list of commands with short descriptions." },
    { question: "How do I find my Telegram ID?", answer: "Send /id and the bot will reply with your user ID and the current chat ID." },
    {
      question: "Who built this bot?",
      answer: `${name} was created with TeleBot Creator. you can also use our services on telegram via @Telebot_officialBot`,
    },
  ];
}

export function builtinBlueprint(name: string, description: string): Blueprint {
  const safeName = cleanText(name, 60, "Telegram Bot");
  const desc = cleanText(description, 1200, "");
  const matched: string[] = [];
  for (const id of CAPABILITY_IDS) {
    if (CAPABILITY_KEYWORDS[id].test(`${safeName} ${desc}`)) matched.push(id);
  }
  if (matched.length === 0) matched.push("notes", "jokes", "quotes", "faq");
  if (!matched.includes("admin")) matched.push("admin");
  const capabilities = CAPABILITY_IDS.filter((id) => matched.includes(id));
  const firstSentence = desc.split(/(?<=[.!?])\s/)[0] || `Your Telegram assistant for ${safeName}.`;
  const tagline = cleanText(firstSentence, 110, `Your Telegram assistant for ${safeName}.`);
  const greeting = `I'm ${safeName}, your assistant on Telegram. Send /help to see what I can do.`;
  return {
    tagline,
    greeting,
    capabilities,
    customCommands: [],
    faq: defaultFaq(safeName, desc, capabilities),
    planner: "builtin",
  };
}

function normalizeCustomCommands(raw: unknown): CustomCommand[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomCommand[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const name = cleanCommandName(obj.name ?? obj.command);
    if (!name || seen.has(name)) continue;
    const response = cleanText(obj.response ?? obj.reply, 600, "");
    if (!response) continue;
    seen.add(name);
    out.push({
      name,
      description: cleanText(obj.description, 80, `Run /${name}`),
      response,
    });
    if (out.length >= 8) break;
  }
  return out;
}

function normalizeFaq(raw: unknown): FaqItem[] {
  if (!Array.isArray(raw)) return [];
  const out: FaqItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const question = cleanText(obj.question, 140, "");
    const answer = cleanText(obj.answer, 700, "");
    if (!question || !answer) continue;
    out.push({ question, answer });
    if (out.length >= 8) break;
  }
  return out;
}

function normalizeBlueprint(raw: any, input: { name: string; description: string }): Blueprint {
  const base = builtinBlueprint(input.name, input.description);
  if (!raw || typeof raw !== "object") return base;
  let capabilities = Array.isArray(raw.capabilities)
    ? CAPABILITY_IDS.filter((id) => raw.capabilities.map((c: unknown) => String(c).toLowerCase().trim()).includes(id))
    : [];
  if (capabilities.length === 0) capabilities = base.capabilities;
  if (!capabilities.includes("admin")) capabilities.push("admin");
  const name = cleanText(input.name, 60, "Telegram Bot");
  let faq = normalizeFaq(raw.faq);
  if (faq.length === 0) faq = defaultFaq(name, input.description, capabilities);
  return {
    tagline: cleanText(raw.tagline, 110, base.tagline),
    greeting: cleanText(raw.greeting, 240, base.greeting),
    capabilities,
    customCommands: normalizeCustomCommands(raw.customCommands ?? raw.commands),
    faq,
    planner: "ai",
  };
}

export async function planBlueprint(input: { name: string; description: string; token?: string }): Promise<Blueprint> {
  const fallback = builtinBlueprint(input.name, input.description);
  if (!config.aiPlanner) return fallback;
  const safeDescription = redactSecrets(input.description, input.token ? [input.token] : []).slice(0, 1500);
  const catalog = CAPABILITIES.map((c) => `- ${c.id}: ${c.label} — ${c.description}`).join("\n");
  const messages: LlmMessage[] = [
    {
      role: "system",
      content:
        "You are the bot planner for TeleBot Creator. Turn the user's idea into a compact JSON blueprint. " +
        "Reply with ONLY a JSON object, no prose, no markdown fences. Schema: " +
        '{"tagline": string (max 100 chars), "greeting": string (max 200 chars), ' +
        '"capabilities": string[] (only ids from the catalog), ' +
        '"customCommands": [{"name": string (lowercase a-z0-9_ only, no slash), "description": string, "response": string}], ' +
        '"faq": [{"question": string, "answer": string}]}. ' +
        "Pick 1-6 relevant capabilities, 0-4 custom commands with genuinely useful canned replies, and 2-4 FAQ entries. " +
        "Custom command names must not be: start, help, id, note, notes, delnote, weather, joke, quote, calc, remind, reminders, poll, faq, ask, admin, broadcast. " +
        "Never include secrets in the output.\n\nCapability catalog:\n" +
        catalog,
    },
    {
      role: "user",
      content: `Bot name: ${cleanText(input.name, 60)}\nDescription: ${safeDescription}`,
    },
  ];
  try {
    const raw = await chatCompletion(messages, { timeoutMs: 22000, temperature: 0.5, maxTokens: 1000 });
    const parsed = extractJsonObject(raw);
    if (!parsed) throw new Error("planner returned no JSON");
    return normalizeBlueprint(parsed, input);
  } catch (error: any) {
    console.warn("[planner] AI planning failed, using built-in planner:", error.message);
    return fallback;
  }
}

export function commandCatalogForBlueprint(blueprint: Blueprint): [string, string][] {
  const list: [string, string][] = [
    ["start", "Start the bot"],
    ["help", "List every available command"],
    ["id", "Show your Telegram ID and chat ID"],
  ];
  for (const custom of blueprint.customCommands) list.push([custom.name, custom.description]);
  for (const id of blueprint.capabilities) {
    for (const pair of COMMAND_FOR_CAPABILITY[id] || []) list.push(pair);
  }
  return list;
}

export function generateFiles(input: {
  name: string;
  description: string;
  blueprint: Blueprint;
  ownerId: string;
  websiteUrl?: string;
}): Record<string, string> {
  const name = cleanText(input.name, 60, "Telegram Bot");
  const description = cleanText(input.description, 500, input.blueprint.tagline);
  const slug = slugify(name);
  const websiteUrl = input.websiteUrl || config.websiteUrl;

  const packageJson = {
    name: slug,
    version: "1.0.0",
    private: true,
    type: "module",
    description,
    main: "index.js",
    scripts: { start: "node index.js" },
    dependencies: { telegraf: "^4.16.3" },
    engines: { node: ">=20" },
  };

  const configObject = {
    token: "@@TOKEN@@",
    ownerId: String(input.ownerId || "").trim(),
    botName: name,
    tagline: input.blueprint.tagline,
    greeting: input.blueprint.greeting,
    capabilities: input.blueprint.capabilities,
    customCommands: input.blueprint.customCommands.map((c) => ({
      command: c.name,
      description: c.description,
      response: c.response,
    })),
    faq: input.blueprint.faq,
    websiteUrl,
    officialBot: "@Telebot_officialBot",
    telegramApiRoot: config.telegramApiBase === "https://api.telegram.org" ? "" : config.telegramApiBase,
    aiEndpoint: config.aiBaseUrl,
  };
  const configJson = JSON.stringify(configObject, null, 2).replace(
    '"@@TOKEN@@"',
    '(process.env.BOT_TOKEN || "").trim()'
  );
  const configFile = `// Generated by TeleBot Creator — bot configuration.\n// The bot token is injected at runtime through BOT_TOKEN and is never stored in this file.\nexport default ${configJson};\n`;

  const commands = commandCatalogForBlueprint(input.blueprint);
  const readme = [
    `# ${name}`,
    "",
    input.blueprint.tagline,
    "",
    description,
    "",
    "## Commands",
    "",
    ...commands.map(([cmd, desc]) => `- \`/${cmd}\` — ${desc}`),
    "",
    "## Files",
    "",
    "- `index.js` — Telegraf entrypoint, command wiring and graceful shutdown.",
    "- `commands.js` — feature handlers, data store (`data.json`) and AI helpers.",
    "- `config.js` — bot identity, enabled capabilities, custom commands and FAQ.",
    "- `package.json` — dependency and start script.",
    "",
    "## Running",
    "",
    "1. Install dependencies with `npm install` (or the Install button in TeleBot Creator).",
    "2. Start the bot from the TeleBot Creator dashboard. The runner injects `BOT_TOKEN` and `OWNER_ID`.",
    "3. Open Telegram, send `/start` to your bot and try `/help`.",
    "",
    "Built with [TeleBot Creator](" + websiteUrl + "). you can also use our services on telegram via @Telebot_officialBot",
    "",
  ].join("\n");

  return {
    "package.json": JSON.stringify(packageJson, null, 2) + "\n",
    "config.js": configFile,
    "index.js": INDEX_TEMPLATE,
    "commands.js": COMMANDS_TEMPLATE,
    "README.md": readme,
  };
}

/* ---------------------------- syntax + token checks --------------------------- */

export function checkSyntax(relPath: string, content: string): { ok: boolean; error?: string } {
  const ext = path.extname(relPath).toLowerCase();
  if (ext === ".json") {
    try {
      JSON.parse(content);
      return { ok: true };
    } catch (error: any) {
      return { ok: false, error: `Invalid JSON: ${error.message}` };
    }
  }
  if (![".js", ".mjs", ".cjs"].includes(ext)) return { ok: true };
  const tempDir = path.join(os.tmpdir(), "telebot-creator-check");
  fs.mkdirSync(tempDir, { recursive: true });
  const file = path.join(tempDir, `${randomBytes(6).toString("hex")}.mjs`);
  fs.writeFileSync(file, content, "utf8");
  try {
    const result = spawnSync(process.execPath, ["--check", file], {
      encoding: "utf8",
      timeout: 8000,
      windowsHide: true,
    });
    if (result.status === 0) return { ok: true };
    const output = `${result.stderr || ""}\n${result.stdout || ""}`;
    const detail = output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => /Error|Unexpected|Invalid|Duplicate|Missing/.test(line))
      .slice(0, 2)
      .join(" ");
    return { ok: false, error: detail || "JavaScript syntax error" };
  } finally {
    fs.rmSync(file, { force: true });
  }
}

export async function verifyBotToken(token: string): Promise<{ ok: boolean; username?: string; error?: string; warning?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${config.telegramApiBase}/bot${token}/getMe`, { signal: controller.signal });
    const data = (await response.json().catch(() => null)) as any;
    if (!data) return { ok: true, warning: "Could not verify the token with Telegram right now." };
    if (data.ok) return { ok: true, username: typeof data.result?.username === "string" ? data.result.username : undefined };
    return { ok: false, error: data.description || "Telegram rejected this bot token." };
  } catch (error: any) {
    return { ok: true, warning: "Could not reach Telegram to verify the token." };
  } finally {
    clearTimeout(timer);
  }
}

/* --------------------------------- diagnostics -------------------------------- */

export function diagnoseProject(project: ProjectRecord, logs: string[] = []): string[] {
  const findings: string[] = [];
  for (const core of ["package.json", "config.js", "index.js", "commands.js"]) {
    if (project.files[core] === undefined) findings.push(`Missing core file: ${core}. Use Regenerate or restore it in the File Manager.`);
  }
  for (const file of ["package.json", "config.js", "index.js", "commands.js"]) {
    if (project.files[file] !== undefined) {
      const check = checkSyntax(file, project.files[file]);
      if (!check.ok) findings.push(`Syntax problem in ${file}: ${check.error}`);
    }
  }
  if (!/^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(project.token)) findings.push("The bot token format looks wrong. Paste the token from @BotFather again.");
  if (!/^\d{3,20}$/.test(project.ownerId)) findings.push("Owner ID should be a numeric Telegram user ID. Send /id to @Telebot_officialBot or use @userinfobot to find yours.");
  if (project.lastError) findings.push(`Last recorded error: ${project.lastError}`);
  if (!project.installedAt) findings.push("Dependencies have not been installed yet. Run Install.");
  const joined = logs.join("\n");
  if (/409[^\n]*terminated by other getUpdates|Conflict: terminated by other getUpdates/i.test(joined)) {
    findings.push("Telegram reports a 409 Conflict: another process is polling this same bot token. Stop other copies (local or hosted) or create a fresh token with @BotFather.");
  }
  if (/401[^\n]*Unauthorized/i.test(joined)) findings.push("Telegram returned 401 Unauthorized. The bot token is invalid or was revoked by @BotFather.");
  if (/Cannot find package|ERR_MODULE_NOT_FOUND/i.test(joined)) findings.push("A dependency is missing in node_modules. Run Install again, then Start.");
  if (/EADDRINUSE/i.test(joined)) findings.push("A port conflict occurred. This bot uses long polling, so remove any custom PORT/webhook code.");
  if (findings.length === 0) {
    findings.push("No structural problems found: core files exist, syntax checks pass, and the token/owner ID formats look valid.");
    if (project.status === "running") findings.push("The bot is currently running. Check the Terminal tab for live output from Telegram.");
    else findings.push("The bot is not running. Start it, then watch the Terminal tab for [bot] polling started.");
  }
  return findings;
}

/* ------------------------------ assistant + patches --------------------------- */

export interface ProposedChange {
  path: string;
  content: string;
  explanation: string;
}

export interface AssistantResult {
  reply: string;
  changes: ProposedChange[];
  provider: "ai" | "builtin";
}

const MAX_PATCH_BYTES = 120 * 1024;

export function validateChangePatch(
  project: ProjectRecord,
  input: { path?: unknown; content?: unknown; explanation?: unknown }
): { ok: true; change: ProposedChange } | { ok: false; error: string } {
  let rel: string;
  try {
    rel = normalizeRelPath(String(input.path ?? ""));
  } catch (error: any) {
    return { ok: false, error: error.message || "Invalid file path." };
  }
  if (rel === "config.js") return { ok: false, error: "config.js is protected — edit it manually in the File Manager." };
  if (typeof input.content !== "string" || !input.content.trim()) return { ok: false, error: "Empty file content." };
  if (Buffer.byteLength(input.content, "utf8") > MAX_PATCH_BYTES) return { ok: false, error: "Proposed file is too large (120 KB max)." };
  if (rel === "package.json") {
    try {
      const parsed = JSON.parse(input.content);
      if (!parsed.dependencies || typeof parsed.dependencies !== "object") return { ok: false, error: "package.json must keep a dependencies section." };
    } catch (error: any) {
      return { ok: false, error: `package.json is not valid JSON: ${error.message}` };
    }
  }
  const syntax = checkSyntax(rel, input.content);
  if (!syntax.ok) return { ok: false, error: `Syntax check failed for ${rel}: ${syntax.error}` };
  return {
    ok: true,
    change: {
      path: rel,
      content: input.content,
      explanation: cleanText(input.explanation, 200, `Updated ${rel}`),
    },
  };
}

function projectFileSummary(project: ProjectRecord, maxPerFile = 18000, maxTotal = 52000): string {
  const parts: string[] = [];
  let used = 0;
  for (const file of listProjectFiles(project)) {
    if (!/\.(js|mjs|json|md|txt)$/.test(file.path)) continue;
    let content = project.files[file.path] ?? "";
    content = redactSecrets(content, [project.token]);
    if (content.length > maxPerFile) content = content.slice(0, maxPerFile) + "\n// ... truncated for the prompt ...";
    if (used + content.length > maxTotal) break;
    used += content.length;
    parts.push(`--- FILE: ${file.path} ---\n${content}\n--- END FILE: ${file.path} ---`);
  }
  return parts.join("\n\n");
}

function builtinAssistantReply(
  project: ProjectRecord | null,
  message: string,
  mode: "chat" | "debug",
  logs: string[]
): string {
  const lower = message.toLowerCase();
  if (project && mode === "debug") {
    const findings = diagnoseProject(project, logs);
    return [
      `Debug report for ${project.name}:`,
      ...findings.map((line, index) => `${index + 1}. ${line}`),
      "",
      "Next step: fix any issues above, restart the bot, and run Debug again if it still fails.",
    ].join("\n");
  }
  if (project) {
    const commands = commandCatalogForBlueprint(project.blueprint).map(([cmd]) => `/${cmd}`).join(", ");
    if (/\b(hi|hello|hey|help|what can you do)\b/.test(lower)) {
      return `I'm your assistant for ${project.name}. I can explain its files, review errors from the Terminal, and propose code changes you can apply with one click. Try: "Add a /about command" or switch to Debug mode and paste what went wrong.`;
    }
    if (/\b(token|secret)\b/.test(lower)) {
      return "Bot tokens are stored server-side on the runner, injected as BOT_TOKEN when the bot starts, and never written into generated files or sent to the AI provider. To rotate a token, create a new one with @BotFather and update it in this project's Settings tab.";
    }
    if (/\b(start|run|launch|install|deploy)\b/.test(lower)) {
      return "To bring the bot online: 1) Open the Terminal tab and run npm install (or press Install). 2) Press Start in the project header. 3) Watch the Terminal for \"[bot] polling started\". 4) Send /start to your bot in Telegram. Changes to files need a Restart to take effect.";
    }
    if (/\b(debug|error|bug|fail|crash|broken|not working|fix)\b/.test(lower)) {
      return `Quick checks for ${project.name}: run node --check index.js and node --check commands.js in the Terminal, confirm dependencies are installed with npm ls --depth=0, and make sure no other copy of the bot is polling the same token (Telegram 409 Conflict). Switch to Debug mode for a full diagnostic report. The AI provider is unavailable right now, so automatic patches are paused.`;
    }
    if (/\b(command|add|feature|change|edit|code)\b/.test(lower)) {
      return `This project exposes: ${commands}. The AI provider is unavailable right now so I cannot propose a patch automatically. You can edit commands.js in the File Manager — add a handler and register it inside buildCommandMap() — then save and Restart the bot. Keep config.js untouched for tokens.`;
    }
    if (/\b(cost|credit|price)\b/.test(lower)) {
      return `Current pricing: chat costs ${state.settings.chatCost} credits per reply, Debug costs ${state.settings.debugCost}, generating a bot costs ${state.settings.generationCost}. Admins are unlimited.`;
    }
    return `Here's ${project.name}: ${project.blueprint.tagline}\n\nCommands: ${commands}.\nStatus: ${project.status}. ${project.lastError ? `Last error: ${project.lastError}` : ""}\n\nAsk me about a specific file (index.js, commands.js, config.js, package.json), how to run the bot, or how to add a command. The AI provider is temporarily unavailable, so I'm answering from the built-in guide.`;
  }
  if (/\b(credit|cost|price)\b/.test(lower)) {
    return `TeleBot Creator pricing: ${state.settings.generationCost} credits to generate a bot, ${state.settings.chatCost} per assistant reply, ${state.settings.debugCost} per debug reply. New accounts start with ${state.settings.signupCredits} credits and admins are unlimited.`;
  }
  if (/\b(official|telegram)\b/.test(lower)) {
    return `you can also use our services on telegram via @Telebot_officialBot — open it for quick help, your Telegram ID and AI answers, or use this website at ${config.websiteUrl}.`;
  }
  return `I'm the TeleBot Creator assistant. Ask me how the platform works, what bots it can build (notes, weather, jokes, quotes, calculator, reminders, polls, FAQ, AI chat, welcome messages, admin tools), or how credits work. To get code-aware help with patches, open a project and use its AI tab. The external AI provider is unavailable right now, so I'm answering from the built-in guide.`;
}

export async function assistantRespond(input: {
  project?: ProjectRecord | null;
  history: ChatMessageRecord[];
  message: string;
  mode: "chat" | "debug";
  logs?: string[];
}): Promise<AssistantResult> {
  const project = input.project || null;
  const message = cleanText(input.message, 4000, "");
  const logs = (input.logs || []).slice(-60).map((line) => redactSecrets(line, project ? [project.token] : []));

  if (!project) {
    // General assistant: plain conversational text, no file patches.
    try {
      const history: LlmMessage[] = input.history.slice(-8).map((item) => ({
        role: item.role === "assistant" ? "assistant" : "user",
        content: redactSecrets(item.content, []).slice(0, 1500),
      }));
      const reply = await chatCompletion(
        [
          {
            role: "system",
            content:
              "You are the TeleBot Creator assistant on the website. Help users understand how to describe a bot, the generated files (package.json, config.js, index.js, commands.js), install/run/terminal flows, credits, and debugging. " +
              `Pricing: generation ${state.settings.generationCost} credits, chat ${state.settings.chatCost}, debug ${state.settings.debugCost}. ` +
              "Mention that they can also use our services on telegram via @Telebot_officialBot when relevant. Be concise, friendly and practical. Plain text only.",
          },
          ...history,
          { role: "user", content: redactSecrets(message, []) },
        ],
        { timeoutMs: 25000, temperature: 0.6, maxTokens: 700 }
      );
      return { reply: redactSecrets(reply, []), changes: [], provider: "ai" };
    } catch (error: any) {
      console.warn("[assistant] general AI failed, using builtin:", error.message);
      return { reply: builtinAssistantReply(null, message, input.mode, logs), changes: [], provider: "builtin" };
    }
  }

  const diagnostics = diagnoseProject(project, logs);
  const system = [
    "You are the TeleBot Creator coding assistant embedded in a bot IDE.",
    "You help the user understand and modify their generated Telegram bot (Node.js + Telegraf, ESM).",
    "Reply with ONLY a JSON object: {\"reply\": string, \"changes\": [{\"path\": string, \"content\": string, \"explanation\": string}]}.",
    "Rules:",
    "- \"reply\" is a concise helpful message (max 1200 characters), plain text.",
    "- Only include \"changes\" when the user asks to add, change or fix code, or in debug mode when you are confident about the fix. Otherwise use an empty array.",
    "- Each change must contain the COMPLETE new file content, not a diff.",
    "- Never modify config.js. Never include bot tokens or secrets anywhere.",
    "- Prefer editing index.js or commands.js. Keep existing features working. Keep commands.js free of backticks and template-literal interpolation (${}) because generated code is string-embedded.",
    "- After changing files, remind the user to Restart the bot.",
    "- Only paths like index.js, commands.js, package.json, README.md or new .js/.json/.md files are allowed. Max 2 changes.",
    "",
    `Project: ${project.name} — ${project.blueprint.tagline}`,
    `Capabilities: ${project.blueprint.capabilities.join(", ")}`,
    `Status: ${project.status}`,
    `Diagnostics:\n${diagnostics.map((line) => `- ${line}`).join("\n")}`,
  ].join("\n");

  const contextParts: string[] = [];
  contextParts.push(projectFileSummary(project));
  if (input.mode === "debug" && logs.length) {
    contextParts.push(`--- RECENT BOT LOGS (last ${logs.length} lines) ---\n${logs.join("\n")}\n--- END LOGS ---`);
  }
  const history: LlmMessage[] = input.history.slice(-8).map((item) => ({
    role: item.role === "assistant" ? "assistant" : "user",
    content: redactSecrets(item.content, [project.token]).slice(0, 1500),
  }));
  const userContent = [
    `Mode: ${input.mode === "debug" ? "debug (find and fix the problem)" : "chat"}`,
    "",
    contextParts.join("\n\n"),
    "",
    "User message: " + redactSecrets(message, [project.token]),
  ].join("\n");

  try {
    const raw = await chatCompletion(
      [{ role: "system", content: system }, ...history, { role: "user", content: userContent }],
      { timeoutMs: 35000, temperature: 0.35, maxTokens: 3200 }
    );
    const parsed = extractJsonObject(raw);
    let reply = "";
    let rawChanges: unknown[] = [];
    if (parsed && typeof parsed === "object") {
      reply = cleanText(parsed.reply ?? parsed.message, 2500, "");
      rawChanges = Array.isArray(parsed.changes) ? parsed.changes : [];
    } else {
      reply = cleanText(raw, 2500, "");
    }
    reply = redactSecrets(reply, [project.token]);
    if (!reply) reply = "I reviewed the project but did not produce a reply. Please try rephrasing your request.";
    const changes: ProposedChange[] = [];
    const skipped: string[] = [];
    for (const item of rawChanges.slice(0, 3)) {
      if (!item || typeof item !== "object") continue;
      const result = validateChangePatch(project, item as any);
      if (result.ok) {
        if (!changes.some((c) => c.path === result.change.path)) changes.push(result.change);
        if (changes.length >= 2) break;
      } else {
        skipped.push(result.error);
      }
    }
    if (skipped.length) {
      reply += `\n\n(Skipped an unsafe or invalid change: ${skipped[0]})`;
    }
    return { reply, changes, provider: "ai" };
  } catch (error: any) {
    const cause = error?.cause ? ` (cause: ${error.cause.code || ""} ${error.cause.message || ""})` : "";
    console.warn("[assistant] project AI failed, using builtin:", error.message + cause);
    return {
      reply: builtinAssistantReply(project, message, input.mode, logs) + "\n\n(AI provider unavailable — answered by the built-in assistant.)",
      changes: [],
      provider: "builtin",
    };
  }
}
