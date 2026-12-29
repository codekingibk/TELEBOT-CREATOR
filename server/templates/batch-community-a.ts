import type { TemplateDef } from "./types.js";

const memeAudio: TemplateDef = {
  id: "meme-audio",
  name: "Meme Audio Bot",
  description: "Generate meme-style audio captions and voice notes on demand.",
  price: 0,
  category: "Audio",
  tags: ["meme", "tts", "voice", "captions"],
  origin: "telebot",
  howItWorks: "Turns your text into a real spoken voice note using Google Translate's public TTS voice, styled with meme presets: narrator (ALL CAPS delivery), dramatic (extra pauses and exclamation), robot (spaced-out letters) and whisper. /memeaudio <text> sends the voice note; reply /memeaudio to any text message to voice it. /memecaption top | bottom builds a classic top/bottom text meme card you can copy.",
  commands: [
    { command: "memeaudio", description: "Turn text into a meme-style voice note (/memeaudio [preset] <text>)" },
    { command: "memecaption", description: "Create a top/bottom meme caption card (/memecaption top | bottom)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml } from "./kit.js";

const PRESETS = {
  narrator: (text) => text.toUpperCase().replace(/\s+/g, " ").trim(),
  dramatic: (text) => text.trim().replace(/([.!?])/g, "$1...") + (text.trim().endsWith("!") ? "" : "!"),
  robot: (text) => text.trim().toUpperCase().split(" ").join(" - "),
  whisper: (text) => text.trim().toLowerCase().replace(/\s+/g, "   "),
};

function splitTts(text, max = 190) {
  const chunks = [];
  let rest = String(text || "").replace(/\s+/g, " ").trim();
  while (rest.length > max) {
    let cut = rest.lastIndexOf(" ", max);
    if (cut < 30) cut = max;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

async function synthesize(text, lang = "en") {
  const url = "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=" + encodeURIComponent(lang) + "&q=" + encodeURIComponent(text) + "&total=1&idx=0&textlen=" + text.length;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Referer: "https://translate.google.com/" }, signal: controller.signal });
    if (!response.ok) throw new Error("TTS service returned HTTP " + response.status);
    const type = response.headers.get("content-type") || "";
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length) throw new Error("TTS service returned empty audio");
    if (/text\/html/i.test(type)) throw new Error("TTS service rejected the text");
    return buffer;
  } finally { clearTimeout(timer); }
}

function card(top, bottom) {
  const width = Math.min(34, Math.max(top.length, bottom.length, 12) + 2);
  const pad = (s) => {
    const cut = s.slice(0, width - 2);
    const left = Math.floor((width - cut.length) / 2);
    const right = width - cut.length - left;
    return "│" + " ".repeat(left) + cut + " ".repeat(right) + "│";
  };
  const border = "┌" + "─".repeat(width) + "┐";
  const bottomBorder = "└" + "─".repeat(width) + "┘";
  return [border, pad(top.toUpperCase()), pad(""), pad(bottom.toUpperCase()), bottomBorder].join("\n");
}

export const commandList = [
  ["memeaudio", "Meme-style voice note: /memeaudio [narrator|dramatic|robot|whisper] <text>"],
  ["memecaption", "Top/bottom meme caption card: /memecaption top | bottom"],
];

