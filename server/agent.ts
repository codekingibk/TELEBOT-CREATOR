import { spawnSync } from "child_process";
import { randomBytes } from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { chatCompletion, extractJsonObject, redactSecrets, TRANSPORT_ENCODING_NOTE, type LlmMessage } from "./ai";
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

export function builtinBlueprint(name: string, description: string, options?: { emojis?: boolean }): Blueprint {
  const safeName = cleanText(name, 60, "Telegram Bot");
  const desc = cleanText(description, 1200, "");
  const emojis = options?.emojis !== false;
  const matched: string[] = [];
  for (const id of CAPABILITY_IDS) {
    if (CAPABILITY_KEYWORDS[id].test(`${safeName} ${desc}`)) matched.push(id);
  }
  if (matched.length === 0) matched.push("notes", "jokes", "quotes", "faq");
  if (!matched.includes("admin")) matched.push("admin");
  const capabilities = CAPABILITY_IDS.filter((id) => matched.includes(id));
  const firstSentence = desc.split(/(?<=[.!?])\s/)[0] || `Your Telegram assistant for ${safeName}.`;
  const tagline = cleanText(firstSentence, 110, `Your Telegram assistant for ${safeName}.`);
  const greeting = emojis
    ? `👋 I'm ${safeName}, your assistant on Telegram. Send /help to see what I can do.`
    : `I'm ${safeName}, your assistant on Telegram. Send /help to see what I can do.`;
  return {
    tagline,
    greeting,
    capabilities,
    customCommands: [],
    faq: defaultFaq(safeName, desc, capabilities),
    planner: "builtin",
    emojis,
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

function normalizeBlueprint(raw: any, input: { name: string; description: string; emojis?: boolean }): Blueprint {
  const emojis = input.emojis !== false;
  const base = builtinBlueprint(input.name, input.description, { emojis });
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
    emojis,
  };
}

export async function planBlueprint(input: { name: string; description: string; token?: string; emojis?: boolean }): Promise<Blueprint> {
  const emojis = input.emojis !== false;
  const fallback = builtinBlueprint(input.name, input.description, { emojis });
  if (!config.aiPlanner) return fallback;
  const safeDescription = redactSecrets(input.description, input.token ? [input.token] : []).slice(0, 1500);
  const catalog = CAPABILITIES.map((c) => `- ${c.id}: ${c.label} — ${c.description}`).join("\n");
  const emojiRule = emojis
    ? "Emoji style: ENABLED. Use tasteful emojis naturally in the greeting, custom command responses and FAQ answers (do not overdo it; keep commands, numbers and links clean)."
    : "Emoji style: DISABLED. Do not use any emoji characters anywhere in the output (greeting, custom command responses or FAQ answers).";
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
        "Never include secrets in the output. " +
        emojiRule +
        "\n\n" +
        TRANSPORT_ENCODING_NOTE +
        "\n\nCapability catalog:\n" +
        catalog,
    },
    {
      role: "user",
      content: `Bot name: ${cleanText(input.name, 60)}\nEmojis: ${emojis ? "enabled" : "disabled"}\nDescription: ${safeDescription}`,
    },
  ];
  try {
    const raw = await chatCompletion(messages, { timeoutMs: 22000, temperature: 0.5, maxTokens: 1000 });
    if (process.env.AI_TRACE === "1") console.warn("[planner] raw AI output:", raw);
    const parsed = extractJsonObject(raw);
    if (!parsed) throw new Error("planner returned no JSON");
    const blueprint = normalizeBlueprint(parsed, { ...input, emojis });
    // When emojis are disabled, strip emoji from AI-authored strings even if the model ignores the rule.
    if (!emojis) {
      blueprint.greeting = stripEmoji(blueprint.greeting);
      blueprint.customCommands = blueprint.customCommands.map((c) => ({ ...c, response: stripEmoji(c.response), description: stripEmoji(c.description) }));
      blueprint.faq = blueprint.faq.map((f) => ({ question: stripEmoji(f.question), answer: stripEmoji(f.answer) }));
    }
    return blueprint;
  } catch (error: any) {
    console.warn("[planner] AI planning failed, using built-in planner:", error.message);
    return fallback;
  }
}

