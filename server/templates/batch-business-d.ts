import type { TemplateDef } from "./types.js";

/* -------------------------------------------------------------------------- */
/*  Advanced File Manager Bot — 50 Stars                                       */
/* -------------------------------------------------------------------------- */

const advancedFileManager: TemplateDef = {
  id: "advanced-file-manager",
  name: "Advanced File Manager Bot",
  description: "Manage, organize and share files with advanced controls.",
  price: 50,
  category: "Files",
  tags: ["files", "folders", "storage", "share"],
  origin: "telebot",
  featured: true,
  howItWorks:
    "A real per-user virtual file system on top of Telegram file_ids. Send any document, video, animation, audio, voice note or photo and it is saved to your current folder (/ls shows it with inline buttons to open folders or download files). /mkdir, /cd, /pwd, /ls, /tree, /find, /get, /mv, /rename and /rm organize everything; /storage shows file counts, sizes and per-folder usage. /share ID creates a public deep link (t.me/<bot>?start=share_TOKEN) that delivers the file to anyone who opens it and counts downloads; /revoke TOKEN kills the link. Files stay hosted by Telegram — the bot stores only file_ids, names, folders and share tokens in data/filemanager.json. Limits: 500 files and 50 active share links per user by default (editable in config.js).",
  commands: [
    { command: "mkdir", description: "Create a folder (/mkdir name or /mkdir a/b)" },
    { command: "cd", description: "Change folder (/cd name, /cd .., /cd /)" },
    { command: "pwd", description: "Show your current folder" },
    { command: "ls", description: "List folders and files (/ls or /ls PATH)" },
    { command: "tree", description: "Show the folder tree" },
    { command: "get", description: "Download a file (/get NAME or /get ID)" },
    { command: "mv", description: "Move a file or folder (/mv SOURCE DEST_FOLDER)" },
    { command: "rename", description: "Rename a file or folder (/rename OLD | NEW)" },
    { command: "rm", description: "Delete a file or folder (/rm NAME or /rm ID)" },
    { command: "find", description: "Search files and folders (/find query)" },
    { command: "share", description: "Create a share link for a file (/share NAME or /share ID)" },
    { command: "revoke", description: "Revoke a share link (/revoke TOKEN)" },
    { command: "storage", description: "Show file, folder and storage stats" },
  ],
  configExtras: { maxFilesPerUser: 500, maxShareLinks: 50 },
  commandsCode: String.raw`import { randomBytes } from "node:crypto";
import { message } from "telegraf/filters";
import config from "./config.js";
import { displayName, escapeHtml, formatBytes, loadStore } from "./kit.js";

const store = loadStore("filemanager", { users: {} });
store.users = store.users || {};

function maxFiles() { return Math.max(10, Number(config.maxFilesPerUser) || 500); }
function maxShares() { return Math.max(1, Number(config.maxShareLinks) || 50); }

function ensureUser(from) {
  const id = String(from.id);
  let user = store.users[id];
  if (!user) {
    user = { id, name: displayName(from), username: from.username || "", cwd: "/", folders: { "/": { createdAt: new Date().toISOString() } }, files: [], shares: {}, fileCounter: 0, createdAt: new Date().toISOString() };
    store.users[id] = user;
  } else {
    user.name = displayName(from);
    user.username = from.username || user.username || "";
  }
  user.folders = user.folders && typeof user.folders === "object" ? user.folders : {};
  if (!user.folders["/"]) user.folders["/"] = { createdAt: new Date().toISOString() };
  user.files = Array.isArray(user.files) ? user.files : [];
  user.shares = user.shares && typeof user.shares === "object" ? user.shares : {};
  user.fileCounter = Number(user.fileCounter) || 0;
  if (!user.folders[user.cwd]) user.cwd = "/";
  return user;
}

function normalizePath(input, cwd) {
  const raw = String(input == null ? "" : input).trim().replace(/\\/g, "/");
  if (!raw) return cwd || "/";
  const base = raw.startsWith("/") ? [] : String(cwd || "/").split("/").filter(Boolean);
  raw.split("/").forEach((part) => {
    if (!part || part === ".") return;
    if (part === "..") base.pop();
    else base.push(part);
  });
  return "/" + base.join("/");
}

function parentOf(p) {
  const parts = String(p).split("/").filter(Boolean);
  parts.pop();
  return "/" + parts.join("/");
}

function baseName(p) {
  const parts = String(p).split("/").filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "/";
}

function joinPath(parent, name) {
  return (parent === "/" ? "" : parent) + "/" + name;
}

function validName(name) {
  const value = String(name || "");
  return value.length >= 1 && value.length <= 48 && value !== "." && value !== ".." && !/[\/\\\x00-\x1f]/.test(value);
}

function botUsername(bot, ctx) {
  return (ctx && ctx.botInfo && ctx.botInfo.username) || (bot && bot.botInfo && bot.botInfo.username) || "your_bot";
}

function listFolder(user, path) {
  const folders = Object.keys(user.folders)
    .filter((p) => p !== "/" && parentOf(p) === path)
    .map((p) => baseName(p))
    .sort((a, b) => a.localeCompare(b));
  const files = user.files.filter((f) => f.folder === path).sort((a, b) => a.name.localeCompare(b.name));
  return { folders, files };
}

function resolveFolder(user, raw) {
  const p = normalizePath(raw == null ? "" : raw, user.cwd);
  return user.folders[p] ? p : null;
}

function findFileIn(user, dir, name) {
  const lower = String(name).toLowerCase();
  return user.files.find((f) => f.folder === dir && f.name.toLowerCase() === lower) || null;
}

function resolveFile(user, raw) {
  const input = String(raw == null ? "" : raw).trim();
  if (!input) return null;
  const idMatch = /^#?(\d+)$/.exec(input);
  if (idMatch) {
    const byId = user.files.find((f) => f.id === Number(idMatch[1]));
    if (byId) return byId;
  }
  const target = normalizePath(input, user.cwd);
  return findFileIn(user, parentOf(target), baseName(target));
}

function uniqueFileName(user, dir, desired) {
  const base = String(desired || "file").replace(/[\/\\\x00-\x1f]/g, "_").slice(0, 60) || "file";
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ext = dot > 0 ? base.slice(dot) : "";
  let name = base;
  let n = 2;
  while (findFileIn(user, dir, name)) { name = stem + " (" + n + ")" + ext; n += 1; }
  return name;
}

function folderText(user, path) {
  const { folders, files } = listFolder(user, path);
  const lines = ["📂 <code>" + escapeHtml(path) + "</code>", ""];
  if (!folders.length && !files.length) lines.push("(empty) — send a file to save it here, or /mkdir name to create a folder.");
  folders.forEach((name) => lines.push("📁 " + escapeHtml(name) + "/"));
  files.forEach((f) => lines.push("📄 " + escapeHtml(f.name) + " · #" + f.id + " · " + formatBytes(f.fileSize)));
  lines.push("", folders.length + " folder(s) · " + files.length + " file(s)", "/cd PATH · /mkdir NAME · /get ID · /mv SRC DEST · /share ID · /tree · /storage");
  return lines.join("\n");
}

function folderKeyboard(user, path) {
  const { folders, files } = listFolder(user, path);
  const rows = [];
  folders.slice(0, 20).forEach((name) => {
    const child = joinPath(path, name);
    const data = "fm:cd:" + Buffer.from(child, "utf8").toString("base64url");
    if (Buffer.byteLength(data) <= 64) rows.push([{ text: "📁 " + name, callback_data: data }]);
  });
  files.slice(0, 20).forEach((f) => rows.push([{ text: "⬇️ " + f.name.slice(0, 30) + " (#" + f.id + ")", callback_data: "fm:get:" + f.id }]));
  if (path !== "/") rows.push([{ text: "⬆️ Up", callback_data: "fm:cd:" + Buffer.from(parentOf(path), "utf8").toString("base64url") }]);
  return rows.length ? { inline_keyboard: rows } : undefined;
}

function extractUpload(msg) {
  if (!msg) return null;
  if (msg.document) return { fileId: msg.document.file_id, uniqueId: msg.document.file_unique_id || "", fileType: "document", name: msg.document.file_name || "document", size: msg.document.file_size || 0, mime: msg.document.mime_type || "" };
  if (msg.video) return { fileId: msg.video.file_id, uniqueId: msg.video.file_unique_id || "", fileType: "video", name: msg.video.file_name || "video.mp4", size: msg.video.file_size || 0, mime: msg.video.mime_type || "video/mp4" };
  if (msg.animation) return { fileId: msg.animation.file_id, uniqueId: msg.animation.file_unique_id || "", fileType: "animation", name: msg.animation.file_name || "animation.mp4", size: msg.animation.file_size || 0, mime: msg.animation.mime_type || "video/mp4" };
  if (msg.audio) return { fileId: msg.audio.file_id, uniqueId: msg.audio.file_unique_id || "", fileType: "audio", name: msg.audio.file_name || "audio.mp3", size: msg.audio.file_size || 0, mime: msg.audio.mime_type || "audio/mpeg" };
  if (msg.voice) return { fileId: msg.voice.file_id, uniqueId: msg.voice.file_unique_id || "", fileType: "voice", name: "voice_" + Date.now() + ".ogg", size: msg.voice.file_size || 0, mime: msg.voice.mime_type || "audio/ogg" };
  if (Array.isArray(msg.photo) && msg.photo.length) {
    const p = msg.photo[msg.photo.length - 1];
    return { fileId: p.file_id, uniqueId: p.file_unique_id || "", fileType: "photo", name: "photo_" + Date.now() + ".jpg", size: p.file_size || 0, mime: "image/jpeg" };
  }
  return null;
}

async function deliver(telegram, chatId, file, caption) {
  const extra = { caption: String(caption || "").slice(0, 1000), parse_mode: "HTML" };
  if (file.fileType === "video") return telegram.sendVideo(chatId, file.fileId, extra);
  if (file.fileType === "animation") return telegram.sendAnimation(chatId, file.fileId, extra);
  if (file.fileType === "audio") return telegram.sendAudio(chatId, file.fileId, extra);
  if (file.fileType === "voice") return telegram.sendVoice(chatId, file.fileId, extra);
  if (file.fileType === "photo") return telegram.sendPhoto(chatId, file.fileId, extra);
  return telegram.sendDocument(chatId, file.fileId, extra);
}

export const commandList = [
  ["mkdir", "Create a folder (/mkdir name or /mkdir a/b)"],
  ["cd", "Change folder (/cd name, /cd .., /cd /)"],
  ["pwd", "Show your current folder"],
  ["ls", "List folders and files (/ls or /ls PATH)"],
  ["tree", "Show the folder tree"],
  ["get", "Download a file (/get NAME or /get ID)"],
  ["mv", "Move a file or folder (/mv SOURCE DEST_FOLDER)"],
  ["rename", "Rename a file or folder (/rename OLD | NEW)"],
  ["rm", "Delete a file or folder (/rm NAME or /rm ID)"],
  ["find", "Search files and folders (/find query)"],
  ["share", "Create a share link for a file (/share NAME or /share ID)"],
  ["revoke", "Revoke a share link (/revoke TOKEN)"],
  ["storage", "Show file, folder and storage stats"],
];

export async function registerHandlers(bot) {
  async function handleUpload(ctx) {
    const msg = ctx.message;
    if (!msg) return;
    const upload = extractUpload(msg);
    if (!upload) return;
    const user = ensureUser(ctx.from);
    if (user.files.length >= maxFiles()) { await ctx.reply("Your file manager is full (" + maxFiles() + " files). Delete files with /rm before adding more."); return; }
    const existing = user.files.find((f) => f.uniqueId && f.uniqueId === upload.uniqueId && f.folder === user.cwd);
    if (existing) { await ctx.reply("📎 That file is already in <code>" + escapeHtml(user.cwd) + "</code> as <b>" + escapeHtml(existing.name) + "</b> (#" + existing.id + "). Use /mv or /rename to organize it.", { parse_mode: "HTML" }); return; }
    const name = uniqueFileName(user, user.cwd, upload.name);
    user.fileCounter += 1;
    const file = { id: user.fileCounter, name, folder: user.cwd, fileId: upload.fileId, uniqueId: upload.uniqueId || "", fileType: upload.fileType, fileSize: Number(upload.size) || 0, mime: upload.mime || "", createdAt: new Date().toISOString() };
    user.files.push(file);
    store.save();
    await ctx.reply("✅ Saved <b>" + escapeHtml(name) + "</b> to <code>" + escapeHtml(user.cwd) + "</code>\nID: #" + file.id + " · " + formatBytes(file.fileSize) + "\n\n/get " + file.id + " — download · /share " + file.id + " — share link · /ls — list folder", { parse_mode: "HTML" });
  }

  bot.on(message("document"), handleUpload);
  bot.on(message("video"), handleUpload);
  bot.on(message("animation"), handleUpload);
  bot.on(message("audio"), handleUpload);
  bot.on(message("voice"), handleUpload);
  bot.on(message("photo"), handleUpload);

  bot.command("mkdir", async (ctx) => {
    const user = ensureUser(ctx.from);
    const raw = String(ctx.payload || "").trim();
    if (!raw) { await ctx.reply("Usage: /mkdir NAME\nExamples: /mkdir invoices · /mkdir projects/2026\nCurrent folder: " + user.cwd); return; }
    const target = normalizePath(raw, user.cwd);
    if (user.folders[target]) { await ctx.reply("📁 <code>" + escapeHtml(target) + "</code> already exists.", { parse_mode: "HTML" }); return; }
    const segments = target.split("/").filter(Boolean);
    for (const segment of segments) {
      if (!validName(segment)) { await ctx.reply("Invalid folder name \"" + escapeHtml(segment) + "\". Use 1–48 characters without slashes or control characters."); return; }
    }
    let prefix = "";
    let created = 0;
    segments.forEach((segment) => {
      prefix = prefix + "/" + segment;
      if (!user.folders[prefix]) { user.folders[prefix] = { createdAt: new Date().toISOString() }; created += 1; }
    });
    store.save();
    await ctx.reply("📁 Created <code>" + escapeHtml(target) + "</code>" + (created > 1 ? " (" + created + " folders)" : "") + ".\n\n/cd " + escapeHtml(target) + " — open it", { parse_mode: "HTML" });
  });

  bot.command("cd", async (ctx) => {
    const user = ensureUser(ctx.from);
    const raw = String(ctx.payload || "").trim();
    const target = raw ? normalizePath(raw, user.cwd) : "/";
    if (!user.folders[target]) { await ctx.reply("📁 Folder not found: <code>" + escapeHtml(target) + "</code>\nSend /ls or /tree to see your folders.", { parse_mode: "HTML" }); return; }
    user.cwd = target;
    store.save();
    await ctx.reply(folderText(user, target), { parse_mode: "HTML", reply_markup: folderKeyboard(user, target) });
  });

  bot.command("pwd", async (ctx) => {
    const user = ensureUser(ctx.from);
    const { folders, files } = listFolder(user, user.cwd);
    await ctx.reply("📍 Current folder: <code>" + escapeHtml(user.cwd) + "</code>\n" + folders.length + " folder(s) · " + files.length + " file(s) · " + user.files.length + " file(s) total", { parse_mode: "HTML" });
  });

  bot.command("ls", async (ctx) => {
    const user = ensureUser(ctx.from);
    const raw = String(ctx.payload || "").trim();
    const path = raw ? normalizePath(raw, user.cwd) : user.cwd;
    if (!user.folders[path]) { await ctx.reply("📁 Folder not found: <code>" + escapeHtml(path) + "</code>", { parse_mode: "HTML" }); return; }
    await ctx.reply(folderText(user, path), { parse_mode: "HTML", reply_markup: folderKeyboard(user, path), link_preview_options: { is_disabled: true } });
  });

  bot.action(/^fm:(cd|get):([A-Za-z0-9_-]+)$/, async (ctx) => {
    const kind = ctx.match[1];
    const value = ctx.match[2];
    const user = ensureUser(ctx.from);
    if (kind === "get") {
      const file = user.files.find((f) => f.id === Number(value));
      if (!file) { await ctx.answerCbQuery("That file was deleted.", { show_alert: true }).catch(() => {}); return; }
      await ctx.answerCbQuery("Sending " + file.name.slice(0, 30) + "…").catch(() => {});
      try { await deliver(ctx.telegram, ctx.from.id, file, "📄 <b>" + escapeHtml(file.name) + "</b>\nFrom " + escapeHtml(file.folder) + " · " + formatBytes(file.fileSize)); }
      catch (error) { await ctx.reply("Could not send that file right now. Please try /get " + file.id + " again."); }
      return;
    }
    let path = "/";
    try { path = Buffer.from(value, "base64url").toString("utf8") || "/"; } catch (error) { path = "/"; }
    if (!user.folders[path]) { await ctx.answerCbQuery("That folder no longer exists.", { show_alert: true }).catch(() => {}); return; }
    user.cwd = path;
    store.save();
    await ctx.answerCbQuery().catch(() => {});
    const extra = { parse_mode: "HTML", reply_markup: folderKeyboard(user, path), link_preview_options: { is_disabled: true } };
    if (ctx.callbackQuery && ctx.callbackQuery.message) await ctx.editMessageText(folderText(user, path), extra).catch(() => ctx.reply(folderText(user, path), extra));
    else await ctx.reply(folderText(user, path), extra);
  });

  bot.command("tree", async (ctx) => {
    const user = ensureUser(ctx.from);
    const lines = ["🌳 <b>Folder tree</b>", "📂 /"];
    const counter = { lines: 0 };
    function walk(path, depth) {
      if (depth > 4 || counter.lines >= 60) return;
      const { folders, files } = listFolder(user, path);
      folders.forEach((name) => {
        if (counter.lines >= 60) return;
        const child = joinPath(path, name);
        const sub = listFolder(user, child);
        lines.push("  ".repeat(depth + 1) + "📁 " + escapeHtml(name) + "/ (" + sub.files.length + " file" + (sub.files.length === 1 ? "" : "s") + ")");
        counter.lines += 1;
        walk(child, depth + 1);
      });
      files.forEach((f) => {
        if (counter.lines >= 60) return;
        lines.push("  ".repeat(depth + 1) + "📄 " + escapeHtml(f.name) + " (#" + f.id + ")");
        counter.lines += 1;
      });
    }
    walk("/", 0);
    if (counter.lines >= 60) lines.push("", "… output capped at 60 entries. Use /ls inside folders to see the rest.");
    lines.push("", "Total: " + user.files.length + " file(s) in " + Object.keys(user.folders).length + " folder(s)");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("get", async (ctx) => {
    const user = ensureUser(ctx.from);
    const file = resolveFile(user, ctx.payload);
    if (!file) { await ctx.reply("File not found: \"" + escapeHtml(String(ctx.payload || "").trim()) + "\" in " + user.cwd + ".\nSend /ls to see files (use the #ID or the exact name), or /find query."); return; }
    store.save();
    try { await deliver(ctx.telegram, ctx.chat.id, file, "📄 <b>" + escapeHtml(file.name) + "</b>\nFrom " + escapeHtml(file.folder) + " · " + formatBytes(file.fileSize)); }
    catch (error) { await ctx.reply("Could not send that file right now. Please try /get " + file.id + " again later."); }
  });

  bot.command("mv", async (ctx) => {
    const user = ensureUser(ctx.from);
    const raw = String(ctx.payload || "").trim();
    const parts = raw.includes("|") ? raw.split("|").map((p) => p.trim()) : raw.split(/\s+/).filter(Boolean);
    if (parts.length < 2) { await ctx.reply("Usage: /mv SOURCE DEST_FOLDER\nExamples: /mv report.pdf archive · /mv #12 invoices · /mv \"my file.pdf\" | archive\nUse | when names contain spaces."); return; }
    const source = parts[0];
    const destInput = parts.slice(1).join(" ").trim();
    const destPath = normalizePath(destInput, user.cwd);
    if (!user.folders[destPath]) { await ctx.reply("Destination folder not found: <code>" + escapeHtml(destPath) + "</code>\nCreate it with /mkdir or check /tree.", { parse_mode: "HTML" }); return; }
    const srcPath = normalizePath(source, user.cwd);
    if (user.folders[srcPath] && !/^#?\d+$/.test(source)) {
      if (srcPath === "/") { await ctx.reply("You cannot move the root folder."); return; }
      if (destPath === srcPath || destPath.startsWith(srcPath + "/")) { await ctx.reply("You cannot move a folder into itself."); return; }
      const newPath = joinPath(destPath, baseName(srcPath));
      if (user.folders[newPath]) { await ctx.reply("📁 <code>" + escapeHtml(newPath) + "</code> already exists. Rename the folder first with /rename.", { parse_mode: "HTML" }); return; }
      const moved = {};
      Object.keys(user.folders).forEach((key) => {
        if (key === srcPath) moved[newPath] = user.folders[key];
        else if (key.startsWith(srcPath + "/")) moved[newPath + key.slice(srcPath.length)] = user.folders[key];
        else moved[key] = user.folders[key];
      });
      user.folders = moved;
      user.files.forEach((f) => { if (f.folder === srcPath) f.folder = newPath; else if (f.folder.startsWith(srcPath + "/")) f.folder = newPath + f.folder.slice(srcPath.length); });
      if (user.cwd === srcPath || user.cwd.startsWith(srcPath + "/")) user.cwd = newPath + user.cwd.slice(srcPath.length);
      store.save();
      await ctx.reply("✅ Moved folder <code>" + escapeHtml(srcPath) + "</code> → <code>" + escapeHtml(newPath) + "</code>", { parse_mode: "HTML" });
      return;
    }
    const file = resolveFile(user, source);
    if (!file) { await ctx.reply("File not found: \"" + escapeHtml(source) + "\" in " + user.cwd + ". Send /ls to see files."); return; }
    if (file.folder === destPath) { await ctx.reply("📄 " + file.name + " is already in " + destPath + "."); return; }
    if (findFileIn(user, destPath, file.name)) { await ctx.reply("A file named \"" + escapeHtml(file.name) + "\" already exists in " + escapeHtml(destPath) + ". Rename one first with /rename."); return; }
    const from = file.folder;
    file.folder = destPath;
    store.save();
    await ctx.reply("✅ Moved <b>" + escapeHtml(file.name) + "</b> from <code>" + escapeHtml(from) + "</code> to <code>" + escapeHtml(destPath) + "</code>", { parse_mode: "HTML" });
  });

  bot.command("rename", async (ctx) => {
    const user = ensureUser(ctx.from);
    const raw = String(ctx.payload || "").trim();
    const parts = raw.split("|").map((p) => p.trim());
    if (parts.length < 2 || !parts[0] || !parts[1]) { await ctx.reply("Usage: /rename OLD_NAME | NEW_NAME\nExample: /rename draft.pdf final report.pdf"); return; }
    const source = parts[0];
    const newName = parts.slice(1).join(" | ").trim();
    if (!validName(newName)) { await ctx.reply("New name must be 1–48 characters without slashes or control characters."); return; }
    const srcPath = normalizePath(source, user.cwd);
    if (user.folders[srcPath] && !/^#?\d+$/.test(source)) {
      if (srcPath === "/") { await ctx.reply("You cannot rename the root folder."); return; }
      const newPath = joinPath(parentOf(srcPath), newName);
      if (user.folders[newPath]) { await ctx.reply("📁 <code>" + escapeHtml(newPath) + "</code> already exists.", { parse_mode: "HTML" }); return; }
      const moved = {};
      Object.keys(user.folders).forEach((key) => {
        if (key === srcPath) moved[newPath] = user.folders[key];
        else if (key.startsWith(srcPath + "/")) moved[newPath + key.slice(srcPath.length)] = user.folders[key];
        else moved[key] = user.folders[key];
      });
      user.folders = moved;
      user.files.forEach((f) => { if (f.folder === srcPath) f.folder = newPath; else if (f.folder.startsWith(srcPath + "/")) f.folder = newPath + f.folder.slice(srcPath.length); });
      if (user.cwd === srcPath || user.cwd.startsWith(srcPath + "/")) user.cwd = newPath + user.cwd.slice(srcPath.length);
      store.save();
      await ctx.reply("✅ Renamed folder <code>" + escapeHtml(srcPath) + "</code> → <code>" + escapeHtml(newPath) + "</code>", { parse_mode: "HTML" });
      return;
    }
    const file = resolveFile(user, source);
    if (!file) { await ctx.reply("File or folder not found: \"" + escapeHtml(source) + "\" in " + user.cwd + ". Send /ls to see what is here."); return; }
    const clash = findFileIn(user, file.folder, newName);
    if (clash && clash.id !== file.id) { await ctx.reply("A file named \"" + escapeHtml(newName) + "\" already exists in " + escapeHtml(file.folder) + "."); return; }
    const oldName = file.name;
    file.name = newName;
    store.save();
    await ctx.reply("✅ Renamed <b>" + escapeHtml(oldName) + "</b> → <b>" + escapeHtml(newName) + "</b>", { parse_mode: "HTML" });
  });

  bot.command("rm", async (ctx) => {
    const user = ensureUser(ctx.from);
    const raw = String(ctx.payload || "").trim();
    if (!raw) { await ctx.reply("Usage: /rm NAME_OR_ID\nExamples: /rm #12 · /rm old-reports (deletes the folder and everything inside)"); return; }
    const folderPath = raw.startsWith("#") || /^\d+$/.test(raw) ? null : (user.folders[normalizePath(raw, user.cwd)] ? normalizePath(raw, user.cwd) : null);
    if (folderPath) {
      if (folderPath === "/") { await ctx.reply("You cannot delete the root folder."); return; }
      const prefix = folderPath + "/";
      let removedFolders = 0;
      Object.keys(user.folders).forEach((key) => { if (key === folderPath || key.startsWith(prefix)) { delete user.folders[key]; removedFolders += 1; } });
      const removedIds = new Set(user.files.filter((f) => f.folder === folderPath || f.folder.startsWith(prefix)).map((f) => f.id));
      user.files = user.files.filter((f) => !removedIds.has(f.id));
      Object.keys(user.shares).forEach((token) => { if (removedIds.has(user.shares[token].fileId)) delete user.shares[token]; });
      if (user.cwd === folderPath || user.cwd.startsWith(prefix)) user.cwd = "/";
      store.save();
      await ctx.reply("🗑 Deleted folder <code>" + escapeHtml(folderPath) + "</code> — " + removedFolders + " folder(s) and " + removedIds.size + " file(s) removed.", { parse_mode: "HTML" });
      return;
    }
    const file = resolveFile(user, raw);
    if (!file) { await ctx.reply("File or folder not found: \"" + escapeHtml(raw) + "\" in " + user.cwd + ". Send /ls to see what is here."); return; }
    user.files = user.files.filter((f) => f.id !== file.id);
    Object.keys(user.shares).forEach((token) => { if (user.shares[token].fileId === file.id) delete user.shares[token]; });
    store.save();
    await ctx.reply("🗑 Deleted <b>" + escapeHtml(file.name) + "</b> (#" + file.id + ") and revoked its share links.");
  });

  bot.command("find", async (ctx) => {
    const user = ensureUser(ctx.from);
    const query = String(ctx.payload || "").trim().toLowerCase();
    if (!query) { await ctx.reply("Usage: /find QUERY\nExample: /find invoice"); return; }
    const fileHits = user.files.filter((f) => f.name.toLowerCase().includes(query) || f.folder.toLowerCase().includes(query));
    const folderHits = Object.keys(user.folders).filter((p) => p !== "/" && p.toLowerCase().includes(query));
    if (!fileHits.length && !folderHits.length) { await ctx.reply("No files or folders matched \"" + escapeHtml(query) + "\"."); return; }
    const lines = ["🔎 <b>Matches for \"" + escapeHtml(query) + "\"</b>", ""];
    folderHits.slice(0, 12).forEach((p) => lines.push("📁 <code>" + escapeHtml(p) + "</code> · /cd " + escapeHtml(p)));
    fileHits.slice(0, 16).forEach((f) => lines.push("📄 <b>" + escapeHtml(f.name) + "</b> (#" + f.id + ") in <code>" + escapeHtml(f.folder) + "</code> · /get " + f.id));
    const total = fileHits.length + folderHits.length;
    const shown = Math.min(12, folderHits.length) + Math.min(16, fileHits.length);
    if (total > shown) lines.push("", "Showing " + shown + " of " + total + " matches — use a more specific query.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("share", async (ctx) => {
    const user = ensureUser(ctx.from);
    const file = resolveFile(user, ctx.payload);
    if (!file) { await ctx.reply("File not found: \"" + escapeHtml(String(ctx.payload || "").trim()) + "\" in " + user.cwd + ". Send /ls to see files, then /share ID."); return; }
    const active = Object.keys(user.shares).filter((t) => user.shares[t] && user.files.some((f) => f.id === user.shares[t].fileId));
    if (active.length >= maxShares()) { await ctx.reply("You already have " + active.length + " active share links (limit " + maxShares() + "). Revoke one with /revoke TOKEN."); return; }
    const token = randomBytes(5).toString("hex").toUpperCase();
    user.shares[token] = { fileId: file.id, name: file.name, downloads: 0, createdAt: new Date().toISOString() };
    store.save();
    const link = "https://t.me/" + botUsername(bot, ctx) + "?start=share_" + token;
    await ctx.reply("🔗 <b>Share link created</b>\n<code>" + escapeHtml(link) + "</code>\n\nFile: " + escapeHtml(file.name) + " (#" + file.id + ")\nAnyone who opens the link gets the file in a private chat with this bot.\nRevoke it with /revoke " + token, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("revoke", async (ctx) => {
    const user = ensureUser(ctx.from);
    const token = String(ctx.payload || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!token) { await ctx.reply("Usage: /revoke TOKEN\nTokens are shown when you run /share."); return; }
    if (!user.shares[token]) { await ctx.reply("No share link with token " + escapeHtml(token) + " in your account."); return; }
    delete user.shares[token];
    store.save();
    await ctx.reply("🔒 Share link " + escapeHtml(token) + " revoked. Anyone opening it now gets an invalid-link message.");
  });

  bot.command("storage", async (ctx) => {
    const user = ensureUser(ctx.from);
    const totalBytes = user.files.reduce((sum, f) => sum + (Number(f.fileSize) || 0), 0);
    const byFolder = {};
    user.files.forEach((f) => { byFolder[f.folder] = byFolder[f.folder] || { files: 0, bytes: 0 }; byFolder[f.folder].files += 1; byFolder[f.folder].bytes += Number(f.fileSize) || 0; });
    const top = Object.keys(byFolder).sort((a, b) => byFolder[b].files - byFolder[a].files).slice(0, 6);
    const shareCount = Object.keys(user.shares).filter((t) => user.shares[t] && user.files.some((f) => f.id === user.shares[t].fileId)).length;
    const lines = ["💾 <b>Storage overview</b>", "", "Files: " + user.files.length + "/" + maxFiles(), "Folders: " + Object.keys(user.folders).length, "Total size: " + formatBytes(totalBytes), "Active share links: " + shareCount + "/" + maxShares()];
    if (top.length) {
      lines.push("", "<b>By folder</b>");
      top.forEach((folder) => lines.push("<code>" + escapeHtml(folder) + "</code> — " + byFolder[folder].files + " file(s) · " + formatBytes(byFolder[folder].bytes)));
    }
    lines.push("", "<i>Files are hosted by Telegram; this bot stores only file_ids and metadata.</i>");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });
}

export async function onStartPayload(ctx, payload) {
  if (!String(payload || "").startsWith("share_")) return false;
  const token = String(payload).slice(6).toUpperCase().replace(/[^A-Z0-9]/g, "");
  let owner = null;
  let share = null;
  Object.keys(store.users).forEach((uid) => {
    const u = store.users[uid];
    if (!share && u && u.shares && u.shares[token]) { share = u.shares[token]; owner = u; }
  });
  if (!share || !owner) { await ctx.reply("🔗 This share link is invalid or was revoked by its owner."); return true; }
  const file = (owner.files || []).find((f) => f.id === share.fileId);
  if (!file) { await ctx.reply("🔗 The shared file was deleted by its owner."); return true; }
  ensureUser(ctx.from);
  store.save();
  try {
    const uname = (ctx.botInfo && ctx.botInfo.username) || "this bot";
    await deliver(ctx.telegram, ctx.chat.id, file, "📤 <b>" + escapeHtml(file.name) + "</b>\nShared by " + escapeHtml(owner.name || "a user") + " via @" + escapeHtml(uname) + "'s file manager.");
    share.downloads = (Number(share.downloads) || 0) + 1;
    store.save();
  } catch (error) {
    await ctx.reply("Could not send the shared file right now. Ask the owner to share it again.");
  }
  return true;
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Video Pome Pome Bot — 130 Stars                                            */
/* -------------------------------------------------------------------------- */

const EFFECT_KEYS = ["vhs", "mirror", "bw", "sepia", "invert", "huespin", "zoom", "boomerang", "slow", "fast"] as const;

const videoPomePome: TemplateDef = {
  id: "video-pome-pome",
  name: "Video Pome Pome Bot",
  description: "Add fun pome-style effects and edits to your videos.",
  price: 130,
  category: "Media",
  tags: ["video", "ffmpeg", "effects", "editor"],
  origin: "telebot",
  featured: true,
  howItWorks:
    "A real ffmpeg video editor inside Telegram. Send a video, GIF/animation, round video note or a video document (up to 45 MB); the bot replies with an inline keyboard of 10 effects and renders the one you tap: VHS (boosted colour + animated grain), Mirror, Black & White, Sepia, Invert, Hue spin, Zoom pulse (probes dimensions and fps with ffprobe, then uses zoompan), Boomerang (forward + reversed concat; capped at 12 MB and 30 seconds), Slow motion (0.5× video with atempo-slowed audio) and Fast motion (2×). The rendered MP4 is uploaded back to the chat and temp files in os.tmpdir() are deleted. Needs ffmpeg and ffprobe on PATH (FFMPEG_PATH / FFPROBE_PATH override them; the Docker image installs ffmpeg). If ffmpeg is missing, the bot replies with a clear install message instead of failing.",
  commands: [{ command: "effects", description: "List the 10 video effects, limits and how to use them" }],
  configExtras: {
    maxInputMB: 45,
    maxBoomerangMB: 12,
    maxBoomerangSeconds: 30,
    ffmpegTimeoutSec: 150,
    greeting:
      "Send me a video (up to 45 MB — video, GIF, round video note or video file) and pick one of 10 real ffmpeg effects: VHS, Mirror, Black & White, Sepia, Invert, Hue spin, Zoom pulse, Boomerang, Slow motion and Fast motion. I render the edit and send the video back.",
  },
  commandsCode: String.raw`import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { message } from "telegraf/filters";
import config from "./config.js";
import { downloadTelegramFile, escapeHtml, formatBytes, loadStore } from "./kit.js";

const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";
const JOB_TTL_MS = 60 * 60 * 1000;
const MAX_JOBS = 300;

const EFFECTS = {
  vhs: { label: "📼 VHS", desc: "Retro tape colour with animated grain" },
  mirror: { label: "🪞 Mirror", desc: "Flip the video horizontally" },
  bw: { label: "⚫ Black & White", desc: "High-contrast monochrome" },
  sepia: { label: "🟤 Sepia", desc: "Warm old-photo tone" },
  invert: { label: "🎞 Invert", desc: "Negative colours" },
  huespin: { label: "🌈 Hue spin", desc: "Cycling rainbow hue" },
  zoom: { label: "🔍 Zoom pulse", desc: "Rhythmic punch-in zoom" },
  boomerang: { label: "🔁 Boomerang", desc: "Plays forward then reverses" },
  slow: { label: "🐢 Slow motion", desc: "0.5× speed with slowed audio" },
  fast: { label: "⚡ Fast motion", desc: "2× speed with sped-up audio" },
};
const EFFECT_KEYS = ["vhs", "mirror", "bw", "sepia", "invert", "huespin", "zoom", "boomerang", "slow", "fast"];

const store = loadStore("videopome", { users: {}, jobs: {} });
store.users = store.users || {};
store.jobs = store.jobs && typeof store.jobs === "object" ? store.jobs : {};

function maxInputBytes() { return Math.max(1, Number(config.maxInputMB) || 45) * 1024 * 1024; }
function maxBoomerangBytes() { return Math.max(1, Number(config.maxBoomerangMB) || 12) * 1024 * 1024; }
function timeoutMs() { return Math.max(30000, (Number(config.ffmpegTimeoutSec) || 150) * 1000); }

function userRecord(from) {
  const id = String(from.id);
  if (!store.users[id]) store.users[id] = { jobs: 0, lastEffect: "", lastAt: null };
  return store.users[id];
}

function pruneJobs() {
  const now = Date.now();
  const entries = Object.keys(store.jobs).map((id) => ({ id, at: Number(store.jobs[id].createdAt) || 0 })).sort((a, b) => a.at - b.at);
  entries.forEach((entry, index) => {
    if (now - entry.at > JOB_TTL_MS || entries.length - index > MAX_JOBS) delete store.jobs[entry.id];
  });
}

function guessExt(name, mime) {
  const match = /\.([a-z0-9]{2,5})$/i.exec(String(name || ""));
  if (match) return "." + match[1].toLowerCase();
  const value = String(mime || "").toLowerCase();
  if (value.includes("webm")) return ".webm";
  if (value.includes("quicktime")) return ".mov";
  if (value.includes("matroska")) return ".mkv";
  if (value.includes("3gpp")) return ".3gp";
  return ".mp4";
}

let ffmpegReadyPromise = null;

function ffmpegReady() {
  if (ffmpegReadyPromise) return ffmpegReadyPromise;
  ffmpegReadyPromise = new Promise((resolve) => {
    let done = false;
    const finish = (value) => { if (!done) { done = true; resolve(value); } };
    let child;
    try { child = spawn(FFMPEG, ["-version"], { stdio: ["ignore", "ignore", "ignore"] }); } catch (error) { finish(false); return; }
    const timer = setTimeout(() => { try { child.kill("SIGKILL"); } catch (error) { /* ignore */ } finish(false); }, 8000);
    child.on("error", () => { clearTimeout(timer); finish(false); });
    child.on("close", (code) => { clearTimeout(timer); finish(code === 0); });
  });
  return ffmpegReadyPromise;
}

function runProbe(file) {
  return new Promise((resolve) => {
    let stdout = "";
    let done = false;
    const finish = (value) => { if (!done) { done = true; resolve(value); } };
    let child;
    try { child = spawn(FFPROBE, ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file], { stdio: ["ignore", "pipe", "ignore"] }); } catch (error) { finish(null); return; }
    const timer = setTimeout(() => { try { child.kill("SIGKILL"); } catch (error) { /* ignore */ } finish(null); }, 20000);
    child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
    child.on("error", () => { clearTimeout(timer); finish(null); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) { finish(null); return; }
      try {
        const data = JSON.parse(stdout);
        const streams = Array.isArray(data.streams) ? data.streams : [];
        const video = streams.find((s) => s.codec_type === "video");
        const hasAudio = streams.some((s) => s.codec_type === "audio");
        if (!video) { finish(null); return; }
        let fps = 25;
        const rate = String(video.avg_frame_rate || video.r_frame_rate || "25/1");
        const parts = rate.split("/");
        const num = Number(parts[0]);
        const den = Number(parts[1] || 1);
        if (num > 0 && den > 0) fps = Math.max(10, Math.min(60, Math.round(num / den)));
        finish({ hasAudio: hasAudio, duration: Number(data.format && data.format.duration) || Number(video.duration) || 0, width: Number(video.width) || 0, height: Number(video.height) || 0, fps: fps });
      } catch (error) {
        finish(null);
      }
    });
  });
}

