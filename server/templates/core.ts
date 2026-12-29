// Shared runtime sources for deployable bot templates.
// Every generated file is plain ESM and runs on Node >= 20 with Telegraf only.

export const KIT_JS = String.raw`// Shared helpers injected by TeleBot Creator. Safe to edit, but keep exports intact.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function chunkText(text, size = 3900) {
  const value = String(text == null ? "" : text);
  if (value.length <= size) return [value];
  const chunks = [];
  let rest = value;
  while (rest.length > size) {
    let cut = rest.lastIndexOf("\n", size);
    if (cut < size * 0.5) cut = rest.lastIndexOf(" ", size);
    if (cut < size * 0.5) cut = size;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^\n+/, "");
  }
  if (rest) chunks.push(rest);
  return chunks;
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, Object.assign({}, options, { signal: controller.signal }));
  } finally {
    clearTimeout(timer);
  }
}

export async function getJson(url, options = {}, timeoutMs = 15000) {
  const response = await fetchWithTimeout(url, options, timeoutMs);
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (error) {
    throw new Error("The service returned an invalid response (HTTP " + response.status + ").");
  }
  if (!response.ok) {
    const detail = data && (data.message || data.error || data.msg || data.detail);
    throw new Error("Request failed (HTTP " + response.status + ")" + (detail ? ": " + String(detail).slice(0, 160) : "."));
  }
  if (data && data.success === false) {
    throw new Error(String(data.message || data.error || "The service rejected the request."));
  }
  return data;
}

export async function postJson(url, body, options = {}, timeoutMs = 15000) {
  return getJson(
    url,
    Object.assign(
      {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, options.headers || {}),
        body: JSON.stringify(body),
      },
      options
    ),
    timeoutMs
  );
}

export async function getText(url, options = {}, timeoutMs = 15000) {
  const response = await fetchWithTimeout(url, options, timeoutMs);
  const text = await response.text();
  if (!response.ok) throw new Error("Request failed (HTTP " + response.status + ").");
  return text;
}

export async function getBuffer(url, options = {}, timeoutMs = 20000) {
  const response = await fetchWithTimeout(url, options, timeoutMs);
  if (!response.ok) throw new Error("Download failed (HTTP " + response.status + ").");
  const ab = await response.arrayBuffer();
  return {
    buffer: Buffer.from(ab),
    contentType: response.headers.get("content-type") || "application/octet-stream",
    finalUrl: response.url || url,
  };
}

export async function downloadTelegramFile(bot, fileId, maxBytes = 45 * 1024 * 1024) {
  const link = await bot.telegram.getFileLink(fileId);
  const url = typeof link === "string" ? link : link.href;
  const downloaded = await getBuffer(url, {}, 45000);
  if (downloaded.buffer.length > maxBytes) throw new Error("That file is too large for this bot (limit 45 MB).");
  return downloaded;
}

export function loadStore(name = "data", fallback = {}) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const safe = String(name).replace(/[^a-z0-9_-]/gi, "_") || "data";
  const file = path.join(DATA_DIR, safe + ".json");
  let data = fallback;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    if (parsed && typeof parsed === "object") data = parsed;
  } catch (error) {
    // First run: use the fallback object.
  }
  data.save = function save() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
  };
  return data;
}

export function cleanUser(ctx) {
  const from = (ctx && (ctx.from || (ctx.callbackQuery && ctx.callbackQuery.from))) || {};
  return {
    id: String(from.id || ""),
    username: from.username || "",
    name: [from.first_name, from.last_name].filter(Boolean).join(" ") || from.username || "User",
  };
}

export function mention(user) {
  if (!user) return "there";
  return user.username ? "@" + user.username : escapeHtml(user.name || "friend");
}

export function displayName(from) {
  if (!from) return "Someone";
  const name = [from.first_name, from.last_name].filter(Boolean).join(" ");
  return name || (from.username ? "@" + from.username : "User " + from.id);
}

export function fileUrl(config) {
  return String(config.websiteUrl || "").replace(/\/+$/, "");
}

export function ownerOnly(ctx, config) {
  const id = String(ctx.from && ctx.from.id);
  const owners = [config.ownerId, ...(config.admins || [])].map(String).filter(Boolean);
  return owners.includes(id);
}

export function isPrivate(ctx) {
  return Boolean(ctx.chat && ctx.chat.type === "private");
}

export function replyHtml(ctx, text, extra = {}) {
  return ctx.reply(text, Object.assign({ parse_mode: "HTML", link_preview_options: { is_disabled: true } }, extra));
}

export async function sendLongHtml(ctx, text, extra = {}) {
  const parts = chunkText(text, 3800);
  for (let i = 0; i < parts.length; i += 1) {
    const last = i === parts.length - 1;
    await ctx.reply(parts[i], Object.assign({ parse_mode: "HTML", link_preview_options: { is_disabled: true } }, extra, last ? {} : { reply_markup: undefined }));
  }
}

export function commandListText(config, commands) {
  return commands.map(([cmd, desc]) => "/" + cmd + " — " + desc).join("\n");
}

export async function aiChat(messages, opts = {}) {
  const timeoutMs = opts.timeoutMs || 35000;
  const model = opts.model || "openai";
  const envUrl = (process.env.AI_BASE_URL || "").trim();
  const endpoints = [];
  if (envUrl) endpoints.push({ url: envUrl, kind: "openai" });
  if (opts.endpoint) endpoints.push({ url: opts.endpoint, kind: "openai" });
  endpoints.push({ url: "https://text.pollinations.ai/openai", kind: "openai" });
  endpoints.push({ url: "https://api.qasimdev.dpdns.org/api/groq/ai?apiKey=qasim-dev", kind: "qasim" });
  let lastError = null;
  for (const endpoint of endpoints) {
    try {
      if (endpoint.kind === "openai") {
        const response = await fetchWithTimeout(
          endpoint.url,
          {
            method: "POST",
            headers: Object.assign({ "Content-Type": "application/json" }, process.env.AI_API_KEY ? { Authorization: "Bearer " + process.env.AI_API_KEY } : {}),
            body: JSON.stringify({ model, private: true, messages }),
          },
          timeoutMs
        );
        const text = await response.text();
        if (!response.ok) throw new Error("HTTP " + response.status + " " + text.slice(0, 80));
        let content = "";
        try {
          const data = JSON.parse(text);
          const choice = data && data.choices && data.choices[0];
          content = (choice && choice.message && choice.message.content) || (data && data.data && data.data.result) || "";
        } catch (error) {
          content = text;
        }
        if (typeof content === "object" && content) content = content.text || content.content || "";
        content = String(content || "").trim();
        if (content) return content;
        throw new Error("empty AI response");
      }
      const lastUser = [...messages].reverse().find((m) => m.role === "user");
      const response = await fetchWithTimeout(
        endpoint.url,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: String(lastUser ? lastUser.content : "") }) },
        timeoutMs
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error("HTTP " + response.status);
      const value = data && (data.data ? data.data.result || data.data.response || data.data.text : data.result || data.response || data.text);
      if (typeof value === "string" && value.trim()) return value.trim();
      throw new Error("empty AI response");
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error("AI is unavailable right now" + (lastError ? " (" + String(lastError.message || lastError).slice(0, 100) + ")" : "") + ". Try again in a moment.");
}

/* ------------------------------ safe math evaluator ----------------------------- */

export function evaluateMath(input) {
  const source = String(input || "")
    .toLowerCase()
    .replace(/,/g, "")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/\bpi\b/g, "3.141592653589793")
    .replace(/\be\b/g, "2.718281828459045")
    .replace(/\^/g, "**")
    .replace(/\b(sqrt|sin|cos|tan|asin|acos|atan|log|ln|abs|round|floor|ceil|exp)\s*\(/g, " $1(");
  const tokens = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) { i += 1; continue; }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < source.length && /[0-9.]/.test(source[j])) j += 1;
      const num = Number(source.slice(i, j));
      if (!Number.isFinite(num)) throw new Error("Invalid number");
      tokens.push({ t: "num", v: num });
      i = j;
      continue;
    }
    if (/[a-z]/.test(ch)) {
      let j = i;
      while (j < source.length && /[a-z]/.test(source[j])) j += 1;
      tokens.push({ t: "word", v: source.slice(i, j) });
      i = j;
      continue;
    }
    if ("+-*/%()".includes(ch) || source.startsWith("**", i)) {
      const op = source.startsWith("**", i) ? "**" : ch;
      tokens.push({ t: "op", v: op });
      i += op.length;
      continue;
    }
    throw new Error("Unsupported character: " + ch);
  }
  let pos = 0;
  const peek = () => tokens[pos];
  const take = () => tokens[pos++];
  const FUNCS = {
    sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    log: Math.log10, ln: Math.log, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, exp: Math.exp,
  };
  function parseExpression() {
    let value = parseTerm();
    while (peek() && peek().t === "op" && (peek().v === "+" || peek().v === "-")) {
      const op = take().v;
      const right = parseTerm();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }
  function parseTerm() {
    let value = parseUnary();
    while (peek() && peek().t === "op" && ["*", "/", "%"].includes(peek().v)) {
      const op = take().v;
      const right = parseUnary();
      if ((op === "/" || op === "%") && right === 0) throw new Error("Division by zero");
      value = op === "*" ? value * right : op === "/" ? value / right : value % right;
    }
    return value;
  }
  function parseUnary() {
    if (peek() && peek().t === "op" && (peek().v === "-" || peek().v === "+")) {
      const op = take().v;
      const value = parseUnary();
      return op === "-" ? -value : value;
    }
    return parsePower();
  }
  function parsePower() {
    const base = parsePrimary();
    if (peek() && peek().t === "op" && peek().v === "**") {
      take();
      return Math.pow(base, parseUnary());
    }
    return base;
  }
  function parsePrimary() {
    const token = take();
    if (!token) throw new Error("Incomplete expression");
    if (token.t === "num") return token.v;
    if (token.t === "word") {
      const fn = FUNCS[token.v];
      if (!fn) throw new Error("Unknown function: " + token.v);
      const open = take();
      if (!open || open.v !== "(") throw new Error("Expected ( after " + token.v);
      const arg = parseExpression();
      const close = take();
      if (!close || close.v !== ")") throw new Error("Missing )");
      return fn(arg);
    }
    if (token.v === "(") {
      const value = parseExpression();
      const close = take();
      if (!close || close.v !== ")") throw new Error("Missing )");
      return value;
    }
    throw new Error("Unexpected token: " + token.v);
  }
  const result = parseExpression();
  if (pos < tokens.length) throw new Error("Unexpected token: " + tokens[pos].v);
  if (!Number.isFinite(result)) throw new Error("Result is not a finite number");
  return result;
}

export function formatNumber(value, maxDigits = 10) {
  if (!Number.isFinite(Number(value))) return String(value);
  const num = Number(value);
  if (Number.isInteger(num) && Math.abs(num) < 1e15) return String(num);
  return String(Number(num.toPrecision(maxDigits)));
}

export function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return num + " B";
  if (num < 1024 * 1024) return (num / 1024).toFixed(1) + " KB";
  return (num / (1024 * 1024)).toFixed(2) + " MB";
}

/* --------------------------------- tiny ZIP ---------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(String(entry.name).replace(/\\/g, "/").replace(/^\/+/, ""), "utf8");
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(String(entry.data), "utf8");
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const centralBuffer = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...locals, centralBuffer, end]);
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch (error) {
    return "";
  }
}

export function normalizeUrl(raw) {
  let value = String(raw || "").trim();
  if (!value) return "";
  if (!/^https?:\/\//i.test(value)) value = "https://" + value;
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return "";
    return url.href;
  } catch (error) {
    return "";
  }
}
`;