function stripEmoji(value: string): string {
  return value
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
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
    emojis: input.blueprint.emojis !== false,
    websiteUrl,
    officialBot: "@Telebot_officialBot",
    // Endpoints are injected at runtime by the runner so generated files stay portable
    // and never pin a temporary mock/tunnel base URL into a saved project.
    telegramApiRoot: "",
    aiEndpoint: "",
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
    "## Emoji replies",
    "",
    input.blueprint.emojis !== false
      ? "Emoji replies are enabled for this bot. Toggle `emojis` in `config.js` or regenerate it without emojis."
      : "Emoji replies are disabled for this bot. Toggle `emojis` in `config.js` or regenerate it with emojis to change this.",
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
      timeout: 20000,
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

// Tolerant matcher for AI search snippets: collapses whitespace runs and ignores
// quote characters, while mapping every normalized character back to its original
// offset so the exact source span can be replaced. Models often drop the double
// quotes around JS strings when embedding code inside JSON.
function normalizeForMatch(text: string): { norm: string; map: number[] } {
  let norm = "";
  const map: number[] = [];
  let pendingSpace = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (norm.length > 0) pendingSpace = true;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`" || ch === "<" || ch === ">") continue;
    if (pendingSpace) {
      norm += " ";
      map.push(i);
      pendingSpace = false;
    }
    norm += ch;
    map.push(i);
  }
  return { norm, map };
}

// Models sometimes echo an unchanged source line inside DIVIDER while a provider
// strips its quotes (e.g. a copied `map.help = { description: "..." }` line).
// Restore the exact original line when the normalized text matches a line that
// already exists uniquely in the file, so copied context never breaks syntax.
function restoreUnchangedLines(existing: string, replacement: string): string {
  const originals = new Map<string, string | null>();
  for (const line of existing.split("\n")) {
    const key = normalizeForMatch(line).norm.trim();
    if (!key) continue;
    if (!originals.has(key)) originals.set(key, line);
    else if (originals.get(key) !== line) originals.set(key, null);
  }
  return replacement
    .split("\n")
    .map((line) => {
      const key = normalizeForMatch(line).norm.trim();
      if (!key) return line;
      const original = originals.get(key);
      return typeof original === "string" && original !== line ? original : line;
    })
    .join("\n");
}

// Resolve an AI-proposed change. Models are asked for small search/replace edits
// (cheap, reliable) but full-file content and the common alias keys are accepted.
export function buildAiChange(
  project: ProjectRecord,
  input: { path?: unknown; content?: unknown; search?: unknown; replace?: unknown; explanation?: unknown }
): { ok: true; change: ProposedChange } | { ok: false; error: string } {
  if (typeof input.content === "string" && input.content.trim()) {
    return validateChangePatch(project, input);
  }
  const rawSearch = (input as any).search ?? (input as any).old ?? (input as any).oldText ?? (input as any).find;
  const rawReplace = (input as any).replace ?? (input as any).new ?? (input as any).newText ?? (input as any).replacement;
  if (typeof rawSearch === "string" && typeof rawReplace === "string") {
    let rel: string;
    try {
      rel = normalizeRelPath(String(input.path ?? ""));
    } catch (error: any) {
      return { ok: false, error: error.message || "Invalid file path." };
    }
    if (rel === "config.js") return { ok: false, error: "config.js is protected — edit it manually in the File Manager." };
    const existing = project.files[rel];
    if (typeof existing !== "string") return { ok: false, error: `File ${rel} does not exist yet — send full "content" to create it.` };
    const search = rawSearch.replace(/\r\n/g, "\n").trim();
    const replacement = rawReplace.replace(/\r\n/g, "\n");
    if (!search) return { ok: false, error: "Empty search snippet." };
    const normalizedExisting = existing.replace(/\r\n/g, "\n");
    let start = normalizedExisting.indexOf(search);
    let end = start + search.length;
    if (start !== -1) {
      if (normalizedExisting.indexOf(search, start + 1) !== -1) {
        return { ok: false, error: `Search snippet matches more than once in ${rel}; make it more specific.` };
      }
    } else {
      // Tolerant pass: collapse whitespace, ignore quote characters, require a unique match.
      const haystack = normalizeForMatch(normalizedExisting);
      const needle = normalizeForMatch(search).norm.trim();
      if (!needle) return { ok: false, error: `Search snippet was not found in ${rel}.` };
      const at = haystack.norm.indexOf(needle);
      if (at === -1) return { ok: false, error: `Search snippet was not found in ${rel}.` };
      if (haystack.norm.indexOf(needle, at + 1) !== -1) {
        return { ok: false, error: `Search snippet matches more than once in ${rel}; make it more specific.` };
      }
      start = haystack.map[at];
      end = haystack.map[at + needle.length - 1] + 1;
    }
    const repaired = restoreUnchangedLines(normalizedExisting, replacement);
    const updated = normalizedExisting.slice(0, start) + repaired + normalizedExisting.slice(end);
    return validateChangePatch(project, { path: rel, content: updated, explanation: input.explanation });
  }
  return { ok: false, error: `Change must include either "content" or a "search"/"replace" pair.` };
}

// Large files are expensive for AI providers (some reject long prompts outright), so
// send the opening lines, every top-level declaration (exact source lines the model can
// target with search/replace edits) and the closing section (usually the command catalog).
function summarizeLargeFile(path: string, content: string, budget: number): string {
  const lines = content.split("\n");
  const headCount = Math.min(22, lines.length);
  const remainingLines = Math.max(0, lines.length - headCount);
  const tailCount = Math.min(60, Math.max(10, Math.floor(lines.length * 0.2)), remainingLines);
  const headLines = lines.slice(0, headCount);
  const tailLines = tailCount > 0 ? lines.slice(lines.length - tailCount) : [];
  const outline: string[] = [];
  for (let i = headCount; i < lines.length - tailLines.length; i += 1) {
    const line = lines[i].trimEnd();
    if (
      /^(export\s+)?(async\s+)?function\s+[A-Za-z0-9_$]+/.test(line) ||
      /^export\s+(const|let|default)\b/.test(line) ||
      /^class\s+[A-Za-z0-9_$]+/.test(line)
    ) {
      outline.push(`line ${i + 1}: ${line}`);
    }
  }
  const head = headLines.join("\n");
  const tail = tailLines.join("\n");
  const framing = [
    `--- ${path} (${lines.length} lines, ${content.length} chars — excerpt: start, top-level declarations as exact source lines, end) ---`,
    head,
    "",
    tail,
    `--- END ${path} ---`,
  ];
  let room = budget - framing.join("\n").length - 20;
  let outlineText = "";
  for (const entry of outline.slice(0, 60)) {
    if (entry.length + 1 > room) break;
    outlineText += (outlineText ? "\n" : "") + entry;
    room -= entry.length + 1;
  }
  return [
    framing[0],
    head,
    "...",
    outlineText || "(no top-level declarations in the omitted section)",
    "...",
    tail,
    framing[4],
  ].join("\n");
}

export function projectFileSummary(project: ProjectRecord, maxTotal = 17000, maxLargeFile = 6500, fullFileLimit = 5000): string {
  const parts: string[] = [];
  let used = 0;
  for (const file of listProjectFiles(project)) {
    if (!/\.(js|mjs|json|md|txt)$/.test(file.path)) continue;
    if (file.path === "config.js") continue; // protected — never useful for patch generation
    let content = redactSecrets(project.files[file.path] ?? "", [project.token]);
    const remaining = maxTotal - used;
    if (remaining < 600) break;
    if (content.length > fullFileLimit) {
      const excerpt = summarizeLargeFile(file.path, content, Math.min(maxLargeFile, remaining - 40));
      used += excerpt.length;
      parts.push(excerpt);
      continue;
    }
    if (content.length + 80 > remaining) continue;
    used += content.length + 80;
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

interface AssistantOp {
  kind: "edit" | "file" | "command";
  path: string;
  search?: string;
  replace?: string;
  content?: string;
  explanation?: string;
  name?: string;
  description?: string;
  code?: string;
}

// Inserts a new command handler and registers it in buildCommandMap using fixed
// anchors instead of trusting the model to reproduce surrounding source exactly.
// Models are good at writing the handler itself but frequently corrupt copied
// registration lines when a free provider strips quotes from their output.
function applyAddCommand(
  project: ProjectRecord,
  op: AssistantOp
): { ok: true; change: ProposedChange } | { ok: false; error: string } {
  const rel = "commands.js";
  const existing = project.files[rel];
  if (typeof existing !== "string") return { ok: false, error: "commands.js not found in this project." };
  const name = String(op.name || "").toLowerCase().replace(/^\//, "");
  if (!/^[a-z][a-z0-9_]{0,31}$/.test(name)) return { ok: false, error: `Invalid command name "${op.name}".` };
  if (new RegExp(`\\bmap\\.${name}\\b`).test(existing)) {
    return { ok: false, error: `Command /${name} already exists — change its handler with an EDIT block instead.` };
  }
  const code = String(op.code || "").replace(/\r\n/g, "\n").trim();
  if (!code) return { ok: false, error: "ADDCOMMAND block has no handler code." };
  const fnMatch =
    code.match(/^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/m) ||
    code.match(/^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/m);
  if (!fnMatch) {
    return { ok: false, error: "ADDCOMMAND code must define a named handler function, e.g. function handleHello(ctx) { ... }." };
  }
  const handlerName = fnMatch[1];
  if (new RegExp(`\\b${handlerName}\\b`).test(existing)) {
    return { ok: false, error: `Handler name ${handlerName} already exists in commands.js.` };
  }
  const description = cleanText(op.description, 160, `Run /${name}`).replace(/[\r\n]+/g, " ") || `Run /${name}`;
  const entry = `  map.${name} = { description: ${JSON.stringify(description)}, handler: ${handlerName} };`;
  const mapStart = existing.indexOf("export function buildCommandMap()");
  if (mapStart === -1) return { ok: false, error: "buildCommandMap() was not found in commands.js." };
  if (existing.indexOf("  return map;", mapStart) === -1) {
    return { ok: false, error: "Could not locate the end of buildCommandMap()." };
  }
  const marker = "/* ------------------------------ command catalog";
  const markerIdx = existing.indexOf(marker);
  const insertAt = markerIdx !== -1 && markerIdx < mapStart ? markerIdx : mapStart;
  const withHandler =
    existing.slice(0, insertAt).replace(/\n+$/, "\n\n") + code + "\n\n" + existing.slice(insertAt);
  const mapStart2 = withHandler.indexOf("export function buildCommandMap()");
  const returnIdx2 = withHandler.indexOf("  return map;", mapStart2);
  const before = withHandler.slice(0, returnIdx2).replace(/\n+$/, "\n");
  const updated = before + entry + "\n" + withHandler.slice(returnIdx2);
  return validateChangePatch(project, {
    path: rel,
    content: updated,
    explanation: `Added /${name} command (${handlerName})`,
  });
}

function stripOuterCodeFence(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)\n```\s*$/);
  return fenced ? fenced[1] : trimmed;
}