export async function registerHandlers(bot) {
  bot.command("memecaption", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    if (!raw) { await ctx.reply("Make a meme caption card:\n/memecaption When you finally fix the bug | It was a missing semicolon"); return; }
    const parts = raw.split("|").map((p) => p.trim());
    if (parts.length < 2) { await ctx.reply("Separate top and bottom text with a vertical bar:\n/memecaption top text | bottom text"); return; }
    const top = parts[0].slice(0, 120);
    const bottom = parts.slice(1).join(" ").slice(0, 120);
    if (!top || !bottom) { await ctx.reply("Both the top and bottom lines need some text."); return; }
    await ctx.reply("<b>Meme caption</b>\n<pre>" + escapeHtml(card(top, bottom)) + "</pre>\nCopy it or send it as a meme.", { parse_mode: "HTML" });
  });

  bot.command("memeaudio", async (ctx) => {
    let raw = String(ctx.payload || "").trim();
    const replied = ctx.message.reply_to_message && (ctx.message.reply_to_message.text || ctx.message.reply_to_message.caption);
    if (!raw && replied) raw = String(replied).trim();
    if (!raw) {
      await ctx.reply("Send text to voice in meme style:\n/memeaudio narrator I have no idea what I am doing\n/memeaudio dramatic We are so back\n/memeaudio robot hello world\n\nPresets: narrator, dramatic, robot, whisper. Or reply to any text message with /memeaudio.");
      return;
    }
    let preset = "narrator";
    const match = raw.match(/^(narrator|dramatic|robot|whisper)\s+([\s\S]+)$/i);
    if (match) { preset = match[1].toLowerCase(); raw = match[2].trim(); }
    const styled = PRESETS[preset](raw.slice(0, 600));
    const chunks = splitTts(styled).slice(0, 3);
    await ctx.sendChatAction("record_voice").catch(() => {});
    let sent = 0;
    for (let i = 0; i < chunks.length; i += 1) {
      try {
        const audio = await synthesize(chunks[i]);
        const caption = "🎙 <b>" + escapeHtml(preset) + "</b> · " + (i + 1) + "/" + chunks.length + "\n<i>" + escapeHtml(raw.slice(0, 180)) + "</i>";
        await ctx.replyWithVoice({ source: audio, filename: "meme-voice.mp3" }, { caption, parse_mode: "HTML" });
        sent += 1;
      } catch (error) {
        if (!sent) { await ctx.reply("Meme audio failed right now (" + String(error.message || error).slice(0, 110) + "). Try again in a moment."); return; }
        break;
      }
    }
  });
}
`,
};

const multipleFileShare: TemplateDef = {
  id: "multiple-file-share",
  name: "Multiple File Share Bot",
  description: "Share and manage multiple files at once with clean downloads.",
  price: 0,
  category: "Utilities",
  tags: ["files", "share", "bundle"],
  origin: "telebot",
  howItWorks: "Start a bundle with /share, then send or forward up to 30 files (documents, photos, videos, GIFs, audio, voice notes). /done locks the bundle and gives you a share code plus a t.me deep link; anyone who sends /get CODE or opens the link receives every file as a clean copy with no forward header. Bundles are stored as Telegram file_ids, so no disk space is used. /mybundles lists your bundles and /delbundle CODE deletes one.",
  commands: [
    { command: "start", description: "Show the bundle guide and open shared bundle links" },
    { command: "share", description: "Start collecting files into a share bundle" },
    { command: "done", description: "Finish the bundle and get its share code + link" },
    { command: "cancel", description: "Cancel the bundle currently being collected" },
    { command: "get", description: "Receive every file in a bundle (/get CODE)" },
    { command: "mybundles", description: "List your bundles and share codes" },
    { command: "delbundle", description: "Delete one of your bundles (/delbundle CODE)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, escapeHtml, loadStore } from "./kit.js";

const store = loadStore("bundles", { bundles: {}, sessions: {} });
store.bundles = store.bundles || {};
store.sessions = store.sessions || {};
const MAX_FILES = 30;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newCode() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let code = "";
    for (let i = 0; i < 6; i += 1) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!store.bundles[code]) return code;
  }
  return String(Date.now()).slice(-6);
}

function extractFile(msg) {
  if (msg.document) return { kind: "document", fileId: msg.document.file_id, caption: (msg.caption || "").slice(0, 900), name: msg.document.file_name || "document" };
  if (msg.photo && msg.photo.length) return { kind: "photo", fileId: msg.photo[msg.photo.length - 1].file_id, caption: (msg.caption || "").slice(0, 900), name: "photo" };
  if (msg.video) return { kind: "video", fileId: msg.video.file_id, caption: (msg.caption || "").slice(0, 900), name: msg.video.file_name || "video" };
  if (msg.animation) return { kind: "animation", fileId: msg.animation.file_id, caption: (msg.caption || "").slice(0, 900), name: msg.animation.file_name || "animation" };
  if (msg.audio) return { kind: "audio", fileId: msg.audio.file_id, caption: (msg.caption || "").slice(0, 900), name: msg.audio.file_name || msg.audio.title || "audio" };
  if (msg.voice) return { kind: "voice", fileId: msg.voice.file_id, caption: "", name: "voice" };
  if (msg.video_note) return { kind: "video_note", fileId: msg.video_note.file_id, caption: "", name: "video note" };
  if (msg.sticker) return { kind: "sticker", fileId: msg.sticker.file_id, caption: "", name: "sticker" };
  return null;
}

async function sendFile(ctx, file, index, total, title) {
  const label = "📎 " + (index + 1) + "/" + total + (title ? " · " + escapeHtml(title) : "") + (file.caption ? "\n" + escapeHtml(file.caption) : "");
  if (file.kind === "photo") return ctx.replyWithPhoto(file.fileId, { caption: label, parse_mode: "HTML" });
  if (file.kind === "video") return ctx.replyWithVideo(file.fileId, { caption: label, parse_mode: "HTML" });
  if (file.kind === "animation") return ctx.replyWithAnimation(file.fileId, { caption: label, parse_mode: "HTML" });
  if (file.kind === "audio") return ctx.replyWithAudio(file.fileId, { caption: label, parse_mode: "HTML" });
  if (file.kind === "voice") return ctx.replyWithVoice(file.fileId);
  if (file.kind === "video_note") return ctx.replyWithVideoNote(file.fileId);
  if (file.kind === "sticker") return ctx.replyWithSticker(file.fileId);
  return ctx.replyWithDocument(file.fileId, { caption: label, parse_mode: "HTML" });
}

async function deliverBundle(ctx, bundle) {
  const user = cleanUser(ctx);
  await ctx.reply("📦 <b>" + escapeHtml(bundle.title) + "</b> — " + bundle.files.length + " file" + (bundle.files.length === 1 ? "" : "s") + "\nSending now as clean copies (no forward tag)...", { parse_mode: "HTML" });
  let sent = 0;
  for (let i = 0; i < bundle.files.length; i += 1) {
    try {
      await sendFile(ctx, bundle.files[i], i, bundle.files.length, bundle.title);
      sent += 1;
    } catch (error) {
      await ctx.reply("⚠️ Could not send file " + (i + 1) + " (" + bundle.files[i].name + "). It may have expired on Telegram's servers.");
    }
  }
  bundle.downloads = (bundle.downloads || 0) + 1;
  bundle.downloadUsers = [...new Set([...(bundle.downloadUsers || []), user.id])];
  store.save();
  await ctx.reply("✅ Delivered " + sent + "/" + bundle.files.length + " files from bundle " + bundle.code + ".");
}

export const commandList = [
  ["start", "Show the bundle guide and open shared bundle links"],
  ["share", "Start collecting files into a share bundle"],
  ["done", "Finish the bundle and get its share code and link"],
  ["cancel", "Cancel the bundle you are collecting"],
  ["get", "Receive all files in a bundle (/get CODE)"],
  ["mybundles", "List your bundles and share codes"],
  ["delbundle", "Delete one of your bundles (/delbundle CODE)"],
];

export async function registerHandlers(bot) {
  bot.command("share", async (ctx) => {
    const user = cleanUser(ctx);
    const title = String(ctx.payload || "").trim().slice(0, 60) || "Untitled bundle";
    const existing = store.sessions[user.id];
    if (existing && store.bundles[existing]) {
      await ctx.reply("You are already collecting \"" + store.bundles[existing].title + "\" (" + store.bundles[existing].files.length + "/" + MAX_FILES + " files). Send /done to finish or /cancel to discard it.");
      return;
    }
    const code = newCode();
    const bundle = { code, ownerId: user.id, ownerName: user.name, title, files: [], createdAt: new Date().toISOString(), downloads: 0 };
    store.bundles[code] = bundle;
    store.sessions[user.id] = code;
    store.save();
    await ctx.reply("📦 <b>Bundle started:</b> " + escapeHtml(title) + "\n\nSend or forward files now (documents, photos, videos, GIFs, audio, voice, stickers). Up to " + MAX_FILES + " files.\n\nWhen finished send /done to get your share code and link.", { parse_mode: "HTML" });
  });

  bot.command("done", async (ctx) => {
    const user = cleanUser(ctx);
    const code = store.sessions[user.id];
    const bundle = code ? store.bundles[code] : null;
    if (!bundle) { await ctx.reply("You are not collecting a bundle. Start one with /share."); return; }
    if (!bundle.files.length) { delete store.sessions[user.id]; delete store.bundles[code]; store.save(); await ctx.reply("That bundle had no files, so it was discarded. Start again with /share."); return; }
    delete store.sessions[user.id];
    bundle.finishedAt = new Date().toISOString();
    store.save();
    const username = (ctx.botInfo && ctx.botInfo.username) || config.botUsername || "";
    const link = username ? "https://t.me/" + username + "?start=bundle_" + bundle.code : "";
    const lines = ["✅ <b>Bundle ready!</b>", "", "<b>" + escapeHtml(bundle.title) + "</b>", bundle.files.length + " file" + (bundle.files.length === 1 ? "" : "s"), "", "Share code: <code>" + bundle.code + "</code>"];
    if (link) lines.push("Share link: " + escapeHtml(link));
    lines.push("", "Anyone can send /get " + bundle.code + " to receive every file cleanly.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("cancel", async (ctx) => {
    const user = cleanUser(ctx);
    const code = store.sessions[user.id];
    if (!code || !store.bundles[code]) { await ctx.reply("You have no bundle in progress."); return; }
    delete store.bundles[code];
    delete store.sessions[user.id];
    store.save();
    await ctx.reply("Bundle discarded. Start a new one with /share.");
  });

  bot.command("get", async (ctx) => {
    const code = String(ctx.payload || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!code) { await ctx.reply("Send a bundle code: /get ABC123"); return; }
    const bundle = store.bundles[code];
    if (!bundle) { await ctx.reply("No bundle found with code " + code + ". Check the code and try again."); return; }
    await deliverBundle(ctx, bundle);
  });

  bot.command("mybundles", async (ctx) => {
    const user = cleanUser(ctx);
    const mine = Object.values(store.bundles).filter((b) => b.ownerId === user.id && b.finishedAt).sort((a, b) => String(b.finishedAt).localeCompare(String(a.finishedAt)));
    if (!mine.length) { await ctx.reply("You have no finished bundles yet. Start one with /share."); return; }
    const lines = ["<b>Your bundles</b>", ""];
    mine.slice(0, 15).forEach((b, i) => {
      lines.push((i + 1) + ". <code>" + b.code + "</code> — <b>" + escapeHtml(b.title) + "</b> (" + b.files.length + " files, " + (b.downloads || 0) + " downloads)");
    });
    lines.push("", "Send /get CODE to download one, or /delbundle CODE to delete it.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("delbundle", async (ctx) => {
    const user = cleanUser(ctx);
    const code = String(ctx.payload || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const bundle = store.bundles[code];
    if (!bundle) { await ctx.reply("No bundle found with code " + (code || "(none)") + "."); return; }
    if (bundle.ownerId !== user.id && String(ctx.from.id) !== String(config.ownerId)) { await ctx.reply("Only the bundle's creator can delete it."); return; }
    delete store.bundles[code];
    for (const [uid, activeCode] of Object.entries(store.sessions)) if (activeCode === code) delete store.sessions[uid];
    store.save();
    await ctx.reply("Bundle " + code + " deleted.");
  });

  bot.on("message", async (ctx, next) => {
    const user = cleanUser(ctx);
    const code = store.sessions[user.id];
    if (!code) return next();
    const bundle = store.bundles[code];
    if (!bundle) { delete store.sessions[user.id]; return next(); }
    const msg = ctx.message || {};
    if (msg.text && msg.text.startsWith("/")) return next();
    const file = extractFile(msg);
    if (!file) return next();
    if (bundle.files.length >= MAX_FILES) { await ctx.reply("This bundle is full (" + MAX_FILES + " files). Send /done to finish it."); return; }
    bundle.files.push({ ...file, addedAt: new Date().toISOString() });
    store.save();
    await ctx.reply("➕ Added " + file.kind + " (" + bundle.files.length + "/" + MAX_FILES + "). Send more files or /done when finished.");
  });

  bot.start(async (ctx) => {
    const payload = String(ctx.payload || "");
    const match = payload.match(/^bundle_([A-Z0-9]{4,10})$/i);
    if (match) {
      const bundle = store.bundles[match[1].toUpperCase()];
      if (bundle) { await deliverBundle(ctx, bundle); return; }
      await ctx.reply("That bundle link is invalid or the bundle was deleted. Send /start to see what I can do.");
      return;
    }
    const lines = ["<b>" + escapeHtml(config.botName) + "</b>", "", "Collect several files into one share bundle and deliver them as clean copies (no forward tags).", "", "<b>How to use</b>", "1. /share — start a bundle and send or forward files", "2. /done — get a share code and deep link", "3. /get CODE — anyone receives every file", "", "<b>Commands</b>", "/share · /done · /cancel · /get · /mybundles · /delbundle"];
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });
}
`,
};