export const INDEX_JS = String.raw`// Entry point injected by TeleBot Creator.
// Boots the bot with Telegraf and wires every handler exported by commands.js.
import { Telegraf } from "telegraf";
import config from "./config.js";
import * as feature from "./commands.js";
import { commandListText, escapeHtml, loadStore } from "./kit.js";

if (process.env.OWNER_ID && String(process.env.OWNER_ID).trim()) {
  config.ownerId = String(process.env.OWNER_ID).trim();
}

const token = (process.env.BOT_TOKEN || config.token || "").trim();
if (!token) {
  console.error("BOT_TOKEN is missing. Set it in the environment or config.js.");
  process.exit(1);
}
if (!process.env.OWNER_ID && !config.ownerId) {
  console.error("OWNER_ID is missing. Set OWNER_ID to your numeric Telegram user ID.");
  process.exit(1);
}

const apiRoot = (process.env.TELEGRAM_API_BASE || config.telegramApiRoot || "").trim().replace(/\/+$/, "");
const bot = new Telegraf(token, apiRoot ? { telegram: { apiRoot } } : undefined);
const commandList = Array.isArray(feature.commandList) ? feature.commandList : [];
const names = commandList.map((entry) => String(entry[0]).toLowerCase());
const state = loadStore("runtime", { users: {} });
state.users = state.users || {};

function touchUser(ctx) {
  if (ctx.from && ctx.from.id) {
    const isNew = !state.users[String(ctx.from.id)];
    state.users[String(ctx.from.id)] = {
      id: ctx.from.id,
      username: ctx.from.username || "",
      name: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" "),
      firstSeenAt: isNew ? new Date().toISOString() : state.users[String(ctx.from.id)].firstSeenAt,
      lastSeenAt: new Date().toISOString(),
    };
    if (isNew) state.save();
  }
}

bot.use(async (ctx, next) => {
  try {
    touchUser(ctx);
    return await next();
  } catch (error) {
    console.error("[bot] handler error:", error && error.message ? error.message : error);
  }
});

bot.command("id", async (ctx) => {
  const lines = [
    "<b>Your IDs</b>",
    "Telegram user ID: <code>" + escapeHtml(ctx.from.id) + "</code>",
    "Chat ID: <code>" + escapeHtml(ctx.chat.id) + "</code>",
  ];
  if (ctx.from.username) lines.push("Username: @" + escapeHtml(ctx.from.username));
  await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
});

if (typeof feature.registerHandlers === "function") {
  await feature.registerHandlers(bot);
}

if (!names.includes("start")) {
  bot.start(async (ctx) => {
    const payload = String(ctx.payload || "").trim();
    if (payload && typeof feature.onStartPayload === "function") {
      const handled = await feature.onStartPayload(ctx, payload);
      if (handled) return;
    }
    const intro = config.greeting || ("Welcome to " + config.botName + "!");
    const lines = ["<b>" + escapeHtml(config.botName) + "</b>", "", escapeHtml(intro), ""];
    if (commandList.length) lines.push("<b>Commands</b>", escapeHtml(commandListText(config, commandList)));
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });
}

if (!names.includes("help")) {
  bot.help(async (ctx) => {
    const lines = ["<b>" + escapeHtml(config.botName) + " — commands</b>", "", escapeHtml(commandListText(config, commandList) || "No commands registered.")];
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });
}

bot.catch((error, ctx) => {
  console.error("[bot] unhandled error for update " + (ctx && ctx.update && ctx.update.update_id) + ":", error && error.message ? error.message : error);
});

const cleanup = [];
if (typeof feature.startBackground === "function") {
  try {
    const result = await feature.startBackground(bot, config);
    if (typeof result === "function") cleanup.push(result);
  } catch (error) {
    console.error("[bot] background task failed to start:", error && error.message ? error.message : error);
  }
}

await bot.telegram.setMyCommands(commandList.slice(0, 90).map((entry) => ({ command: String(entry[0]).toLowerCase().slice(0, 32), description: String(entry[1]).slice(0, 256) }))).catch((error) => {
  console.warn("[bot] setMyCommands skipped:", error && error.message ? error.message : error);
});

async function shutdown(signal) {
  console.log("[bot] shutting down (" + signal + ")");
  for (const fn of cleanup) { try { fn(); } catch (error) { /* ignore */ } }
  try { bot.stop(signal); } catch (error) { /* ignore */ }
  if (typeof feature.stopBackground === "function") { try { feature.stopBackground(); } catch (error) { /* ignore */ } }
  setTimeout(() => process.exit(0), 1500).unref();
}
process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

console.log("[bot] @" + config.botName + " starting with long polling");
await bot.launch({ dropPendingUpdates: false });
console.log("[bot] polling stopped");
`;

