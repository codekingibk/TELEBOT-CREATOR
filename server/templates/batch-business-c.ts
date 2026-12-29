import type { TemplateDef } from "./types.js";
import { TAC_DB, TAC_DB_SOURCE } from "./tac-db.js";

/* -------------------------------------------------------------------------- */
/*  Shared GrabMail API helpers (free, keyless public temp-mail API)           */
/* -------------------------------------------------------------------------- */

const GRABMAIL_HELPERS = String.raw`const GRABMAIL_API = "https://grabmail.io/api/v1";
const grabLastHit = new Map();

function grabApi(path) { return GRABMAIL_API + path; }

async function grabPolite(address) {
  const key = String(address || "").toLowerCase();
  const prev = grabLastHit.get(key) || 0;
  const wait = 1100 - (Date.now() - prev);
  if (wait > 0) await sleep(wait);
  grabLastHit.set(key, Date.now());
}

async function grabDomains(store) {
  const cache = store.grabDomainsCache;
  if (cache && Array.isArray(cache.list) && cache.list.length && Date.now() - Number(cache.at || 0) < 10 * 60 * 1000) return cache;
  const data = await getJson(grabApi("/domains"), {}, 15000);
  const list = Array.isArray(data && data.public) ? data.public.map(String).filter(Boolean) : [];
  if (!list.length) throw new Error("GrabMail returned no public domains.");
  store.grabDomainsCache = { at: Date.now(), list: list, retentionDays: Number(data.retention_days) || 30 };
  store.save();
  return store.grabDomainsCache;
}

async function grabMailbox(address, limit) {
  await grabPolite(address);
  const data = await getJson(grabApi("/mailbox?address=" + encodeURIComponent(address) + "&limit=" + (limit || 10)), {}, 15000);
  return { address: (data && data.address) || address, count: Number(data && data.count) || 0, messages: Array.isArray(data && data.messages) ? data.messages : [] };
}

async function grabFullMessage(address, id) {
  await grabPolite(address);
  return (await getJson(grabApi("/message/" + encodeURIComponent(id) + "?mailbox=" + encodeURIComponent(address)), {}, 15000)) || {};
}

async function grabDeleteMessage(address, id) {
  await grabPolite(address);
  const response = await fetchWithTimeout(grabApi("/message/" + encodeURIComponent(id) + "?mailbox=" + encodeURIComponent(address)), { method: "DELETE" }, 12000);
  return response.ok;
}

function stripHtml(html) {
  return String(html == null ? "" : html)
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, "\"")
    .replace(/\s+/g, " ")
    .trim();
}

function extractOtp(text) {
  const value = String(text == null ? "" : text);
  if (!value) return "";
  const specific = [
    /\b(?:otp|one[-\s]?time(?: password| passcode| code)?|verification code|verify code|security code|confirmation code|login code|passcode|code|pin)\b[^0-9]{0,24}(\d{4,8})\b/i,
    /\b(\d{4,8})\b[^0-9]{0,24}\b(?:is your|as your|as the|is the)\b[^0-9]{0,16}\b(?:otp|one[-\s]?time|verification code|security code|login code|passcode|code|pin)\b/i,
  ];
  for (const pattern of specific) {
    const match = pattern.exec(value);
    if (match) return match[1];
  }
  const six = /\b(\d{6})\b/.exec(value);
  return six ? six[1] : "";
}

function randomLocal() {
  return "tb" + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
}

function mailItem(raw, prev) {
  const subject = String((raw && raw.subject) || "(no subject)");
  const preview = String((raw && raw.preview) || "");
  return {
    id: String((raw && raw.id) || ""),
    from: String((raw && raw.from) || ""),
    fromName: String((raw && raw.from_name) || ""),
    subject: subject,
    preview: preview,
    date: String((raw && raw.date) || ""),
    attachments: Number((raw && raw.attachments) || 0),
    hasHtml: Boolean(raw && raw.has_html),
    otp: extractOtp(subject + " " + preview),
    read: Boolean(prev && prev.read),
  };
}

function applyMailbox(inbox, box) {
  const existing = new Map((inbox.messages || []).map((m) => [m.id, m]));
  const knownIds = new Set(inbox.lastIds || []);
  const initialized = inbox.initialized !== false;
  const newMessages = initialized ? box.messages.filter((m) => !knownIds.has(String(m.id))) : [];
  box.messages.forEach((raw) => {
    const prev = existing.get(String(raw.id));
    existing.set(String(raw.id), mailItem(raw, prev));
  });
  inbox.messages = Array.from(existing.values()).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 25);
  inbox.lastIds = box.messages.map((m) => String(m.id));
  inbox.count = box.count;
  inbox.lastCheckAt = new Date().toISOString();
  inbox.initialized = true;
  return { newMessages: newMessages };
}

function mailFromLine(item) {
  const name = item.fromName ? item.fromName + " <" + item.from + ">" : item.from;
  return escapeHtml(name || "Unknown sender");
}

function formatMailLine(item, index) {
  const head = (index != null ? index + ". " : "") + "<b>" + escapeHtml(item.subject || "(no subject)") + "</b>";
  const lines = [head, "   From: " + mailFromLine(item), "   " + escapeHtml(String(item.preview || "").slice(0, 160))];
  if (item.otp) lines.push("   🔑 OTP: <code>" + escapeHtml(item.otp) + "</code>");
  lines.push("   /read " + item.id);
  return lines.join("\n");
}
`;

/* -------------------------------------------------------------------------- */
/*  Temp Gmail Bot (TBC) — 100 Stars                                           */
/* -------------------------------------------------------------------------- */