const deviceVerification: TemplateDef = {
  id: "device-verification",
  name: "Device verification Bot",
  description: "Verifies user devices and blocks unauthorized access.",
  price: 50,
  category: "Security",
  tags: ["verification", "access", "owner-control"],
  origin: "telebot",
  featured: true,
  howItWorks: "The bot runs a verification gate: while locked (default), anyone who is not verified can only use /start, /verify and /help. The owner creates single-use 8-character codes with /code [label] (valid 30 minutes) and sends one to each person they trust. The person redeems it with /verify CODE [device name]; the bot binds that Telegram account to a device label plus the Telegram client language into the allow-list. /devices shows every binding, /revoke USER_ID removes one, /pending lists blocked attempts and /lock off disables the gate. Telegram does not expose hardware serial numbers to bots, so a 'device' is a named binding on the user's Telegram account.",
  commands: [
    { command: "code", description: "Owner: create a one-time verification code (/code [device label])" },
    { command: "verify", description: "Redeem a code and bind this device (/verify CODE [device name])" },
    { command: "devices", description: "Show verified devices (owner sees all)" },
    { command: "revoke", description: "Owner: remove a user's verification (/revoke USER_ID)" },
    { command: "pending", description: "Owner: list blocked unverified attempts" },
    { command: "lock", description: "Owner: turn the verification gate on or off (/lock on|off)" },
  ],
  configExtras: { verificationCodeTtlMinutes: 30 },
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore, ownerOnly } from "./kit.js";