export interface TemplateCore {
  slug: string;
  name: string;
  description: string;
  ownerId: string;
  websiteUrl: string;
  commands: [string, string][];
  configExtras?: Record<string, unknown>;
  dependencies?: Record<string, string>;
  readmeExtra?: string;
}

export function buildCoreFiles(input: TemplateCore): Record<string, string> {
  const pkg = {
    name: "tpl-" + input.slug,
    version: "1.0.0",
    private: true,
    type: "module",
    description: input.description,
    main: "index.js",
    scripts: { start: "node index.js" },
    dependencies: { telegraf: "^4.16.3", ...(input.dependencies || {}) },
    engines: { node: ">=20" },
  };
  const configObject: Record<string, unknown> = {
    botName: input.name,
    token: "@@TOKEN@@",
    ownerId: input.ownerId,
    admins: [],
    greeting: input.description,
    websiteUrl: input.websiteUrl,
    officialBot: "@Telebot_officialBot",
    telegramApiRoot: "",
    aiEndpoint: "",
    ...(input.configExtras || {}),
  };
  const configJson = JSON.stringify(configObject, null, 2).replace('"@@TOKEN@@"', '(process.env.BOT_TOKEN || "").trim()');
  const configFile = "// Generated by TeleBot Creator — template configuration.\n// Secrets stay in environment variables; never paste your bot token here.\nexport default " + configJson + ";\n";
  const readme = [
    "# " + input.name,
    "",
    input.description,
    "",
    "Deployed from TeleBot Creator's template library. Everything is pre-wired: you only configure your bot token, owner ID and the optional settings below.",
    "",
    "## Commands",
    "",
    ...input.commands.map(([cmd, desc]) => "- `/" + cmd + "` — " + desc),
    "",
    "## Configuration",
    "",
    "- `BOT_TOKEN` — from @BotFather, injected by the TeleBot Creator runner (never written into files).",
    "- `OWNER_ID` — your numeric Telegram ID; admin/owner commands only answer to this ID.",
    "- `admins` in `config.js` — optional list of extra numeric admin IDs.",
    ...(input.readmeExtra ? ["", input.readmeExtra] : []),
    "",
    "## Files",
    "",
    "- `index.js` — Telegraf entrypoint, command registration and graceful shutdown.",
    "- `commands.js` — all feature handlers and option schemas.",
    "- `kit.js` — shared HTTP, storage, ZIP, math and AI helpers.",
    "- `config.js` — template settings (token stays in env).",
    "- `package.json` — dependencies and start script.",
    "",
    "Built with [TeleBot Creator](" + input.websiteUrl + ").",
    "",
  ].join("\n");
  return {
    "package.json": JSON.stringify(pkg, null, 2) + "\n",
    "config.js": configFile,
    "index.js": INDEX_JS,
    "kit.js": KIT_JS,
    "README.md": readme,
  };
}