function buildFfmpegArgs(key, input, output, probe) {
  const hasAudio = Boolean(probe && probe.hasAudio);
  const base = ["-y", "-hide_banner", "-loglevel", "error", "-i", input];
  const enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];
  const audioCopy = hasAudio ? ["-c:a", "copy"] : ["-an"];
  if (key === "vhs") return base.concat(["-vf", "eq=saturation=1.15:contrast=1.08:brightness=0.03,noise=alls=10:allf=t+u"], enc, audioCopy, output);
  if (key === "mirror") return base.concat(["-vf", "hflip"], enc, audioCopy, output);
  if (key === "bw") return base.concat(["-vf", "hue=s=0,eq=contrast=1.15:brightness=0.02"], enc, audioCopy, output);
  if (key === "sepia") return base.concat(["-vf", "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131"], enc, audioCopy, output);
  if (key === "invert") return base.concat(["-vf", "negate"], enc, audioCopy, output);
  if (key === "huespin") return base.concat(["-vf", "hue=h='360*t/2'"], enc, audioCopy, output);
  if (key === "zoom") {
    const w = probe && probe.width ? probe.width : 0;
    const h = probe && probe.height ? probe.height : 0;
    const fps = probe && probe.fps ? probe.fps : 25;
    if (w >= 16 && h >= 16) {
      let targetW = w;
      let targetH = h;
      if (w > 1920 || h > 1080) {
        const factor = Math.min(1920 / w, 1080 / h);
        targetW = Math.max(16, Math.floor((w * factor) / 2) * 2);
        targetH = Math.max(16, Math.floor((h * factor) / 2) * 2);
      }
      const pre = targetW !== w || targetH !== h ? "scale=" + targetW + ":" + targetH + "," : "";
      const filter = pre + "zoompan=z='1+0.07*sin(2*PI*on/" + Math.max(10, Math.round(fps)) + ")':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=" + targetW + "x" + targetH + ":fps=" + fps;
      const out = base.concat(["-vf", filter]);
      if (hasAudio) out.push("-c:a", "copy", "-shortest");
      else out.push("-an");
      return out.concat(enc, output);
    }
    return base.concat(["-vf", "scale=iw*1.08:ih*1.08,crop=iw/1.08:ih/1.08"], enc, audioCopy, output);
  }
  if (key === "boomerang") return base.concat(["-filter_complex", "[0:v]split[v1][v2];[v2]reverse[vr];[v1][vr]concat=n=2:v=1:a=0[out]", "-map", "[out]", "-an"], enc, output);
  if (key === "slow" || key === "fast") {
    const factor = key === "slow" ? "2.0" : "0.5";
    const tempo = key === "slow" ? "0.5" : "2.0";
    const out = base.concat(["-vf", "setpts=" + factor + "*PTS"]);
    if (hasAudio) out.push("-af", "atempo=" + tempo, "-c:a", "aac", "-b:a", "128k");
    else out.push("-an");
    return out.concat(enc, output);
  }
  return base.concat(["-vf", "hflip"], enc, audioCopy, output);
}