const store = loadStore("verify", { locked: true, codes: {}, verified: {}, pending: {}, attempts: {} });
store.codes = store.codes || {};
store.verified = store.verified || {};
store.pending = store.pending || {};
store.attempts = store.attempts || {};
if (typeof store.locked !== "boolean") store.locked = true;

function owner(ctx) { return ownerOnly(ctx, config); }
function ttlMs() { return Math.max(1, Number(config.verificationCodeTtlMinutes) || 30) * 60000; }
function newCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 30; attempt += 1) {
    let code = "";
    for (let i = 0; i < 8; i += 1) code += chars[Math.floor(Math.random() * chars.length)];
    if (!store.codes[code]) return code;
  }
  return String(Date.now()).slice(-8);
}

function pruneCodes() {
  const now = Date.now();
  let changed = false;
  for (const [code, info] of Object.entries(store.codes)) {
    if (info.usedAt || info.expiresAt < now) { delete store.codes[code]; changed = true; }
  }
  if (changed) store.save();
}

function isVerified(userId) {
  return Boolean(store.verified[String(userId)]);
}

function verifyText(record) {
  return "<b>" + escapeHtml(record.name) + "</b>\nDevices (" + record.devices.length + "):\n" + record.devices.map((d, i) => (i + 1) + ". " + escapeHtml(d.label) + " — bound " + escapeHtml(String(d.boundAt).slice(0, 10)) + (d.language ? " · " + escapeHtml(d.language) : "")).join("\n");
}