function splitEditBody(inner: string): { search: string; replace: string } | null {
  const m = inner.match(/^\s*SEARCH:[ \t]*([^\n]*)\n([\s\S]*?)\n[ \t]*(?:DIVIDER:|={5,})[ \t]*([^\n]*)\n([\s\S]*)$/i);
  if (!m) return null;
  const search = [m[1], m[2]].filter((part) => part.trim() !== "").join("\n");
  const replace = [m[3], m[4]].filter((part) => part.trim() !== "").join("\n");
  return { search: search.replace(/^\n+|\n+$/g, ""), replace: replace.replace(/^\n+|\n+$/g, "") };
}

// Plain-text protocol for project edits (no JSON escaping needed):
//   REPLY: ... END_REPLY
//   ADDCOMMAND name / DESCRIPTION: ... / CODE: ... / END_ADDCOMMAND
//   EDIT path / SEARCH: ... / DIVIDER: ... / END_EDIT
//   NEWFILE path / ... / END_NEWFILE
function parseAssistantText(raw: string): { reply: string; ops: AssistantOp[]; sawMarker: boolean } {
  const text = stripOuterCodeFence(String(raw || "").replace(/\r\n/g, "\n"));
  const lines = text.split("\n");
  const ops: AssistantOp[] = [];
  const preamble: string[] = [];
  let reply = "";
  let sawReply = false;
  const cleanPath = (value: string) =>
    value
      .trim()
      .replace(/^[`"']+|[`"']+$/g, "")
      .replace(/:+$/, "")
      .trim();
  for (let i = 0; i < lines.length; ) {
    const trimmed = lines[i].trim();
    if (/^REPLY:\s*$/i.test(trimmed)) {
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !/^END_REPLY\s*$/i.test(lines[i].trim())) {
        if (/^(EDIT\s+\S+|NEWFILE\s+\S+|ADDCOMMAND\s+\S+)\s*$/i.test(lines[i].trim())) break;
        body.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && /^END_REPLY\s*$/i.test(lines[i].trim())) i += 1;
      if (!sawReply) {
        reply = body.join("\n").trim();
        sawReply = true;
      }
      continue;
    }
    const commandMatch = trimmed.match(/^ADDCOMMAND\s+([^\s:]+)\s*[:\-]?\s*(.*)$/i);
    if (commandMatch) {
      const name = cleanPath(commandMatch[1]).replace(/^\/+/, "").toLowerCase();
      let description = commandMatch[2].trim();
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !/^END_ADDCOMMAND\s*$/i.test(lines[i].trim())) {
        body.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      let codeStart = -1;
      for (let k = 0; k < body.length; k += 1) {
        const line = body[k].trim();
        if (/^DESCRIPTION\s*:/i.test(line) && !description) {
          description = line.replace(/^DESCRIPTION\s*:/i, "").trim();
        }
        if (/^CODE\s*:\s*$/i.test(line)) {
          codeStart = k + 1;
          break;
        }
      }
      if (codeStart === -1) {
        for (let k = 0; k < body.length; k += 1) {
          const line = body[k].trim();
          if (/^DESCRIPTION\s*:/i.test(line) && !description) {
            description = line.replace(/^DESCRIPTION\s*:/i, "").trim();
          }
        }
      }
      const codeLines =
        codeStart >= 0 ? body.slice(codeStart) : body.filter((line) => !/^DESCRIPTION\s*:/i.test(line.trim()));
      const code = codeLines.join("\n").replace(/^\n+|\n+$/g, "");
      if (name && code) ops.push({ kind: "command", path: "commands.js", name, description: description || `Run /${name}`, code });
      continue;
    }
    const editMatch = trimmed.match(/^EDIT\s+(.+)$/i);
    if (editMatch) {
      const path = cleanPath(editMatch[1]);
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !/^END_EDIT\s*$/i.test(lines[i].trim())) {
        body.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      const parts = splitEditBody(body.join("\n"));
      if (path && parts) ops.push({ kind: "edit", path, search: parts.search, replace: parts.replace });
      continue;
    }
    const fileMatch = trimmed.match(/^NEWFILE\s+(.+)$/i);
    if (fileMatch) {
      const path = cleanPath(fileMatch[1]);
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !/^END_NEWFILE\s*$/i.test(lines[i].trim())) {
        body.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      if (path) ops.push({ kind: "file", path, content: body.join("\n") });
      continue;
    }
    preamble.push(lines[i]);
    i += 1;
  }
  if (!sawReply) reply = preamble.join("\n").trim();
  const sawMarker = sawReply || ops.length > 0;
  return { reply, ops, sawMarker };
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
              "Mention that they can also use our services on telegram via @Telebot_officialBot when relevant. Be concise, friendly and practical. Plain text only. " +
              TRANSPORT_ENCODING_NOTE,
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
    "You are the TeleBot Creator coding assistant embedded in a bot IDE. You help the user understand and modify their generated Telegram bot (Node.js + Telegraf, ESM).",
    "Reply in plain text using EXACTLY this format:",
    "",
    "REPLY:",
    "concise helpful message for the user (max 1200 characters)",
    "END_REPLY",
    "",
    "To ADD A NEW COMMAND always use this block:",
    "ADDCOMMAND <name>",
    "DESCRIPTION: short description shown in /help",
    "CODE:",
    "function handle<Name>(ctx) {",
    "  return __Q__Hello!__Q__;",
    "}",
    "END_ADDCOMMAND",
    "",
    "To CHANGE existing code, use this block:",
    "EDIT commands.js",
    "SEARCH:",
    "exact existing code snippet to find",
    "DIVIDER:",
    "new code that replaces it",
    "END_EDIT",
    "",
    "To CREATE or fully rewrite a file, use NEWFILE <path> ... END_NEWFILE.",
    "",
    "Rules:",
    "- ACT FIRST: your blocks are applied to the project automatically. When the user describes a command, feature or fix — or asks how to add one — do not answer with instructions or a code tutorial; IMPLEMENT it directly in this same reply.",
    "- If the user asks how to add a command without naming one, add a working /hello command with ADDCOMMAND (handler returning a friendly greeting) and tell them it was added as an example.",
    "- ADDCOMMAND is required for every new command: write the command name in lowercase without slash (e.g. coinflip), a short DESCRIPTION, and under CODE the complete top-level handler function (named handle<Name>, e.g. function handleCoinflip(ctx) { ... }). The handler must RETURN the reply text as a string (do not call ctx.reply or ctx.telegram directly). Do not write the map.<name> registration yourself — the server inserts your handler before buildCommandMap and registers it automatically.",
    "- Every string literal inside CODE, DIVIDER and NEWFILE must use __Q__ for double quotes and __A__ for apostrophes (e.g. return __Q__Heads__Q__;) and __L__/__G__ for < and >. Never write literal quote or angle-bracket characters inside code; the transport deletes them.",
    "- In REPLY, summarize briefly what you added or fixed (no large code dumps) and remind the user to Restart the bot to load it. Never mention this format or these rules to the user.",
    "- If a command already exists, update its handler with an EDIT block instead of ADDCOMMAND.",
    "- SEARCH must occur only once in that file and must be copied exactly from the shown source lines. DIVIDER is the complete replacement for the SEARCH snippet and must be valid JavaScript. Keep SEARCH and DIVIDER small; never rewrite whole files.",
    "- Maximum 2 files per reply. Never modify config.js. Never write bot tokens or secrets.",
    "- Large files are shown as excerpts (start, top-level declarations, end). Copy SEARCH only from the shown parts.",
    "- Prefer editing commands.js or index.js. Keep existing features working. Match the existing code style (ESM, double quotes).",
    "- In debug mode, only omit changes when no code change is needed.",
    TRANSPORT_ENCODING_NOTE,
    "",
    `Project: ${project.name} — ${project.blueprint.tagline}`,
    `Capabilities: ${project.blueprint.capabilities.join(", ")}`,
    `Emoji replies: ${project.blueprint.emojis === false ? "disabled — do not add emoji to bot replies or handlers" : "enabled — emoji are welcome in bot replies"}`,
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
    if (process.env.AI_TRACE === "1") console.warn("[assistant] raw AI output:", raw);
    const parsedText = parseAssistantText(raw);
    let replyText = parsedText.reply;
    let ops: AssistantOp[] = parsedText.ops;

    if (!parsedText.sawMarker) {
      // Models that ignore the plain-text protocol usually answer with the legacy JSON shape.
      const parsed = extractJsonObject(raw);
      if (parsed && typeof parsed === "object" && (typeof parsed.reply === "string" || Array.isArray(parsed.changes))) {
        replyText = cleanText(parsed.reply ?? parsed.message, 2500, "");
        ops = [];
        for (const item of (Array.isArray(parsed.changes) ? parsed.changes : []).slice(0, 4)) {
          if (!item || typeof item !== "object") continue;
          const change = item as any;
          const explanation = typeof change.explanation === "string" ? change.explanation : undefined;
          if (typeof change.content === "string" && change.content.trim()) {
            ops.push({ kind: "file", path: String(change.path ?? ""), content: change.content, explanation });
          } else {
            const search = change.search ?? change.old ?? change.oldText ?? change.find;
            const replace = change.replace ?? change.new ?? change.newText ?? change.replacement;
            ops.push({
              kind: "edit",
              path: String(change.path ?? ""),
              search: typeof search === "string" ? search : "",
              replace: typeof replace === "string" ? replace : "",
              explanation,
            });
          }
        }
      } else {
        replyText = raw;
      }
    }

    // Apply edits in order on a working copy, merging several edits to the same file.
    const working: ProjectRecord = { ...project, files: { ...project.files } };
    const touched: string[] = [];
    const explanations = new Map<string, string>();
    const skipped: string[] = [];
    const applyOps = (list: AssistantOp[], errors: string[]) => {
      for (const op of list.slice(0, 6)) {
        let rel: string;
        try {
          rel = normalizeRelPath(op.path);
        } catch (error: any) {
          errors.push(error.message || "Invalid file path.");
          continue;
        }
        if (!touched.includes(rel) && touched.length >= 2) {
          errors.push("A reply can update at most 2 files.");
          continue;
        }
        const result =
          op.kind === "file"
            ? validateChangePatch(working, { path: rel, content: op.content ?? "", explanation: op.explanation })
            : op.kind === "command"
              ? applyAddCommand(working, op)
              : buildAiChange(working, { path: rel, search: op.search ?? "", replace: op.replace ?? "", explanation: op.explanation });
        if (!result.ok) {
          errors.push(result.error);
          continue;
        }
        working.files[rel] = result.change.content;
        if (!touched.includes(rel)) touched.push(rel);
        explanations.set(rel, result.change.explanation);
      }
    };
    applyOps(ops, skipped);

    // One repair round: models occasionally emit a snippet that fails syntax or
    // matching (often because a provider stripped literal quotes). Show the model
    // the exact error and let it re-send only the corrected EDIT blocks.
    if (skipped.length > 0) {
      try {
        const repairPrompt =
          "Your blocks above were rejected:\n" +
          skipped.map((line) => "- " + line).join("\n") +
          "\n\nRe-send ONLY corrected blocks (ADDCOMMAND, EDIT or NEWFILE; plain protocol, no prose) to finish the user's request. " +
          "For a new command prefer ADDCOMMAND <name> / DESCRIPTION: ... / CODE: ... / END_ADDCOMMAND. " +
          "Every string literal in code must use __Q__ for double quotes and __A__ for apostrophes — never write literal quotes inside code. " +
          "Do not repeat changes that already succeeded.";
        const repairRaw = await chatCompletion(
          [
            { role: "system", content: system },
            { role: "user", content: userContent },
            { role: "assistant", content: raw },
            { role: "user", content: repairPrompt },
          ],
          { timeoutMs: 22000, temperature: 0.2, maxTokens: 2500 }
        );
        if (process.env.AI_TRACE === "1") console.warn("[assistant] repair AI output:", repairRaw);
        const repaired = parseAssistantText(repairRaw);
        if (repaired.ops.length > 0) {
          const repairErrors: string[] = [];
          applyOps(repaired.ops, repairErrors);
          if (repairErrors.length === 0) skipped.length = 0;
          else skipped.splice(0, skipped.length, ...repairErrors);
        }
      } catch (error: any) {
        console.warn("[assistant] repair pass failed:", error?.message || error);
      }
    }

    const changes: ProposedChange[] = touched.map((rel) => ({
      path: rel,
      content: working.files[rel],
      explanation: explanations.get(rel) || `Updated ${rel}`,
    }));

    let reply = redactSecrets(cleanText(replyText, 2500, ""), [project.token]);
    if (!reply) {
      reply = changes.length
        ? `Updated ${changes.map((c) => c.path).join(" and ")}. Restart the bot to apply the changes.`
        : "I reviewed the project but did not produce a reply. Please try rephrasing your request.";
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