function lastLine(text) {
  const lines = String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return (lines[lines.length - 1] || "").slice(0, 220);
}

function runFfmpeg(args, limitMs) {
  return new Promise((resolve, reject) => {
    let stderr = "";
    let settled = false;
    let child;
    try { child = spawn(FFMPEG, args, { stdio: ["ignore", "ignore", "pipe"] }); } catch (error) { reject(new Error("ffmpeg could not be started: " + String(error.message || error))); return; }
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill("SIGKILL"); } catch (error) { /* ignore */ }
      reject(new Error("ffmpeg timed out after " + Math.round(limitMs / 1000) + " seconds. Try a shorter clip."));
    }, limitMs);
    child.stderr.on("data", (chunk) => { stderr = (stderr + chunk.toString()).slice(-2400); });
    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(error && error.code === "ENOENT" ? "ffmpeg is not installed on this server. Install it with your package manager or set FFMPEG_PATH." : "ffmpeg failed to start: " + String(error.message || error)));
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error("ffmpeg exited with code " + code + (stderr ? ": " + lastLine(stderr) : ".")));
    });
  });
}

function effectKeyboard(jobId) {
  const rows = [];
  for (let i = 0; i < EFFECT_KEYS.length; i += 2) {
    rows.push(EFFECT_KEYS.slice(i, i + 2).map((key) => ({ text: EFFECTS[key].label, callback_data: "vp:" + jobId + ":" + key })));
  }
  rows.push([{ text: "✖️ Cancel", callback_data: "vp:" + jobId + ":cancel" }]);
  return { inline_keyboard: rows };
}