export const commandList = [
  ["code", "Owner: create a one-time verification code (/code [label])"],
  ["verify", "Redeem a code: /verify CODE [device name]"],
  ["devices", "Show verified devices (owner sees all)"],
  ["revoke", "Owner: remove a user's verification (/revoke USER_ID)"],
  ["pending", "Owner: list blocked unverified attempts"],
  ["lock", "Owner: verification gate on/off (/lock on|off)"],
];

export async function registerHandlers(bot) {
  // Gate: block unverified users from everything except /start, /verify, /help.
  bot.use(async (ctx, next) => {
    if (!store.locked) return next();
    if (!ctx.from || ctx.from.is_bot) return next();
    if (owner(ctx)) return next();
    const allowed = new Set(["start", "verify", "help", "id"]);
    if (ctx.callbackQuery) {
      await ctx.answerCbQuery("🔒 Verify your device first with /verify CODE.", { show_alert: true }).catch(() => {});
      return;
    }
    const text = String((ctx.message && ctx.message.text) || "");
    const cmdMatch = text.match(/^\/([a-zA-Z0-9_]+)/);
    if (cmdMatch && allowed.has(cmdMatch[1].toLowerCase())) return next();
    if (!ctx.chat || ctx.chat.type !== "private") return next();
    if (isVerified(ctx.from.id)) return next();
    const uid = String(ctx.from.id);
    store.pending[uid] = {
      id: uid,
      name: displayName(ctx.from),
      username: ctx.from.username || "",
      attempts: (store.pending[uid] && store.pending[uid].attempts || 0) + 1,
      lastAttemptAt: new Date().toISOString(),
      preview: (text || (ctx.message && ctx.message.caption) || "[non-text message]").slice(0, 80),
    };
    store.save();
    const lastNotice = store.attempts[uid] || 0;
    if (Date.now() - lastNotice > 15000) {
      store.attempts[uid] = Date.now();
      store.save();
      await ctx.reply("🔒 <b>This bot is locked to verified devices.</b>\n\nAsk the owner for a one-time code, then send:\n<code>/verify CODE [device name]</code>", { parse_mode: "HTML" });
    }
  });

  bot.command("code", async (ctx) => {
    if (!owner(ctx)) { await ctx.reply("Only the bot owner can create verification codes."); return; }
    pruneCodes();
    const label = String(ctx.payload || "").trim().slice(0, 40) || "device";
    const code = newCode();
    const expiresAt = Date.now() + ttlMs();
    store.codes[code] = { code, label, createdBy: String(ctx.from.id), createdAt: Date.now(), expiresAt, usedAt: null, usedBy: null };
    store.save();
    await ctx.reply("🔑 <b>One-time verification code</b>\n\n<code>" + code + "</code>\n\nLabel: " + escapeHtml(label) + "\nValid for " + Math.round(ttlMs() / 60000) + " minutes, single use.\n\nSend this to the person you want to verify. They must send:\n<code>/verify " + code + " " + escapeHtml(label) + "</code>", { parse_mode: "HTML" });
  });

  bot.command("verify", async (ctx) => {
    pruneCodes();
    const parts = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const code = (parts[0] || "").toUpperCase();
    if (!code) { await ctx.reply("Send the code the owner gave you:\n/verify ABC12345 [device name]\n\nExample: /verify ABC12345 My phone"); return; }
    const info = store.codes[code];
    if (!info) { await ctx.reply("❌ That code is invalid, expired or already used. Ask the owner for a new one."); return; }
    const user = cleanUser(ctx);
    const label = parts.slice(1).join(" ").slice(0, 50) || info.label || "Telegram device";
    info.usedAt = Date.now();
    info.usedBy = user.id;
    delete store.codes[code];
    store.pending[user.id] && delete store.pending[user.id];
    const record = store.verified[user.id] || { id: user.id, username: user.username, name: displayName(ctx.from), devices: [], verifiedAt: new Date().toISOString() };
    record.username = user.username || record.username;
    record.name = displayName(ctx.from);
    record.devices.push({ label, language: ctx.from.language_code || "", chatId: String(ctx.chat.id), boundAt: new Date().toISOString() });
    store.verified[user.id] = record;
    store.save();
    await ctx.reply("✅ <b>Device verified!</b>\n\nAccount: " + escapeHtml(record.name) + "\nDevice: " + escapeHtml(label) + "\n\nYou can now use every command. Send /devices to see your bound devices.", { parse_mode: "HTML" });
    if (String(config.ownerId) !== user.id) {
      bot.telegram.sendMessage(config.ownerId, "✅ <b>New verified device</b>\n" + escapeHtml(record.name) + " (<code>" + user.id + "</code>" + (user.username ? " @" + escapeHtml(user.username) : "") + ")\nDevice: " + escapeHtml(label), { parse_mode: "HTML" }).catch(() => {});
    }
  });

  bot.command("devices", async (ctx) => {
    if (owner(ctx)) {
      const records = Object.values(store.verified);
      if (!records.length) { await ctx.reply("No verified devices yet. Create a code with /code."); return; }
      const chunks = records.slice(0, 20).map((r, i) => (i + 1) + ". " + verifyText(r) + "\nID: <code>" + escapeHtml(r.id) + "</code>");
      await ctx.reply("<b>Verified users and devices</b>\n\n" + chunks.join("\n\n"), { parse_mode: "HTML" });
      return;
    }
    const record = store.verified[String(ctx.from.id)];
    if (!record) { await ctx.reply("This account has no verified device. Send /verify CODE [device name]."); return; }
    await ctx.reply(verifyText(record), { parse_mode: "HTML" });
  });

  bot.command("revoke", async (ctx) => {
    if (!owner(ctx)) { await ctx.reply("Only the bot owner can revoke access."); return; }
    const target = String(ctx.payload || "").trim().replace(/^@/, "");
    if (!target) { await ctx.reply("Usage: /revoke USER_ID (find IDs in /devices)"); return; }
    const record = store.verified[target];
    if (!record) { await ctx.reply("No verified record for " + escapeHtml(target) + ".", { parse_mode: "HTML" }); return; }
    delete store.verified[target];
    store.save();
    await ctx.reply("Revoked access for " + escapeHtml(record.name) + " (<code>" + escapeHtml(target) + "</code>).", { parse_mode: "HTML" });
    bot.telegram.sendMessage(target, "🔒 Your device verification was revoked by the owner. Contact them for a new code.").catch(() => {});
  });

  bot.command("pending", async (ctx) => {
    if (!owner(ctx)) { await ctx.reply("Only the bot owner can view pending attempts."); return; }
    const list = Object.values(store.pending).sort((a, b) => String(b.lastAttemptAt).localeCompare(String(a.lastAttemptAt)));
    if (!list.length) { await ctx.reply("No blocked attempts recorded."); return; }
    const lines = ["<b>Blocked unverified attempts</b>", ""];
    list.slice(0, 20).forEach((p, i) => lines.push((i + 1) + ". " + escapeHtml(p.name) + (p.username ? " (@" + escapeHtml(p.username) + ")" : "") + " — ID <code>" + escapeHtml(p.id) + "</code> · " + p.attempts + "× · " + escapeHtml(String(p.lastAttemptAt).slice(0, 16).replace("T", " "))));
    lines.push("", "Create a code with /code and send it to people you trust.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("lock", async (ctx) => {
    if (!owner(ctx)) { await ctx.reply("Only the bot owner can change the verification gate."); return; }
    const sub = String(ctx.payload || "").trim().toLowerCase();
    if (sub === "on" || sub === "off") store.locked = sub === "on";
    store.save();
    await ctx.reply("Verification gate is " + (store.locked ? "ON — only verified accounts can use the bot." : "OFF — everyone can use the bot.") + "\nChange with /lock on or /lock off.");
  });

  bot.start(async (ctx) => {
    if (owner(ctx)) {
      await ctx.reply("<b>Device verification Bot — owner panel</b>\n\nGate: " + (store.locked ? "🔒 ON" : "🔓 OFF") + "\nVerified users: " + Object.keys(store.verified).length + "\n\n<b>Commands</b>\n/code [label] — make a one-time verification code\n/devices — all verified users and devices\n/revoke USER_ID — remove access\n/pending — see blocked attempts\n/lock on|off — toggle the gate", { parse_mode: "HTML" });
      return;
    }
    if (!store.locked || isVerified(ctx.from.id)) {
      await ctx.reply("✅ Welcome to <b>" + escapeHtml(config.botName) + "</b>! Your account is verified. Send /devices to see your bound devices or /help for commands.", { parse_mode: "HTML" });
      return;
    }
    await ctx.reply("🔒 <b>" + escapeHtml(config.botName) + " is locked to verified devices.</b>\n\nAsk the owner for a one-time code, then send:\n<code>/verify CODE [device name]</code>", { parse_mode: "HTML" });
  });
}
`,
};

export const communityATemplates: TemplateDef[] = [memeAudio, multipleFileShare, deviceVerification];