const tempGmailBot: TemplateDef = {
  id: "temp-gmail-bot",
  name: "Temp Gmail Bot (TBC)",
  description: "Generate temporary Gmail addresses for signups.",
  price: 100,
  category: "Utility",
  tags: ["temp-mail", "otp", "inbox", "grabmail"],
  origin: "telebot",
  featured: true,
  howItWorks:
    "Creates real, working disposable inboxes through GrabMail's free keyless API (grabmail.io). /new generates an address on the public domains (grabmail.io, mixozia.com, linqmail.com) or /new yourname@linqmail.com; /inbox refreshes and lists mail; /check highlights what is new; /otp pulls the newest verification code from previews or the full message body; /read MESSAGE_ID shows a full email; /wipe deletes messages; /inboxes, /use and /del manage up to 5 tracked addresses; /domains lists the public domains. A background poller checks tracked inboxes every 10 seconds and DMs you when new mail arrives, extracting the OTP automatically. Honest limits: these are disposable domains, NOT Gmail — they sit on public blocklists (many signups reject them), anyone who knows an address can read it, mail auto-deletes after 30 days, and GrabMail rate-limits the free tier, so the bot spaces requests at least 1.1 s apart per address and polls at most 6 inboxes per tick.",
  commands: [
    { command: "new", description: "Create a temporary inbox (/new or /new yourname@linqmail.com)" },
    { command: "inbox", description: "Refresh and show your active inbox" },
    { command: "check", description: "Check your inbox for new mail and OTP codes" },
    { command: "otp", description: "Read the newest OTP code from your inbox" },
    { command: "read", description: "Read a full message (/read MESSAGE_ID)" },
    { command: "inboxes", description: "List and switch between your tracked inboxes" },
    { command: "use", description: "Switch active inbox (/use ADDRESS or /use 2)" },
    { command: "del", description: "Stop tracking an inbox (/del ADDRESS or /del 2)" },
    { command: "wipe", description: "Delete messages from your active inbox" },
    { command: "domains", description: "List available public temp-mail domains" },
  ],
  configExtras: { maxInboxes: 5, pollIntervalSec: 10, maxPollPerTick: 6 },
  readmeExtra:
    "## Temp-mail service\n\nThis template uses the free public API at https://grabmail.io/api/v1 (no key or signup). Public domains are disposable domains on public blocklists — they are not Gmail addresses, anyone who knows the address can read its mail, and messages are deleted after 30 days. Premium private domains are a paid GrabMail feature and are not used here.",
  commandsCode: String.raw`import config from "./config.js";
import { displayName, escapeHtml, fetchWithTimeout, getJson, loadStore, sleep } from "./kit.js";
${GRABMAIL_HELPERS}
const store = loadStore("tempgmail", { users: {}, cursor: 0, grabDomainsCache: null });
store.users = store.users || {};
store.cursor = Number(store.cursor) || 0;

function maxInboxes() { return Math.max(1, Math.min(20, Number(config.maxInboxes) || 5)); }

function ensureUser(from) {
  const id = String(from.id);
  let user = store.users[id];
  if (!user) {
    user = { id, name: displayName(from), username: from.username || "", active: "", inboxes: [], createdAt: new Date().toISOString() };
    store.users[id] = user;
  } else {
    user.name = displayName(from);
    user.username = from.username || user.username || "";
  }
  user.inboxes = Array.isArray(user.inboxes) ? user.inboxes : [];
  return user;
}

function resolveInbox(user, arg) {
  const inboxes = user.inboxes || [];
  if (!inboxes.length) return null;
  const raw = String(arg || "").trim().toLowerCase();
  if (!raw) return inboxes.find((i) => i.address === user.active) || inboxes[inboxes.length - 1];
  const digits = raw.replace(/^#/, "");
  if (/^\d+$/.test(digits)) {
    const index = Number(digits) - 1;
    if (index >= 0 && index < inboxes.length) return inboxes[index];
    return null;
  }
  return inboxes.find((i) => i.address === raw) || inboxes.find((i) => i.address.split("@")[0] === raw) || null;
}

async function findOtp(inbox) {
  const box = await grabMailbox(inbox.address, 8);
  applyMailbox(inbox, box);
  store.save();
  const ordered = (inbox.messages || []).filter((m) => box.messages.some((raw) => String(raw.id) === m.id));
  const cached = ordered.find((m) => m.otp);
  if (cached) return { item: cached, body: cached.preview || "" };
  let checked = 0;
  for (const raw of box.messages) {
    if (checked >= 3) break;
    checked += 1;
    let full = null;
    try { full = await grabFullMessage(inbox.address, String(raw.id)); } catch (error) { continue; }
    const body = String(full.text || stripHtml(full.html || ""));
    const text = [full.subject || raw.subject || "", body].join("\n");
    const otp = extractOtp(text);
    const item = (inbox.messages || []).find((m) => m.id === String(raw.id));
    if (otp && item) item.otp = otp;
    if (otp) return { item: item || mailItem(raw, null), body: body };
  }
  return { item: null, body: "" };
}

export const commandList = [
  ["new", "Create a temporary inbox (/new or /new yourname@linqmail.com)"],
  ["inbox", "Refresh and show your active inbox"],
  ["check", "Check your inbox for new mail and OTP codes"],
  ["otp", "Read the newest OTP code from your inbox"],
  ["read", "Read a full message (/read MESSAGE_ID)"],
  ["inboxes", "List and switch between your tracked inboxes"],
  ["use", "Switch active inbox (/use ADDRESS or /use 2)"],
  ["del", "Stop tracking an inbox (/del ADDRESS or /del 2)"],
  ["wipe", "Delete messages from your active inbox"],
  ["domains", "List available public temp-mail domains"],
];

export async function registerHandlers(bot) {
  bot.command("new", async (ctx) => {
    const user = ensureUser(ctx.from);
    let info;
    try { info = await grabDomains(store); } catch (error) { await ctx.reply("Could not load the temp-mail domains right now: " + escapeHtml(String(error.message || error).slice(0, 140)) + "\nPlease try /new again in a moment."); return; }
    const domains = info.list;
    const raw = String(ctx.payload || "").trim().toLowerCase();
    let local = "";
    let domain = domains[0];
    if (raw) {
      if (raw.includes("@")) {
        const pieces = raw.split("@");
        local = pieces[0];
        const wanted = pieces[1];
        if (wanted) {
          if (!domains.includes(wanted)) { await ctx.reply("That domain is not available. Choose one of: " + domains.join(", ")); return; }
          domain = wanted;
        }
      } else {
        local = raw;
      }
      if (!/^[a-z0-9][a-z0-9._-]{2,30}$/.test(local)) { await ctx.reply("Username must be 3–31 characters using letters, numbers, dots, dashes or underscores, starting with a letter or number.\nExample: /new myname@linqmail.com"); return; }
    } else {
      local = randomLocal();
    }
    const address = local + "@" + domain;
    if (user.inboxes.some((i) => i.address === address)) { user.active = address; store.save(); await ctx.reply("You already track <code>" + escapeHtml(address) + "</code>. Switched it to active.\n\nSend /inbox to check mail.", { parse_mode: "HTML" }); return; }
    if (user.inboxes.length >= maxInboxes()) { await ctx.reply("You already track " + user.inboxes.length + " inboxes (limit " + maxInboxes() + "). Remove one with /del ADDRESS, then create a new one."); return; }
    let initialized = false;
    let lastIds = [];
    let count = 0;
    try {
      const box = await grabMailbox(address, 5);
      initialized = true;
      lastIds = box.messages.map((m) => String(m.id));
      count = box.count;
    } catch (error) {
      initialized = false;
    }
    const inbox = { address, domain, createdAt: new Date().toISOString(), lastCheckAt: new Date().toISOString(), initialized, lastIds, messages: [], count };
    user.inboxes.push(inbox);
    user.active = address;
    store.save();
    await ctx.reply("📬 <b>Your temporary address</b>\n<code>" + escapeHtml(address) + "</code>\n\nMessages on server: " + count + "\n\nUse it for signups, then:\n/inbox — refresh and read mail\n/otp — pull the newest verification code\n/check — new mail since last check\n\n<i>Disposable domain via GrabMail — not a Gmail address. Anyone who knows it can read its mail; mail is deleted after " + (info.retentionDays || 30) + " days.</i>", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("inbox", async (ctx) => {
    const user = ensureUser(ctx.from);
    const inbox = resolveInbox(user, ctx.payload);
    if (!inbox) { await ctx.reply("You have no inbox yet. Create one with /new."); return; }
    user.active = inbox.address;
    try {
      const box = await grabMailbox(inbox.address, 10);
      const result = applyMailbox(inbox, box);
      store.save();
      const lines = ["📬 <b>" + escapeHtml(inbox.address) + "</b>", "Messages on server: " + (inbox.count || 0) + (result.newMessages.length ? " · <b>" + result.newMessages.length + " new</b>" : ""), ""];
      if (!(inbox.messages || []).length) lines.push("No messages yet. GrabMail creates the mailbox when the first mail arrives — use the address for a signup, then run /inbox or /check again.");
      else (inbox.messages || []).slice(0, 6).forEach((item, i) => { lines.push(formatMailLine(item, i + 1)); });
      lines.push("", "/otp — newest code · /read ID — full message · /wipe — delete messages");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not check the inbox right now: " + escapeHtml(String(error.message || error).slice(0, 140)));
    }
  });

  bot.command("check", async (ctx) => {
    const user = ensureUser(ctx.from);
    const inbox = resolveInbox(user, ctx.payload);
    if (!inbox) { await ctx.reply("You have no inbox yet. Create one with /new."); return; }
    user.active = inbox.address;
    try {
      const box = await grabMailbox(inbox.address, 10);
      const result = applyMailbox(inbox, box);
      store.save();
      const fresh = result.newMessages.map((raw) => (inbox.messages || []).find((m) => m.id === String(raw.id)) || mailItem(raw, null));
      if (!fresh.length) {
        await ctx.reply("📭 <b>" + escapeHtml(inbox.address) + "</b>\nNo new mail since the last check. Total on server: " + (inbox.count || 0) + "\n\nSend /otp to scan the newest messages for a code, or wait for the background poller to DM you.");
        return;
      }
      const lines = ["📨 <b>" + escapeHtml(inbox.address) + "</b> — " + fresh.length + " new message" + (fresh.length === 1 ? "" : "s"), ""];
      fresh.slice(0, 6).forEach((item, i) => lines.push(formatMailLine(item, i + 1)));
      lines.push("", "/otp — pull the newest code · /read ID — full message");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not check the inbox right now: " + escapeHtml(String(error.message || error).slice(0, 140)));
    }
  });

  bot.command("otp", async (ctx) => {
    const user = ensureUser(ctx.from);
    const inbox = resolveInbox(user, ctx.payload);
    if (!inbox) { await ctx.reply("You have no inbox yet. Create one with /new."); return; }
    user.active = inbox.address;
    try {
      const found = await findOtp(inbox);
      store.save();
      if (!found.item) {
        await ctx.reply("🔎 No OTP code found in <code>" + escapeHtml(inbox.address) + "</code> yet.\nTotal messages on server: " + (inbox.count || 0) + "\nIf a message just arrived, wait a few seconds and send /otp again, or /inbox to read it manually.", { parse_mode: "HTML" });
        return;
      }
      const item = found.item;
      const lines = ["🔑 <b>OTP found</b>", "", "<b>Code: <code>" + escapeHtml(item.otp) + "</code></b>", "From: " + mailFromLine(item), "Subject: " + escapeHtml(item.subject), "Date: " + escapeHtml(String(item.date).replace("T", " ").slice(0, 19) + " UTC")];
      if (item.preview) lines.push("", escapeHtml(item.preview.slice(0, 240)));
      lines.push("", "/read " + item.id + " — read the full message");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not read the inbox right now: " + escapeHtml(String(error.message || error).slice(0, 140)));
    }
  });

  bot.command("read", async (ctx) => {
    const user = ensureUser(ctx.from);
    const id = String(ctx.payload || "").trim().split(/\s+/)[0].toUpperCase();
    if (!id) { await ctx.reply("Usage: /read MESSAGE_ID\nFind message IDs with /inbox or /check."); return; }
    let inbox = null;
    let meta = null;
    for (const candidate of user.inboxes || []) {
      const hit = (candidate.messages || []).find((m) => String(m.id).toUpperCase() === id);
      if (hit) { inbox = candidate; meta = hit; break; }
    }
    if (!inbox) { await ctx.reply("Message " + escapeHtml(id) + " is not in your tracked inboxes. Send /inbox to refresh, then /read ID again."); return; }
    try {
      const full = await grabFullMessage(inbox.address, meta.id);
      const body = String(full.text || stripHtml(full.html || "") || meta.preview || "(empty message)");
      const otp = extractOtp([full.subject || meta.subject || "", body].join("\n"));
      if (otp) meta.otp = otp;
      store.save();
      const lines = ["📧 <b>" + escapeHtml(full.subject || meta.subject || "(no subject)") + "</b>", "From: " + escapeHtml(full.from || meta.from || "Unknown"), "To: <code>" + escapeHtml(inbox.address) + "</code>", "Date: " + escapeHtml(String(full.date || meta.date || "").replace("T", " ").slice(0, 19))];
      if (otp) lines.push("", "🔑 <b>OTP: <code>" + escapeHtml(otp) + "</code></b>");
      lines.push("", escapeHtml(body.slice(0, 3600)));
      const attachments = Array.isArray(full.attachments) ? full.attachments : [];
      if (attachments.length) lines.push("", "📎 Attachments: " + escapeHtml(attachments.map((a) => a && a.filename ? a.filename : "file").join(", ").slice(0, 200)));
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not open that message: " + escapeHtml(String(error.message || error).slice(0, 140)) + "\n\nSubject: " + escapeHtml(meta.subject) + "\n" + escapeHtml(String(meta.preview || "").slice(0, 300)));
    }
  });

  bot.command("inboxes", async (ctx) => {
    const user = ensureUser(ctx.from);
    if (!user.inboxes.length) { await ctx.reply("You have no tracked inboxes yet. Create one with /new."); return; }
    const lines = ["📮 <b>Your inboxes</b> (" + user.inboxes.length + "/" + maxInboxes() + ")", ""];
    user.inboxes.forEach((inbox, index) => {
      lines.push((index + 1) + ". <code>" + escapeHtml(inbox.address) + "</code>" + (inbox.address === user.active ? " ← active" : "") + "\n   Messages on server: " + (inbox.count || 0) + " · last checked " + escapeHtml(String(inbox.lastCheckAt || "").replace("T", " ").slice(0, 19)) + "\n   /use " + (index + 1) + " · /del " + (index + 1));
    });
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("use", async (ctx) => {
    const user = ensureUser(ctx.from);
    if (!user.inboxes.length) { await ctx.reply("You have no tracked inboxes yet. Create one with /new."); return; }
    const inbox = resolveInbox(user, ctx.payload);
    if (!inbox) { await ctx.reply("Inbox not found. Send /inboxes to see your addresses and numbers."); return; }
    user.active = inbox.address;
    store.save();
    await ctx.reply("✅ Active inbox: <code>" + escapeHtml(inbox.address) + "</code>\n\n/inbox — check mail · /otp — newest code", { parse_mode: "HTML" });
  });

  bot.command("del", async (ctx) => {
    const user = ensureUser(ctx.from);
    if (!user.inboxes.length) { await ctx.reply("You have no tracked inboxes to remove."); return; }
    const inbox = resolveInbox(user, ctx.payload);
    if (!inbox) { await ctx.reply("Inbox not found. Send /inboxes to see your addresses and numbers."); return; }
    user.inboxes = user.inboxes.filter((i) => i.address !== inbox.address);
    if (user.active === inbox.address) user.active = user.inboxes.length ? user.inboxes[user.inboxes.length - 1].address : "";
    store.save();
    await ctx.reply("🗑 Stopped tracking <code>" + escapeHtml(inbox.address) + "</code>.\nMessages already on GrabMail expire automatically within 30 days." + (user.active ? "\nActive inbox is now <code>" + escapeHtml(user.active) + "</code>." : ""), { parse_mode: "HTML" });
  });

  bot.command("wipe", async (ctx) => {
    const user = ensureUser(ctx.from);
    const inbox = resolveInbox(user, ctx.payload);
    if (!inbox) { await ctx.reply("You have no inbox yet. Create one with /new."); return; }
    let box;
    try { box = await grabMailbox(inbox.address, 10); } catch (error) { await ctx.reply("Could not reach GrabMail right now: " + escapeHtml(String(error.message || error).slice(0, 140))); return; }
    applyMailbox(inbox, box);
    const targets = box.messages.slice(0, 10);
    if (!targets.length) { store.save(); await ctx.reply("🧹 <code>" + escapeHtml(inbox.address) + "</code> already has no messages.", { parse_mode: "HTML" }); return; }
    let deleted = 0;
    for (const raw of targets) {
      try {
        const ok = await grabDeleteMessage(inbox.address, String(raw.id));
        if (ok) { deleted += 1; inbox.messages = (inbox.messages || []).filter((m) => m.id !== String(raw.id)); inbox.lastIds = (inbox.lastIds || []).filter((id) => id !== String(raw.id)); }
      } catch (error) {
        // Continue with the remaining messages.
      }
    }
    store.save();
    await ctx.reply("🧹 Deleted " + deleted + " of " + targets.length + " message(s) from <code>" + escapeHtml(inbox.address) + "</code>." + (deleted < targets.length ? "\nSome messages could not be deleted right now — wait a minute and try /wipe again." : ""), { parse_mode: "HTML" });
  });

  bot.command("domains", async (ctx) => {
    try {
      const info = await grabDomains(store);
      const lines = ["🌐 <b>Available public temp-mail domains</b>", ""];
      info.list.forEach((d) => lines.push("• <code>" + escapeHtml(d) + "</code>"));
      lines.push("", "Create an address with /new or /new yourname@" + info.list[0], "Retention: " + (info.retentionDays || 30) + " days", "", "<i>These are disposable domains, not Gmail. They appear on public blocklists, and anyone who knows an address can read its inbox.</i>");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
    } catch (error) {
      await ctx.reply("Could not load the domain list right now: " + escapeHtml(String(error.message || error).slice(0, 140)));
    }
  });
}

let pollTimer = null;
let pollStopped = false;

async function pollOne(bot, userId, inbox) {
  try {
    const box = await grabMailbox(inbox.address, 5);
    const result = applyMailbox(inbox, box);
    if (!result.newMessages.length) { store.save(); return; }
    for (const raw of result.newMessages.slice(0, 3)) {
      const id = String(raw.id);
      let item = (inbox.messages || []).find((m) => m.id === id) || mailItem(raw, null);
      if (!item.otp) {
        try {
          const full = await grabFullMessage(inbox.address, id);
          const otp = extractOtp([full.subject || item.subject || "", full.text || "", stripHtml(full.html || "")].join("\n"));
          if (otp) {
            item.otp = otp;
            inbox.messages = (inbox.messages || []).map((m) => (m.id === id ? Object.assign({}, m, { otp: otp }) : m));
          }
        } catch (error) {
          // Preview did not contain a code and the full body could not be fetched; still notify.
        }
      }
      store.save();
      const lines = ["📨 <b>New mail</b> for <code>" + escapeHtml(inbox.address) + "</code>", "From: " + mailFromLine(item), "Subject: " + escapeHtml(item.subject || "(no subject)")];
      if (item.otp) lines.push("", "🔑 <b>OTP: <code>" + escapeHtml(item.otp) + "</code></b>");
      if (item.preview) lines.push("", escapeHtml(item.preview.slice(0, 200)));
      lines.push("", "/read " + id + " — full message");
      await bot.telegram.sendMessage(userId, lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } }).catch(() => {});
    }
  } catch (error) {
    // Transient GrabMail errors are retried on the next tick.
  }
}

async function pollTick(bot, intervalMs, batch) {
  if (pollStopped) return;
  try {
    const all = [];
    Object.keys(store.users).forEach((uid) => {
      const user = store.users[uid];
      (user && user.inboxes ? user.inboxes : []).forEach((inbox) => { if (inbox.initialized !== false) all.push({ userId: uid, inbox }); });
    });
    if (all.length) {
      const take = Math.min(batch, all.length);
      for (let n = 0; n < take; n += 1) {
        if (pollStopped) break;
        const entry = all[(store.cursor + n) % all.length];
        await pollOne(bot, entry.userId, entry.inbox);
      }
      store.cursor = (store.cursor + take) % all.length;
    }
  } catch (error) {
    // Keep polling.
  }
  if (!pollStopped) pollTimer = setTimeout(() => { pollTick(bot, intervalMs, batch); }, intervalMs);
}

export function startBackground(bot, cfg) {
  pollStopped = false;
  const intervalMs = Math.max(5000, (Number(cfg.pollIntervalSec) || 10) * 1000);
  const batch = Math.max(1, Math.min(6, Number(cfg.maxPollPerTick) || 6));
  pollTimer = setTimeout(() => { pollTick(bot, intervalMs, batch); }, intervalMs);
  return () => stopBackground();
}

export function stopBackground() {
  pollStopped = true;
  if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Free Otp Bot — 2 Stars                                                     */
/* -------------------------------------------------------------------------- */

const freeOtpBot: TemplateDef = {
  id: "free-otp-bot",
  name: "Free Otp Bot",
  description: "Receive free OTP verifications for your accounts.",
  price: 2,
  category: "Utility",
  tags: ["otp", "totp", "temp-mail", "2fa"],
  origin: "telebot",
  featured: true,
  howItWorks:
    "Two real OTP tools in one bot. (1) Receive codes: /new creates a disposable inbox through GrabMail's free keyless API (grabmail.io public domains), /otp fetches the mailbox, scans message previews and then the full bodies of the newest messages, and returns the newest verification code; /check lists mail, /read ID shows a full message, /del stops tracking and a background poller DMs you when a code arrives. (2) Generate codes: /totp <base32 secret or otpauth:// URI> computes a standard RFC 6238 HMAC-SHA1 6-digit TOTP with Node's crypto; /settotp name secret stores a labeled secret, /codes shows live codes with seconds remaining and /delotp removes one. Honest limits: GrabMail public domains are disposable addresses on public blocklists, not Gmail; anyone who knows the address can read its inbox; mail is deleted after 30 days.",
  commands: [
    { command: "new", description: "Create a temporary inbox for receiving OTP codes" },
    { command: "otp", description: "Fetch the newest OTP code from your temporary inbox" },
    { command: "check", description: "List recent mail in your temporary inbox" },
    { command: "read", description: "Read a full message (/read MESSAGE_ID)" },
    { command: "del", description: "Stop tracking your temporary inbox" },
    { command: "totp", description: "Generate a TOTP code now (/totp BASE32SECRET or otpauth:// URI)" },
    { command: "settotp", description: "Save a TOTP secret (/settotp name BASE32SECRET)" },
    { command: "codes", description: "Show live codes for all saved TOTP secrets" },
    { command: "delotp", description: "Delete a saved TOTP secret (/delotp name)" },
  ],
  configExtras: { totpPeriod: 30, totpDigits: 6, pollIntervalSec: 10, maxPollPerTick: 6 },
  readmeExtra:
    "## Receiving codes\n\nInbox creation and reading use the free public API at https://grabmail.io/api/v1 (no key). Public domains are disposable domains on public blocklists — not Gmail — anyone who knows an address can read it, and mail is deleted after 30 days.\n\n## Generating codes\n\nTOTP generation is fully offline: RFC 6238, HMAC-SHA1, 30-second step and 6 digits by default, implemented with node:crypto. Keep your TOTP secrets private — anyone with the secret can generate your codes.",
  commandsCode: String.raw`import { createHmac } from "node:crypto";
import config from "./config.js";
import { displayName, escapeHtml, fetchWithTimeout, getJson, loadStore, sleep } from "./kit.js";
${GRABMAIL_HELPERS}
const store = loadStore("freeotp", { users: {}, cursor: 0, grabDomainsCache: null });
store.users = store.users || {};
store.cursor = Number(store.cursor) || 0;

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function totpPeriod() { return Math.max(15, Math.min(120, Number(config.totpPeriod) || 30)); }
function totpDigits() { return Math.max(6, Math.min(8, Number(config.totpDigits) || 6)); }

function ensureUser(from) {
  const id = String(from.id);
  let user = store.users[id];
  if (!user) {
    user = { id, name: displayName(from), username: from.username || "", email: null, totp: {}, createdAt: new Date().toISOString() };
    store.users[id] = user;
  } else {
    user.name = displayName(from);
    user.username = from.username || user.username || "";
  }
  user.totp = user.totp && typeof user.totp === "object" ? user.totp : {};
  return user;
}

function decodeBase32(raw) {
  const clean = String(raw || "").toUpperCase().replace(/[\s=-]/g, "");
  if (!clean || /[^A-Z2-7]/.test(clean)) throw new Error("Secret must be base32 (letters A-Z and digits 2-7).");
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  if (!out.length) throw new Error("Secret is too short.");
  return Buffer.from(out);
}

function parseOtpauth(raw) {
  const value = String(raw || "").trim();
  if (!/^otpauth:\/\//i.test(value)) return { secret: value.replace(/\s+/g, ""), digits: null, period: null };
  const secretMatch = /[?&]secret=([^&]+)/i.exec(value);
  if (!secretMatch) throw new Error("That otpauth:// link has no secret parameter.");
  const digitMatch = /[?&]digits=(\d+)/i.exec(value);
  const periodMatch = /[?&]period=(\d+)/i.exec(value);
  return { secret: decodeURIComponent(secretMatch[1]).replace(/\s+/g, ""), digits: digitMatch ? Number(digitMatch[1]) : null, period: periodMatch ? Number(periodMatch[1]) : null };
}

function totpCode(secret, atMs, digits, period) {
  const key = decodeBase32(secret);
  const stepPeriod = Math.max(15, Math.min(120, Number(period) || totpPeriod()));
  const step = Math.floor((atMs == null ? Date.now() : atMs) / 1000 / stepPeriod);
  const counter = Buffer.alloc(8);
  counter.writeUInt32BE(Math.floor(step / 4294967296), 0);
  counter.writeUInt32BE(step >>> 0, 4);
  const hmac = createHmac("sha1", key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 15;
  const binary = ((hmac[offset] & 127) << 24) | ((hmac[offset + 1] & 255) << 16) | ((hmac[offset + 2] & 255) << 8) | (hmac[offset + 3] & 255);
  const len = Math.max(6, Math.min(8, Number(digits) || totpDigits()));
  return String(binary % Math.pow(10, len)).padStart(len, "0");
}

function secondsLeft(period) {
  const stepPeriod = Math.max(15, Math.min(120, Number(period) || totpPeriod()));
  return stepPeriod - (Math.floor(Date.now() / 1000) % stepPeriod);
}

async function findOtp(email) {
  const box = await grabMailbox(email.address, 8);
  applyMailbox(email, box);
  store.save();
  const ordered = (email.messages || []).filter((m) => box.messages.some((raw) => String(raw.id) === m.id));
  const cached = ordered.find((m) => m.otp);
  if (cached) return { item: cached, body: cached.preview || "" };
  let checked = 0;
  for (const raw of box.messages) {
    if (checked >= 3) break;
    checked += 1;
    let full = null;
    try { full = await grabFullMessage(email.address, String(raw.id)); } catch (error) { continue; }
    const body = String(full.text || stripHtml(full.html || ""));
    const otp = extractOtp([full.subject || raw.subject || "", body].join("\n"));
    const item = (email.messages || []).find((m) => m.id === String(raw.id));
    if (otp && item) item.otp = otp;
    if (otp) return { item: item || mailItem(raw, null), body: body };
  }
  return { item: null, body: "" };
}

export const commandList = [
  ["new", "Create a temporary inbox for receiving OTP codes"],
  ["otp", "Fetch the newest OTP code from your temporary inbox"],
  ["check", "List recent mail in your temporary inbox"],
  ["read", "Read a full message (/read MESSAGE_ID)"],
  ["del", "Stop tracking your temporary inbox"],
  ["totp", "Generate a TOTP code now (/totp BASE32SECRET or otpauth:// URI)"],
  ["settotp", "Save a TOTP secret (/settotp name BASE32SECRET)"],
  ["codes", "Show live codes for all saved TOTP secrets"],
  ["delotp", "Delete a saved TOTP secret (/delotp name)"],
];

export async function registerHandlers(bot) {
  bot.command("new", async (ctx) => {
    const user = ensureUser(ctx.from);
    let domains;
    try { domains = (await grabDomains(store)).list; } catch (error) { await ctx.reply("Could not load the temp-mail domains right now: " + escapeHtml(String(error.message || error).slice(0, 140)) + "\nPlease try /new again in a moment."); return; }
    const raw = String(ctx.payload || "").trim().toLowerCase();
    let local = "";
    let domain = domains[0];
    if (raw) {
      if (raw.includes("@")) {
        const pieces = raw.split("@");
        local = pieces[0];
        if (pieces[1]) {
          if (!domains.includes(pieces[1])) { await ctx.reply("That domain is not available. Choose one of: " + domains.join(", ")); return; }
          domain = pieces[1];
        }
      } else {
        local = raw;
      }
      if (!/^[a-z0-9][a-z0-9._-]{2,30}$/.test(local)) { await ctx.reply("Username must be 3–31 characters using letters, numbers, dots, dashes or underscores.\nExample: /new myname@linqmail.com"); return; }
    } else {
      local = randomLocal();
    }
    const address = local + "@" + domain;
    let initialized = false;
    let lastIds = [];
    let count = 0;
    try {
      const box = await grabMailbox(address, 5);
      initialized = true;
      lastIds = box.messages.map((m) => String(m.id));
      count = box.count;
    } catch (error) {
      initialized = false;
    }
    user.email = { address, createdAt: new Date().toISOString(), lastCheckAt: new Date().toISOString(), initialized, lastIds, messages: [], count };
    store.save();
    await ctx.reply("📬 <b>Your OTP inbox</b>\n<code>" + escapeHtml(address) + "</code>\n\nUse it where you need a code, then:\n/otp — fetch the newest OTP\n/check — list recent mail\n\n<i>Disposable address via GrabMail (not Gmail). Anyone who knows the address can read its inbox; mail is deleted after 30 days. Creating a new inbox with /new replaces this one.</i>", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("otp", async (ctx) => {
    const user = ensureUser(ctx.from);
    if (!user.email) { await ctx.reply("You have no temporary inbox yet. Create one with /new."); return; }
    try {
      const found = await findOtp(user.email);
      store.save();
      if (!found.item) {
        await ctx.reply("🔎 No OTP found in <code>" + escapeHtml(user.email.address) + "</code> yet.\nTotal messages on server: " + (user.email.count || 0) + "\nWait a few seconds after requesting the code, then send /otp again, or /check to read mail manually.", { parse_mode: "HTML" });
        return;
      }
      const item = found.item;
      const lines = ["🔑 <b>OTP code</b>", "", "<b><code>" + escapeHtml(item.otp) + "</code></b>", "From: " + mailFromLine(item), "Subject: " + escapeHtml(item.subject)];
      if (item.preview) lines.push("", escapeHtml(item.preview.slice(0, 220)));
      lines.push("", "/read " + item.id + " — full message");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not read the inbox right now: " + escapeHtml(String(error.message || error).slice(0, 140)));
    }
  });

  bot.command("check", async (ctx) => {
    const user = ensureUser(ctx.from);
    if (!user.email) { await ctx.reply("You have no temporary inbox yet. Create one with /new."); return; }
    try {
      const box = await grabMailbox(user.email.address, 10);
      applyMailbox(user.email, box);
      store.save();
      if (!(user.email.messages || []).length) {
        await ctx.reply("📭 <code>" + escapeHtml(user.email.address) + "</code> has no messages yet.\nGrabMail creates the mailbox when the first mail arrives. Use the address for a signup, then /otp or /check again.", { parse_mode: "HTML" });
        return;
      }
      const lines = ["📬 <b>" + escapeHtml(user.email.address) + "</b>", "Total on server: " + (user.email.count || 0), ""];
      user.email.messages.slice(0, 6).forEach((item, i) => lines.push(formatMailLine(item, i + 1)));
      lines.push("", "/otp — newest code · /read ID — full message · /del — stop tracking");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not check the inbox right now: " + escapeHtml(String(error.message || error).slice(0, 140)));
    }
  });

  bot.command("read", async (ctx) => {
    const user = ensureUser(ctx.from);
    const id = String(ctx.payload || "").trim().split(/\s+/)[0].toUpperCase();
    if (!id) { await ctx.reply("Usage: /read MESSAGE_ID\nFind message IDs with /check or /otp."); return; }
    if (!user.email) { await ctx.reply("You have no temporary inbox yet. Create one with /new."); return; }
    const meta = (user.email.messages || []).find((m) => String(m.id).toUpperCase() === id);
    if (!meta) { await ctx.reply("Message not found in your inbox cache. Send /check to refresh, then try again."); return; }
    try {
      const full = await grabFullMessage(user.email.address, meta.id);
      const body = String(full.text || stripHtml(full.html || "") || meta.preview || "(empty message)");
      const otp = extractOtp([full.subject || meta.subject || "", body].join("\n"));
      if (otp) meta.otp = otp;
      store.save();
      const lines = ["📧 <b>" + escapeHtml(full.subject || meta.subject || "(no subject)") + "</b>", "From: " + escapeHtml(full.from || meta.from || "Unknown"), "To: <code>" + escapeHtml(user.email.address) + "</code>"];
      if (otp) lines.push("", "🔑 <b>OTP: <code>" + escapeHtml(otp) + "</code></b>");
      lines.push("", escapeHtml(body.slice(0, 3500)));
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not open that message: " + escapeHtml(String(error.message || error).slice(0, 140)));
    }
  });

  bot.command("del", async (ctx) => {
    const user = ensureUser(ctx.from);
    if (!user.email) { await ctx.reply("You have no temporary inbox to remove."); return; }
    const address = user.email.address;
    user.email = null;
    store.save();
    await ctx.reply("🗑 Stopped tracking <code>" + escapeHtml(address) + "</code>. Messages on GrabMail expire within 30 days. Create a new inbox anytime with /new.", { parse_mode: "HTML" });
  });

  bot.command("totp", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    if (!raw) { await ctx.reply("Usage: /totp BASE32SECRET\nOr paste an otpauth://totp/...?secret=... link.\nGenerate a code instantly without saving the secret. Save a secret for repeat use with /settotp name secret."); return; }
    try {
      const parsed = parseOtpauth(raw);
      decodeBase32(parsed.secret);
      const code = totpCode(parsed.secret, null, parsed.digits, parsed.period);
      await ctx.reply("🔐 <b>Current TOTP code</b>\n\n<b><code>" + code + "</code></b>\nValid for the next " + secondsLeft(parsed.period) + " seconds.\n\n<i>This code was generated offline and not stored. Delete your message with the secret if privacy matters.</i>", { parse_mode: "HTML" });
    } catch (error) {
      await ctx.reply("⚠️ " + escapeHtml(String(error.message || error).slice(0, 140)));
    }
  });

  bot.command("settotp", async (ctx) => {
    const user = ensureUser(ctx.from);
    const raw = String(ctx.payload || "").trim();
    const match = /^(\S+)\s+([\s\S]+)$/.exec(raw);
    if (!match) { await ctx.reply("Usage: /settotp NAME SECRET\nExample: /settotp github JBSWY3DPEHPK3PXP\nAn otpauth://totp/... link also works as the secret."); return; }
    const name = match[1].toLowerCase();
    if (!/^[a-z0-9_-]{1,24}$/.test(name)) { await ctx.reply("Name must be 1–24 characters: letters, numbers, dashes or underscores."); return; }
    if (Object.keys(user.totp).length >= 20 && !user.totp[name]) { await ctx.reply("You already saved 20 secrets (the limit). Delete one with /delotp NAME first."); return; }
    try {
      const parsed = parseOtpauth(match[2]);
      decodeBase32(parsed.secret);
      const digits = parsed.digits && parsed.digits >= 6 && parsed.digits <= 8 ? parsed.digits : totpDigits();
      const period = parsed.period && parsed.period >= 15 && parsed.period <= 120 ? parsed.period : totpPeriod();
      user.totp[name] = { secret: parsed.secret.toUpperCase(), digits, period, addedAt: new Date().toISOString() };
      store.save();
      await ctx.reply("✅ Saved TOTP secret <b>" + escapeHtml(name) + "</b> (" + digits + " digits, " + period + "s period).\n\n/codes — show live codes\n/totp — one-off code from a secret", { parse_mode: "HTML" });
    } catch (error) {
      await ctx.reply("⚠️ " + escapeHtml(String(error.message || error).slice(0, 140)));
    }
  });

  bot.command("codes", async (ctx) => {
    const user = ensureUser(ctx.from);
    const names = Object.keys(user.totp || {});
    if (!names.length) { await ctx.reply("No saved TOTP secrets yet.\nSave one with /settotp name BASE32SECRET, or generate a one-off code with /totp BASE32SECRET."); return; }
    const lines = ["🔐 <b>Live TOTP codes</b>", ""];
    names.forEach((name) => {
      const entry = user.totp[name];
      try {
        const code = totpCode(entry.secret, null, entry.digits, entry.period);
        lines.push("<b>" + escapeHtml(name) + "</b>: <code>" + code + "</code> · " + secondsLeft(entry.period) + "s left");
      } catch (error) {
        lines.push("<b>" + escapeHtml(name) + "</b>: invalid stored secret — delete with /delotp " + escapeHtml(name));
      }
    });
    lines.push("", "/settotp name secret — add · /delotp name — remove");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("delotp", async (ctx) => {
    const user = ensureUser(ctx.from);
    const name = String(ctx.payload || "").trim().toLowerCase().replace(/^@/, "");
    if (!name) { await ctx.reply("Usage: /delotp NAME\nSee saved names with /codes."); return; }
    if (!user.totp[name]) { await ctx.reply("No saved secret named \"" + escapeHtml(name) + "\". See /codes for your saved names."); return; }
    delete user.totp[name];
    store.save();
    await ctx.reply("🗑 Deleted TOTP secret <b>" + escapeHtml(name) + "</b>.", { parse_mode: "HTML" });
  });
}

let pollTimer = null;
let pollStopped = false;

async function pollOne(bot, userId, email) {
  try {
    const box = await grabMailbox(email.address, 5);
    const result = applyMailbox(email, box);
    if (!result.newMessages.length) { store.save(); return; }
    for (const raw of result.newMessages.slice(0, 3)) {
      const id = String(raw.id);
      let item = (email.messages || []).find((m) => m.id === id) || mailItem(raw, null);
      if (!item.otp) {
        try {
          const full = await grabFullMessage(email.address, id);
          const otp = extractOtp([full.subject || item.subject || "", full.text || "", stripHtml(full.html || "")].join("\n"));
          if (otp) {
            item.otp = otp;
            email.messages = (email.messages || []).map((m) => (m.id === id ? Object.assign({}, m, { otp: otp }) : m));
          }
        } catch (error) {
          // Still notify without a code.
        }
      }
      store.save();
      const lines = ["📨 <b>New mail</b> for <code>" + escapeHtml(email.address) + "</code>", "From: " + mailFromLine(item), "Subject: " + escapeHtml(item.subject || "(no subject)")];
      if (item.otp) lines.push("", "🔑 <b>OTP: <code>" + escapeHtml(item.otp) + "</code></b>");
      if (item.preview) lines.push("", escapeHtml(item.preview.slice(0, 200)));
      lines.push("", "/read " + id + " — full message");
      await bot.telegram.sendMessage(userId, lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } }).catch(() => {});
    }
  } catch (error) {
    // Retry on the next tick.
  }
}

async function pollTick(bot, intervalMs, batch) {
  if (pollStopped) return;
  try {
    const all = [];
    Object.keys(store.users).forEach((uid) => {
      const user = store.users[uid];
      if (user && user.email && user.email.initialized !== false) all.push({ userId: uid, email: user.email });
    });
    if (all.length) {
      const take = Math.min(batch, all.length);
      for (let n = 0; n < take; n += 1) {
        if (pollStopped) break;
        const entry = all[(store.cursor + n) % all.length];
        await pollOne(bot, entry.userId, entry.email);
      }
      store.cursor = (store.cursor + take) % all.length;
    }
  } catch (error) {
    // Keep polling.
  }
  if (!pollStopped) pollTimer = setTimeout(() => { pollTick(bot, intervalMs, batch); }, intervalMs);
}

export function startBackground(bot, cfg) {
  pollStopped = false;
  const intervalMs = Math.max(5000, (Number(cfg.pollIntervalSec) || 10) * 1000);
  const batch = Math.max(1, Math.min(6, Number(cfg.maxPollPerTick) || 6));
  pollTimer = setTimeout(() => { pollTick(bot, intervalMs, batch); }, intervalMs);
  return () => stopBackground();
}

export function stopBackground() {
  pollStopped = true;
  if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Imei Info Telegram Bot — 30 Stars                                          */
/* -------------------------------------------------------------------------- */

const RBI_TABLE: Record<string, string> = {
  "00": "Test IMEI block",
  "01": "CTIA (PTCRB) — United States",
  "02": "Test IMEI block (nations with 3-digit calling codes)",
  "03": "Test IMEI block (nations with 3-digit calling codes)",
  "04": "Test IMEI block (nations with 3-digit calling codes)",
  "05": "Test IMEI block (nations with 3-digit calling codes)",
  "06": "Test IMEI block (nations with 3-digit calling codes)",
  "07": "Test IMEI block (nations with 3-digit calling codes)",
  "08": "Test IMEI block (nations with 3-digit calling codes)",
  "09": "Test IMEI block (nations with 3-digit calling codes)",
  "10": "DECT devices (legacy, no longer allocated)",
  "30": "Iridium — United States satellite phones (legacy)",
  "33": "DGPT — France (legacy, no longer allocated)",
  "35": "TÜV SÜD (BABT) — United Kingdom",
  "44": "BABT — United Kingdom (legacy, no longer allocated)",
  "45": "NTA — Denmark (legacy, no longer allocated)",
  "49": "BZT / BAPT — Germany (legacy, no longer allocated)",
  "50": "BZT ETS — Germany (legacy, no longer allocated)",
  "51": "Cetecom ICT — Germany (legacy, no longer allocated)",
  "52": "Cetecom — Germany (legacy, no longer allocated)",
  "53": "TÜV — Germany (legacy, no longer allocated)",
  "54": "Phoenix Test Lab — Germany (legacy, no longer allocated)",
  "86": "TAF (Telecommunication Terminal Testing & Approval Forum) — China",
  "91": "MSAI (Mobile Standards Alliance of India) — India (legacy, no longer allocated)",
  "98": "Reserved for future use (historic TACs 98000100–98007800 exist)",
  "99": "Global Hexadecimal Administrator (GHA) — multi-RAT 3GPP2/3GPP",
};

const imeiInfo: TemplateDef = {
  id: "imei-info",
  name: "Imei Info Telegram Bot",
  description: "Look up device IMEI details and origin info.",
  price: 30,
  category: "Utility",
  tags: ["imei", "tac", "device", "lookup"],
  origin: "telebot",
  featured: true,
  howItWorks:
    "An offline IMEI decoder backed by a real TAC database. /imei accepts 14 digits (computes the Luhn check digit and returns the full 15-digit IMEI), 15 digits (validates the check digit) or 16 digits (splits IMEI and software version number). It decodes the 8-digit TAC against a bundled 976-entry subset of the open-source MoazEb/tac-database (MIT) — 55 newest unique models for each of 16 brands plus 96 Apple entries — and maps the first two digits (Reporting Body Identifier) to the GSMA TS.06 allocation body via /tac, /brand searches models by name and /brands lists coverage. No carrier, blacklist or CEIR API is queried: results are checksum validity, TAC model data and allocation-body information.",
  commands: [
    { command: "imei", description: "Decode an IMEI (/imei 14–16 digits) — computes or checks the check digit" },
    { command: "tac", description: "Look up an 8-digit TAC directly (/tac 35000433)" },
    { command: "brand", description: "Search the TAC database by brand or model (/brand samsung)" },
    { command: "brands", description: "List brands covered by the bundled TAC database" },
  ],
  configExtras: {},
  extras: {
    "tac-db.js": "export default " + JSON.stringify(TAC_DB) + ";\n",
  },
  readmeExtra:
    "## TAC database\n\n`tac-db.js` is a 976-entry sample generated from [MoazEb/tac-database](" + TAC_DB_SOURCE + ") (MIT License, 277k+ entries, updated December 2026): the 55 newest unique models per brand for 16 brands plus 96 Apple models including older iPhones. The full dataset is available at the source URL if you want to expand `tac-db.js`.\n\nReporting Body Identifier descriptions follow GSMA TS.06 (IMEI Allocation and Approval Process, v25.0, May 2024). Allocation region is not the country of manufacture, and no carrier or blacklist (CEIR) check is performed.",
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, sendLongHtml } from "./kit.js";
import TAC_DB from "./tac-db.js";

const RBI_TABLE = ${JSON.stringify(RBI_TABLE)};

function digitsOnly(raw) { return String(raw == null ? "" : raw).replace(/[^0-9]/g, ""); }

function luhnValid(fifteen) {
  let sum = 0;
  for (let i = 0; i < fifteen.length; i += 1) {
    let d = fifteen.charCodeAt(i) - 48;
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

function computeCheckDigit(prefix14) {
  let sum = 0;
  for (let i = 0; i < prefix14.length; i += 1) {
    let d = prefix14.charCodeAt(i) - 48;
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return String((10 - (sum % 10)) % 10);
}

function formatImei(fifteen) {
  return fifteen.slice(0, 2) + "-" + fifteen.slice(2, 8) + "-" + fifteen.slice(8, 14) + "-" + fifteen.slice(14, 15);
}

function rbiFor(tac) {
  const code = tac.slice(0, 2);
  return { code: code, label: RBI_TABLE[code] || "" };
}

function lookupTac(tac) {
  const entry = Object.prototype.hasOwnProperty.call(TAC_DB, tac) ? TAC_DB[tac] : null;
  return entry ? { brand: entry[0], model: entry[1] } : null;
}

function tacLines(tac) {
  const rbi = rbiFor(tac);
  const device = lookupTac(tac);
  const lines = ["TAC: <code>" + tac + "</code>"];
  lines.push("Reporting Body Identifier: <b>" + escapeHtml(rbi.code) + "</b> — " + escapeHtml(rbi.label || "not in the GSMA TS.06 reference table"));
  if (device) lines.push("Device: <b>" + escapeHtml(device.brand) + "</b> — " + escapeHtml(device.model));
  else lines.push("Device: not found in the bundled 976-entry TAC sample. The full public database has 277k+ entries — see MoazEb/tac-database.");
  return lines;
}

const FOOTER = "<i>Checksum, TAC model data and allocation body only. RBI shows where the TAC was allocated, not where the device was manufactured. No carrier or blacklist (CEIR) check is performed. TAC data: 976-entry MIT sample from MoazEb/tac-database.</i>";

export const commandList = [
  ["imei", "Decode an IMEI (/imei 14–16 digits) — computes or checks the check digit"],
  ["tac", "Look up an 8-digit TAC directly (/tac 35000433)"],
  ["brand", "Search the TAC database by brand or model (/brand samsung)"],
  ["brands", "List brands covered by the bundled TAC database"],
];

export async function registerHandlers(bot) {
  bot.command("imei", async (ctx) => {
    let raw = String(ctx.payload || "").trim().replace(/^check\s+/i, "");
    const digits = digitsOnly(raw);
    if (!digits) { await ctx.reply("Usage: /imei 15 digits\nExamples:\n/imei 490154203237518 — validate\n/imei 49015420323751 — compute the check digit\n/imei 49015420323751823 — include a 2-digit software version\nDial *#06# on the phone to see its IMEI."); return; }
    if (digits.length < 14 || digits.length > 16) { await ctx.reply("IMEI must be 14, 15 or 16 digits — you sent " + digits.length + " digit(s).\nDial *#06# on the phone to see the full 15-digit IMEI."); return; }
    const lines = [];
    let fifteen = digits.slice(0, 15);
    let svn = "";
    if (digits.length === 14) {
      const check = computeCheckDigit(digits);
      fifteen = digits + check;
      lines.push("🧾 <b>IMEI report</b>", "", "Input: <code>" + formatImei(fifteen) + "</code> (14 digits + computed check digit)", "Check digit: <b>" + check + "</b> (calculated with the Luhn formula)");
    } else if (digits.length === 15) {
      const ok = luhnValid(fifteen);
      lines.push("🧾 <b>IMEI report</b>", "", "IMEI: <code>" + formatImei(fifteen) + "</code>", "Check digit (" + fifteen[14] + "): " + (ok ? "✅ valid — Luhn check passed" : "❌ invalid — Luhn check failed (expected " + computeCheckDigit(fifteen.slice(0, 14)) + ")"));
    } else {
      fifteen = digits.slice(0, 15);
      svn = digits.slice(15, 16);
      const ok = luhnValid(fifteen);
      lines.push("🧾 <b>IMEI / IMEISV report</b>", "", "IMEI: <code>" + formatImei(fifteen) + "</code>", "Check digit (" + fifteen[14] + "): " + (ok ? "✅ valid — Luhn check passed" : "❌ invalid — Luhn check failed (expected " + computeCheckDigit(fifteen.slice(0, 14)) + ")"), "Software Version Number (SVN): <b>" + svn + "</b>");
    }
    lines.push("");
    lines.push(...tacLines(fifteen.slice(0, 8)));
    lines.push("", FOOTER);
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("tac", async (ctx) => {
    const digits = digitsOnly(ctx.payload);
    if (!digits) { await ctx.reply("Usage: /tac 8-digit TAC\nExample: /tac 35000433\nThe TAC is the first 8 digits of an IMEI."); return; }
    if (digits.length !== 8) { await ctx.reply("A TAC is exactly 8 digits — you sent " + digits.length + ". The TAC is the first 8 digits of an IMEI, for example 35000433."); return; }
    const lines = ["🔎 <b>TAC lookup</b>", ""];
    lines.push(...tacLines(digits));
    lines.push("", FOOTER);
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("brand", async (ctx) => {
    const query = String(ctx.payload || "").trim().toLowerCase();
    if (!query) { await ctx.reply("Usage: /brand samsung\nSearch by brand or model name, for example /brand pixel or /brand redmi note 13.\nSend /brands to list all covered brands."); return; }
    const keys = Object.keys(TAC_DB);
    const hits = keys.filter((tac) => (TAC_DB[tac][0] + " " + TAC_DB[tac][1]).toLowerCase().includes(query));
    if (!hits.length) {
      const brands = Array.from(new Set(keys.map((tac) => TAC_DB[tac][0]))).sort();
      await ctx.reply("No models matched \"" + escapeHtml(query) + "\" in the bundled 976-entry TAC sample.\nCovered brands: " + escapeHtml(brands.join(", ")) + "\nTry a shorter word, for example /brand note.");
      return;
    }
    const lines = ["📱 <b>TAC matches for \"" + escapeHtml(query) + "\"</b> (" + hits.length + ")", ""];
    hits.slice(0, 12).forEach((tac) => lines.push("<code>" + tac + "</code> — <b>" + escapeHtml(TAC_DB[tac][0]) + "</b> " + escapeHtml(String(TAC_DB[tac][1]).slice(0, 150))));
    if (hits.length > 12) lines.push("", "Showing 12 of " + hits.length + " matches — narrow the search with a more specific brand or model name.");
    lines.push("", "/tac TAC — decode the reporting body too");
    await sendLongHtml(ctx, lines.join("\n"));
  });

  bot.command("brands", async (ctx) => {
    const keys = Object.keys(TAC_DB);
    const counts = {};
    keys.forEach((tac) => { const brand = TAC_DB[tac][0]; counts[brand] = (counts[brand] || 0) + 1; });
    const brands = Object.keys(counts).sort();
    const lines = ["🏷 <b>Bundled TAC database coverage</b>", "", "Total entries: " + keys.length];
    brands.forEach((b) => lines.push("• <b>" + escapeHtml(b) + "</b> — " + counts[b] + " TAC" + (counts[b] === 1 ? "" : "s")));
    lines.push("", "Search with /brand name or look up an exact TAC with /tac 35000433.", "<i>976-entry MIT sample from MoazEb/tac-database; the full public dataset has 277k+ entries.</i>");
    await sendLongHtml(ctx, lines.join("\n"));
  });
}
`,
};

export const businessCTemplates: TemplateDef[] = [tempGmailBot, freeOtpBot, imeiInfo];