export const commandList = [
  ["effects", "List the 10 video effects, limits and how to use them"],
];

export async function registerHandlers(bot) {
  bot.command("effects", async (ctx) => {
    const lines = ["🎬 <b>Video effects</b>", "", "Send a video (up to " + formatBytes(maxInputBytes()) + ") and tap an effect button:", ""];
    EFFECT_KEYS.forEach((key) => lines.push(EFFECTS[key].label + " — " + EFFECTS[key].desc));
    lines.push("", "Limits: input up to " + formatBytes(maxInputBytes()) + " · Boomerang up to " + formatBytes(maxBoomerangBytes()) + " and " + (Number(config.maxBoomerangSeconds) || 30) + " seconds · rendering timeout " + Math.round(timeoutMs() / 1000) + " seconds.", "Effect buttons expire after 1 hour; send the video again to get a fresh menu.", "", "<i>Rendering runs locally with ffmpeg (libx264). Requires ffmpeg and ffprobe on the server.</i>");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  async function onVideo(ctx) {
    const msg = ctx.message;
    if (!msg) return;
    const media = msg.video || msg.animation || msg.video_note || (msg.document && /^video\//i.test(msg.document.mime_type || "") ? msg.document : null);
    if (!media || !media.file_id) return;
    const size = Number(media.file_size) || 0;
    if (size > maxInputBytes()) { await ctx.reply("That video is " + formatBytes(size) + " — the limit is " + formatBytes(maxInputBytes()) + ". Send a shorter or lower-resolution clip and try again."); return; }
    pruneJobs();
    const jobId = randomBytes(5).toString("hex");
    store.jobs[jobId] = { userId: String(ctx.from.id), fileId: media.file_id, fileName: media.file_name || "video" + guessExt("", media.mime_type || ""), mime: media.mime_type || "", fileSize: size, createdAt: Date.now() };
    store.save();
    const lines = ["🎬 <b>" + escapeHtml(config.botName) + "</b> received your video" + (size ? " (" + formatBytes(size) + ")" : "") + ".", "", "Pick an effect — I render it with ffmpeg and send the edited video back:", ""];
    EFFECT_KEYS.forEach((key) => lines.push("• " + EFFECTS[key].label + " — " + EFFECTS[key].desc));
    lines.push("", "Boomerang limit: " + formatBytes(maxBoomerangBytes()) + " · " + (Number(config.maxBoomerangSeconds) || 30) + " seconds.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", reply_markup: effectKeyboard(jobId), link_preview_options: { is_disabled: true } });
  }

  bot.on(message("video"), onVideo);
  bot.on(message("animation"), onVideo);
  bot.on(message("video_note"), onVideo);
  bot.on(message("document"), onVideo);

  bot.action(/^vp:([a-f0-9]+):([a-z]+)$/, async (ctx) => {
    const jobId = ctx.match[1];
    const key = ctx.match[2];
    const job = store.jobs[jobId];
    if (!job || job.userId !== String(ctx.from.id)) { await ctx.answerCbQuery("This effect menu expired or belongs to someone else. Send the video again.", { show_alert: true }).catch(() => {}); return; }
    if (Date.now() - Number(job.createdAt || 0) > JOB_TTL_MS) { delete store.jobs[jobId]; store.save(); await ctx.answerCbQuery("This effect menu expired. Send the video again.", { show_alert: true }).catch(() => {}); return; }
    const cbMessage = ctx.callbackQuery && ctx.callbackQuery.message;
    const chatId = cbMessage && cbMessage.chat ? cbMessage.chat.id : ctx.from.id;
    const statusId = cbMessage ? cbMessage.message_id : null;
    const setStatus = async (text) => { if (statusId) await ctx.telegram.editMessageText(chatId, statusId, undefined, text, { parse_mode: "HTML", link_preview_options: { is_disabled: true } }).catch(() => {}); };
    if (key === "cancel") {
      delete store.jobs[jobId];
      store.save();
      await ctx.answerCbQuery("Cancelled.").catch(() => {});
      if (statusId) await ctx.telegram.deleteMessage(chatId, statusId).catch(() => {});
      return;
    }
    const effect = EFFECTS[key];
    if (!effect) { await ctx.answerCbQuery("Unknown effect.", { show_alert: true }).catch(() => {}); return; }
    if (!(await ffmpegReady())) {
      await ctx.answerCbQuery().catch(() => {});
      await setStatus("⚠️ <b>ffmpeg is not available on this server</b>\nInstall ffmpeg (includes ffprobe) on the host or in the Docker image, or set FFMPEG_PATH / FFPROBE_PATH, then send the video again.");
      return;
    }
    await ctx.answerCbQuery("Rendering " + effect.label + "…").catch(() => {});
    await setStatus("⏳ Rendering <b>" + escapeHtml(effect.label) + "</b>…\nThis can take a little while for longer clips.");
    let dir = "";
    try {
      if (key === "boomerang" && Number(job.fileSize || 0) > maxBoomerangBytes()) throw new Error("Boomerang is limited to " + formatBytes(maxBoomerangBytes()) + " videos. Try VHS, Mirror or Slow motion instead.");
      dir = fs.mkdtempSync(path.join(os.tmpdir(), "pome-"));
      const downloaded = await downloadTelegramFile(bot, job.fileId, maxInputBytes() + 1024 * 1024);
      const input = path.join(dir, "input" + guessExt(job.fileName, job.mime));
      fs.writeFileSync(input, downloaded.buffer);
      const probe = await runProbe(input);
      const maxBoomerangSeconds = Math.max(5, Number(config.maxBoomerangSeconds) || 30);
      if (key === "boomerang" && probe && probe.duration > maxBoomerangSeconds + 0.75) throw new Error("Boomerang is limited to " + maxBoomerangSeconds + "-second videos (yours is " + Math.round(probe.duration) + " s). Trim the clip or pick another effect.");
      const output = path.join(dir, "pome-" + key + ".mp4");
      await runFfmpeg(buildFfmpegArgs(key, input, output, probe), timeoutMs());
      const stat = fs.statSync(output);
      if (!stat.size) throw new Error("ffmpeg produced an empty file.");
      if (stat.size > 49 * 1024 * 1024) throw new Error("The edited video is " + formatBytes(stat.size) + ", above Telegram's 50 MB bot upload limit. Try a shorter clip or a lower-resolution source.");
      await ctx.replyWithVideo({ source: fs.createReadStream(output), filename: "pome-" + key + ".mp4" }, { caption: "✨ <b>" + effect.label + "</b> — " + effect.desc + "\nRendered with ffmpeg · " + formatBytes(stat.size), parse_mode: "HTML", supports_streaming: true });
      const user = userRecord(ctx.from);
      user.jobs = (Number(user.jobs) || 0) + 1;
      user.lastEffect = key;
      user.lastAt = new Date().toISOString();
      delete store.jobs[jobId];
      store.save();
      if (statusId) await ctx.telegram.deleteMessage(chatId, statusId).catch(() => {});
    } catch (error) {
      const message = String((error && error.message) || error || "Unknown error").slice(0, 300);
      await setStatus("⚠️ <b>" + escapeHtml(effect.label) + " failed</b>\n" + escapeHtml(message) + "\n\nSend the video again to retry or pick another effect.");
    } finally {
      if (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (error) { /* ignore cleanup errors */ } }
    }
  });
}
`,
};

export const businessDTemplates: TemplateDef[] = [advancedFileManager, videoPomePome];
