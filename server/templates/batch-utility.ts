import type { TemplateDef } from "./types.js";

const tempmail: TemplateDef = {
  id: "tempmail-bot",
  name: "TempMail bot",
  description: "Get a temporary disposable email address right from Telegram.",
  price: 0,
  category: "Utilities",
  tags: ["email", "privacy", "temp-mail"],
  origin: "telebot",
  featured: true,
  howItWorks: "Creates a real disposable inbox on GrabMail's public temp-mail API (no API key). /inbox polls the live mailbox and lists received messages; /read opens one with its text preview. Addresses are public by design, so never use them for private accounts.",
  commands: [
    { command: "new", description: "Create a fresh temporary email address" },
    { command: "addr", description: "Show your current temporary address" },
    { command: "inbox", description: "Fetch new messages from your temporary inbox" },
    { command: "read", description: "Read message number N (/read 1)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, escapeHtml, getJson, loadStore } from "./kit.js";

const store = loadStore("tempmail", { users: {} });
store.users = store.users || {};
const FALLBACK_DOMAINS = ["grabmail.io", "mixozia.com", "linqmail.com"];
const WORDS = ["pixel", "comet", "willow", "ember", "cobalt", "maple", "nimbus", "quartz", "falcon", "onyx", "solar", "vapor"];

async function publicDomains() {
  try {
    const data = await getJson("https://grabmail.io/api/v1/domains", {}, 9000);
    if (data && Array.isArray(data.public) && data.public.length) return data.public.filter((d) => typeof d === "string");
  } catch (error) { /* use fallback */ }
  return FALLBACK_DOMAINS;
}

function randomAddress(domains) {
  const domain = domains[Math.floor(Math.random() * domains.length)];
  const word = WORDS[Math.floor(Math.random() * WORDS.length)] + WORDS[Math.floor(Math.random() * WORDS.length)];
  return word + Math.floor(1000 + Math.random() * 9000) + "@" + domain;
}

async function fetchMailbox(address) {
  const data = await getJson("https://grabmail.io/api/v1/mailbox?address=" + encodeURIComponent(address), {}, 15000);
  return Array.isArray(data && data.messages) ? data.messages : [];
}

function stripHtml(html) {
  return String(html || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, " ").trim();
}

function requireInbox(ctx) {
  const user = cleanUser(ctx);
  const record = store.users[user.id];
  if (!record || !record.address) return null;
  return { user, record };
}

export const commandList = [
  ["new", "Create a fresh temporary email address"],
  ["addr", "Show your current temporary address"],
  ["inbox", "Check your temporary inbox for new mail"],
  ["read", "Read a message by number (/read 1)"],
];

export async function registerHandlers(bot) {
  bot.command("new", async (ctx) => {
    const user = cleanUser(ctx);
    const domains = await publicDomains();
    const address = randomAddress(domains);
    store.users[user.id] = { address, createdAt: new Date().toISOString(), messages: [] };
    store.save();
    await ctx.reply(
      "<b>Your temporary email address</b>\n<code>" + escapeHtml(address) + "</code>\n\nUse it on signup forms, then send /inbox here to fetch messages.\n\nThese public domains are readable by anyone who knows the address — never use them for banking, private accounts or anything sensitive.",
      { parse_mode: "HTML" }
    );
  });

  bot.command("addr", async (ctx) => {
    const box = requireInbox(ctx);
    if (!box) { await ctx.reply("You do not have a temporary address yet. Send /new to create one."); return; }
    await ctx.reply("Current temporary address:\n<code>" + escapeHtml(box.record.address) + "</code>", { parse_mode: "HTML" });
  });

  bot.command("inbox", async (ctx) => {
    const box = requireInbox(ctx);
    if (!box) { await ctx.reply("Create an address first with /new."); return; }
    await ctx.sendChatAction("typing").catch(() => {});
    let messages;
    try {
      messages = await fetchMailbox(box.record.address);
    } catch (error) {
      await ctx.reply("Could not reach the temp-mail service right now. Try again in a moment.");
      return;
    }
    box.record.messages = messages.map((m) => ({ id: m.id, from: m.from || m.from_name || "", subject: m.subject || "(no subject)", preview: m.preview || "", date: m.date || m.created_at || "" }));
    box.record.lastCheckedAt = new Date().toISOString();
    store.save();
    if (!messages.length) {
      await ctx.reply("Inbox is empty for <code>" + escapeHtml(box.record.address) + "</code>.\n\nSend another email to it, then run /inbox again.", { parse_mode: "HTML" });
      return;
    }
    const lines = ["<b>Inbox</b> — <code>" + escapeHtml(box.record.address) + "</code>", ""];
    box.record.messages.slice(0, 10).forEach((m, i) => {
      lines.push((i + 1) + ". <b>" + escapeHtml(m.subject) + "</b>");
      lines.push("   from " + escapeHtml(m.from || "unknown"));
    });
    lines.push("", "Send /read N to read a message.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("read", async (ctx) => {
    const box = requireInbox(ctx);
    if (!box) { await ctx.reply("Create an address first with /new."); return; }
    const index = Number(String(ctx.payload || "").trim()) - 1;
    if (!Number.isInteger(index) || index < 0) { await ctx.reply("Usage: /read 1 (message number from /inbox)."); return; }
    if (!box.record.messages || !box.record.messages[index]) { await ctx.reply("No message number " + (index + 1) + ". Run /inbox to refresh."); return; }
    const m = box.record.messages[index];
    const body = stripHtml(m.preview).slice(0, 3000) || "(no text preview)";
    const text = "<b>From:</b> " + escapeHtml(m.from || "unknown") + "\n<b>Subject:</b> " + escapeHtml(m.subject) + (m.date ? "\n<b>Date:</b> " + escapeHtml(m.date) : "") + "\n\n" + escapeHtml(body);
    await ctx.reply(text.slice(0, 4000), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });
}
`,
};

const calculator: TemplateDef = {
  id: "calculator-bot",
  name: "Calculator Bot",
  description: "A handy calculator for quick math done inside the chat.",
  price: 0,
  category: "Utilities",
  tags: ["math", "calculator", "expression-parser"],
  origin: "telebot",
  commands: [
    { command: "calc", description: "Evaluate a math expression (/calc 12*(3+4))" },
  ],
  howItWorks: "A safe recursive-descent parser evaluates + − × ÷ % ^, parentheses and functions (sqrt, sin, cos, tan, log, ln, abs, round, floor, ceil, exp) with no eval(). Try /calc sqrt(144) + 2^5.",
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, evaluateMath, formatNumber, loadStore } from "./kit.js";

const store = loadStore("calculator", { history: {} });
store.history = store.history || {};
const EXAMPLES = ["12 * (3 + 4)", "sqrt(144) + 2^5", "17.5% of 240 → 17.5/100*240", "sin(pi/2) + cos(0)", "log(1000) / ln(e)"];

export const commandList = [
  ["calc", "Evaluate a math expression (/calc 12*(3+4))"],
];

export async function registerHandlers(bot) {
  bot.command("calc", async (ctx) => {
    const expression = String(ctx.payload || "").trim();
    if (!expression) {
      await ctx.reply(
        "<b>Calculator</b>\n\nSend /calc followed by an expression, for example:\n" + EXAMPLES.map((e) => "• <code>/calc " + escapeHtml(e.split(" → ")[0]) + "</code>").join("\n") + "\n\nSupports + − * / % ^, parentheses, and sqrt, sin, cos, tan, log(log10), ln, abs, round, floor, ceil, exp, pi, e.",
        { parse_mode: "HTML" }
      );
      return;
    }
    if (expression.length > 200) { await ctx.reply("That expression is too long (200 characters max)."); return; }
    try {
      const value = evaluateMath(expression);
      const formatted = formatNumber(value, 12);
      const user = String(ctx.from.id);
      store.history[user] = [{ expression, result: formatted, at: Date.now() }, ...(store.history[user] || [])].slice(0, 10);
      store.save();
      await ctx.reply("<code>" + escapeHtml(expression) + "</code> = <b>" + escapeHtml(formatted) + "</b>", { parse_mode: "HTML" });
    } catch (error) {
      await ctx.reply("Could not evaluate that expression: " + String(error.message || error).slice(0, 120) + "\n\nExample: /calc (12 + 8) / 4");
    }
  });

  bot.command("calchistory", async (ctx) => {
    const list = store.history[String(ctx.from.id)] || [];
    if (!list.length) { await ctx.reply("No calculations yet. Try /calc 2+2."); return; }
    await ctx.reply("<b>Recent calculations</b>\n\n" + list.map((h, i) => (i + 1) + ". <code>" + escapeHtml(h.expression) + "</code> = " + escapeHtml(h.result)).join("\n"), { parse_mode: "HTML" });
  });
}
`,
};

const autoReaction: TemplateDef = {
  id: "auto-reaction",
  name: "Auto Reaction Bot",
  description: "Automatically reacts to every message with configurable emojis.",
  price: 0,
  category: "Group Tools",
  tags: ["reactions", "group", "automation"],
  origin: "telebot",
  howItWorks: "Uses Telegram's setMessageReaction API to react to incoming messages with your chosen emojis. Owner commands: /autoreact on|off, /react 😍 🔥 (set reaction pool), /autoreact status. In groups, make the bot an admin (or disable privacy mode in @BotFather) so it can see messages.",
  commands: [
    { command: "autoreact", description: "Turn auto reactions on/off or check status (owner)" },
    { command: "react", description: "Set reaction emojis (/react 🔥 ❤️ 👍) (owner)" },
  ],
  configExtras: { reactions: ["👍", "❤️", "🔥"], autoReactEnabled: true },
  commandsCode: String.raw`import config from "./config.js";
import { isPrivate, loadStore, ownerOnly } from "./kit.js";

const store = loadStore("autoreact", { chats: {} });
store.chats = store.chats || {};
const ALLOWED = new Set(["👍", "👎", "❤️", "🔥", "🥰", "👏", "😁", "🤔", "🤯", "😱", "🤬", "😢", "🎉", "🤩", "🤮", "💩", "🙏", "👌", "🕊", "🤡", "🥱", "🥴", "😍", "🐳", "❤️‍🔥", "🌚", "🌭", "💯", "🤣", "⚡", "🍌", "🏆", "💔", "🤨", "😐", "🍓", "🍾", "💋", "🖕", "😈", "😴", "😭", "🤓", "👻", "👨‍💻", "👀", "🎃", "🙈", "😇", "😨", "🤝", "✍️", "🤗", "🫡", "🎅", "🎄", "☃️", "💅", "🤪", "🗿", "🆒", "💘", "🙉", "🦄", "😘", "💊", "🙊", "😎", "👾", "🤷‍♂️", "🤷", "🤷‍♀️", "😡"]);

function chatSettings(chatId) {
  return store.chats[String(chatId)] || { enabled: config.autoReactEnabled !== false, emojis: Array.isArray(config.reactions) && config.reactions.length ? config.reactions : ["👍", "❤️", "🔥"] };
}

export const commandList = [
  ["autoreact", "Owner: /autoreact on|off|status"],
  ["react", "Owner: /react 🔥 ❤️ 👍 — set the reaction pool"],
];

export async function registerHandlers(bot) {
  bot.command("autoreact", async (ctx) => {
    const chatId = String(ctx.chat.id);
    const sub = String(ctx.payload || "").trim().toLowerCase();
    const settings = chatSettings(chatId);
    if (sub === "status" || !sub) {
      await ctx.reply("Auto reactions are " + (settings.enabled ? "ON" : "OFF") + " in this chat.\nReaction pool: " + settings.emojis.join(" "));
      return;
    }
    if (!isPrivate(ctx) && !ownerOnly(ctx, config)) {
      await ctx.reply("Only the bot owner (OWNER_ID) can change auto reactions in groups.");
      return;
    }
    if (!/^(on|off)$/.test(sub)) { await ctx.reply("Usage: /autoreact on | off | status"); return; }
    const next = { ...settings, enabled: sub === "on" };
    store.chats[chatId] = next;
    store.save();
    await ctx.reply("Auto reactions turned " + (next.enabled ? "ON" : "OFF") + " for this chat.");
  });

  bot.command("react", async (ctx) => {
    const chatId = String(ctx.chat.id);
    if (!isPrivate(ctx) && !ownerOnly(ctx, config)) { await ctx.reply("Only the bot owner can change the reaction pool in groups."); return; }
    const picked = [...new Set(String(ctx.payload || "").trim().split(/[\s,]+/).filter((e) => ALLOWED.has(e)))];
    if (!picked.length) { await ctx.reply("Send /react followed by one or more Telegram reaction emojis, e.g. /react 🔥 ❤️ 👍"); return; }
    const next = { ...chatSettings(chatId), emojis: picked.slice(0, 3) };
    store.chats[chatId] = next;
    store.save();
    await ctx.reply("Reaction pool updated: " + next.emojis.join(" "));
  });

  bot.on("text", async (ctx, next) => {
    const text = String(ctx.message.text || "");
    if (text.startsWith("/")) return next();
    const settings = chatSettings(ctx.chat.id);
    if (!settings.enabled) return next();
    const emoji = settings.emojis[Math.floor(Math.random() * settings.emojis.length)];
    try {
      await ctx.telegram.setMessageReaction(ctx.chat.id, ctx.message.message_id, [{ type: "emoji", emoji }]);
    } catch (error) {
      // Telegram rejects reactions in channels where the bot lacks permission or for unsupported emoji.
    }
    return next();
  });
}
`,
};

const forwardTagRemover: TemplateDef = {
  id: "forward-tag-remover",
  name: "Forward Tag Remover Bot",
  description: "Removes 'Forwarded from' tags when you re-forward messages.",
  price: 0,
  category: "Utilities",
  tags: ["forward", "privacy", "media"],
  origin: "telebot",
  howItWorks: "Forward any message to the bot. It detects the forward metadata, extracts the text/caption or media file_id, and sends a fresh copy with no 'Forwarded from' header. Supports text, photos, videos, GIFs, documents, audio, voice, stickers and video notes.",
  commands: [
    { command: "start", description: "Show how to strip forwarded headers" },
    { command: "help", description: "Explain supported message types" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml } from "./kit.js";

function hasForwardTag(msg) {
  return Boolean(msg.forward_origin || msg.forward_from || msg.forward_from_chat || msg.forward_sender_name || msg.forward_date);
}

async function resendClean(ctx, msg) {
  const caption = msg.caption || undefined;
  const extra = caption ? { caption } : {};
  if (msg.photo && msg.photo.length) {
    const fileId = msg.photo[msg.photo.length - 1].file_id;
    await ctx.replyWithPhoto(fileId, extra);
    return "photo";
  }
  if (msg.video) { await ctx.replyWithVideo(msg.video.file_id, extra); return "video"; }
  if (msg.animation) { await ctx.replyWithAnimation(msg.animation.file_id, extra); return "animation"; }
  if (msg.document) { await ctx.replyWithDocument(msg.document.file_id, extra); return "document"; }
  if (msg.audio) { await ctx.replyWithAudio(msg.audio.file_id, extra); return "audio"; }
  if (msg.voice) { await ctx.replyWithVoice(msg.voice.file_id, extra); return "voice"; }
  if (msg.video_note) { await ctx.replyWithVideoNote(msg.video_note.file_id); return "video note"; }
  if (msg.sticker) { await ctx.replyWithSticker(msg.sticker.file_id); return "sticker"; }
  if (msg.location) { await ctx.replyWithLocation(msg.location.latitude, msg.location.longitude); return "location"; }
  if (msg.contact) { await ctx.replyWithContact(msg.contact.phone_number, msg.contact.first_name); return "contact"; }
  if (msg.poll) { await ctx.replyWithPoll(msg.poll.question, msg.poll.options.map((o) => o.text)); return "poll"; }
  if (msg.text) { await ctx.reply(msg.text, { link_preview_options: { is_disabled: true } }); return "text"; }
  return "";
}

export const commandList = [
  ["start", "Learn how to remove forwarded tags"],
  ["help", "Supported message types"],
];

export async function registerHandlers(bot) {
  bot.command("start", async (ctx) => {
    await ctx.reply("<b>Forward Tag Remover</b>\n\nForward me any message — text, photo, video, GIF, document, audio, voice, sticker or video note — and I will send it back as a clean copy without the \"Forwarded from\" header.\n\nTip: forward several messages or an album and I will clean each one.", { parse_mode: "HTML" });
  });
  bot.command("help", async (ctx) => {
    await ctx.reply("How to use:\n1. Forward a message from any chat to me.\n2. I reply with the same content as a fresh message with no forward tag.\n3. Copy or forward my clean copy anywhere.\n\nI never store your messages.");
  });

  bot.on("message", async (ctx, next) => {
    const msg = ctx.message;
    if (!msg) return next();
    if (msg.text && msg.text.startsWith("/")) return next();
    if (!hasForwardTag(msg)) return next();
    try {
      const kind = await resendClean(ctx, msg);
      if (!kind) await ctx.reply("I could not copy that message type. Try text, photo, video, GIF, document, audio, voice, sticker or video note.");
    } catch (error) {
      await ctx.reply("Telegram refused to copy that message (it may be protected content).");
    }
  });
}
`,
};

const weather: TemplateDef = {
  id: "weather-bot",
  name: "Weather Bot",
  description: "Get current weather and forecasts for any city worldwide.",
  price: 2,
  category: "Utilities",
  tags: ["weather", "forecast", "open-meteo"],
  origin: "telebot",
  featured: true,
  howItWorks: "Geocodes any city with Open-Meteo, fetches current conditions plus a 3-day forecast, and translates WMO weather codes into plain English. /setcity remembers your home city so /weather with no arguments works instantly.",
  commands: [
    { command: "weather", description: "Current weather + 3-day forecast (/weather Lagos)" },
    { command: "setcity", description: "Save your default city (/setcity Lagos)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, escapeHtml, getJson, loadStore } from "./kit.js";

const store = loadStore("weather", { users: {} });
store.users = store.users || {};
const CODES = {
  0: ["Clear sky", "☀️"], 1: ["Mainly clear", "🌤️"], 2: ["Partly cloudy", "⛅"], 3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"], 48: ["Rime fog", "🌫️"], 51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"], 55: ["Dense drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"], 57: ["Freezing drizzle", "🌧️"], 61: ["Light rain", "🌦️"], 63: ["Rain", "🌧️"], 65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"], 67: ["Freezing rain", "🌧️"], 71: ["Light snow", "🌨️"], 73: ["Snow", "🌨️"], 75: ["Heavy snow", "❄️"], 77: ["Snow grains", "❄️"],
  80: ["Rain showers", "🌦️"], 81: ["Rain showers", "🌧️"], 82: ["Violent showers", "⛈️"], 85: ["Snow showers", "🌨️"], 86: ["Snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"], 96: ["Thunderstorm with hail", "⛈️"], 99: ["Thunderstorm with hail", "⛈️"],
};

function describe(code) {
  const entry = CODES[Number(code)] || ["Unknown conditions", "🌡️"];
  return entry[1] + " " + entry[0];
}

async function geocode(city) {
  const data = await getJson("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(city) + "&count=1&language=en&format=json", {}, 15000);
  const place = data && Array.isArray(data.results) ? data.results[0] : null;
  if (!place) return null;
  const parts = [place.name, place.admin1, place.country].filter(Boolean);
  return { name: parts.filter((v, i) => parts.indexOf(v) === i).join(", "), latitude: place.latitude, longitude: place.longitude };
}

async function forecastFor(place) {
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude + "&longitude=" + place.longitude +
    "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=3&timezone=auto";
  return getJson(url, {}, 15000);
}

function renderWeather(place, data) {
  const cur = data.current || {};
  const daily = data.daily || {};
  const lines = [
    "<b>Weather — " + escapeHtml(place.name) + "</b>",
    describe(cur.weather_code),
    "Temperature: <b>" + Math.round(cur.temperature_2m) + "°C</b> (feels like " + Math.round(cur.apparent_temperature) + "°C)",
    "Humidity: " + cur.relative_humidity_2m + "% · Wind: " + Math.round(cur.wind_speed_10m) + " km/h",
    "Precipitation now: " + (cur.precipitation ?? 0) + " mm",
  ];
  const days = Array.isArray(daily.time) ? daily.time : [];
  if (days.length) {
    lines.push("", "<b>3-day forecast</b>");
    days.forEach((day, i) => {
      lines.push(escapeHtml(day) + " — " + describe(daily.weather_code[i]) + " · " + Math.round(daily.temperature_2m_min[i]) + "° to " + Math.round(daily.temperature_2m_max[i]) + "°C · rain " + (daily.precipitation_probability_max[i] ?? 0) + "%");
    });
  }
  return lines.join("\n");
}

export const commandList = [
  ["weather", "Current weather and 3-day forecast (/weather Lagos)"],
  ["setcity", "Set your default city (/setcity Lagos)"],
];

export async function registerHandlers(bot) {
  bot.command("weather", async (ctx) => {
    const user = cleanUser(ctx);
    const query = String(ctx.payload || "").trim() || (store.users[user.id] && store.users[user.id].city) || config.defaultCity || "";
    if (!query) {
      await ctx.reply("Send a city name: /weather Lagos\nOr save a default with /setcity Lagos.");
      return;
    }
    await ctx.sendChatAction("typing").catch(() => {});
    try {
      const place = await geocode(query);
      if (!place) { await ctx.reply("I could not find \"" + query + "\". Check the spelling or try a nearby larger city."); return; }
      const data = await forecastFor(place);
      await ctx.reply(renderWeather(place, data), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Weather service is unavailable right now. Please try again in a moment.");
    }
  });

  bot.command("setcity", async (ctx) => {
    const user = cleanUser(ctx);
    const city = String(ctx.payload || "").trim();
    if (!city) {
      const saved = store.users[user.id] && store.users[user.id].city;
      await ctx.reply(saved ? "Your default city is " + saved + ". Change it with /setcity <city>." : "Send /setcity followed by your city, e.g. /setcity Lagos.");
      return;
    }
    store.users[user.id] = { city };
    store.save();
    await ctx.reply("Saved " + city + " as your default city. Send /weather anytime.");
  });
}
`,
};

const dictionary: TemplateDef = {
  id: "dictionary-word",
  name: "Dictionary Word Bots",
  description: "Definitions, synonyms and pronunciation in a tap.",
  price: 5,
  category: "Utilities",
  tags: ["dictionary", "synonyms", "pronunciation"],
  origin: "telebot",
  commands: [
    { command: "define", description: "Definitions, examples and pronunciation (/define hello)" },
    { command: "synonym", description: "List synonyms for a word (/synonym happy)" },
  ],
  howItWorks: "Uses the free dictionaryapi.dev English dictionary. /define lists phonetic spelling, part of speech, up to three definitions with examples, and sends the pronunciation audio when available. /synonym aggregates synonyms across all meanings.",
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, escapeHtml, getJson, loadStore } from "./kit.js";

const store = loadStore("dictionary", { words: {} });
store.words = store.words || {};

async function lookup(word) {
  const data = await getJson("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word), {}, 12000);
  if (!Array.isArray(data) || !data.length) throw new Error("Word not found");
  return data;
}

function collectAudio(entries) {
  for (const entry of entries) {
    for (const p of entry.phonetics || []) if (p.audio) return p.audio;
  }
  for (const entry of entries) {
    for (const p of entry.phonetics || []) if (p.audio) return p.audio;
  }
  return "";
}

export const commandList = [
  ["define", "Define a word with pronunciation (/define hello)"],
  ["synonym", "Show synonyms for a word (/synonym happy)"],
];

export async function registerHandlers(bot) {
  bot.command("define", async (ctx) => {
    const word = String(ctx.payload || "").trim().toLowerCase().replace(/[^a-z'-]/g, "");
    if (!word) { await ctx.reply("Send a word to define: /define hello"); return; }
    await ctx.sendChatAction("typing").catch(() => {});
    let entries;
    try {
      entries = await lookup(word);
    } catch (error) {
      await ctx.reply("No English dictionary entry for \"" + word + "\". Check the spelling and try again.");
      return;
    }
    const user = cleanUser(ctx);
    store.words[word] = (store.words[word] || 0) + 1;
    store.save();
    const first = entries[0];
    const phonetic = first.phonetic || ((first.phonetics || []).find((p) => p.text) || {}).text || "";
    const lines = ["<b>" + escapeHtml(first.word || word) + "</b>" + (phonetic ? " " + escapeHtml(phonetic) : "")];
    for (const entry of entries.slice(0, 2)) {
      for (const meaning of (entry.meanings || []).slice(0, 3)) {
        lines.push("", "<i>" + escapeHtml(meaning.partOfSpeech || "meaning") + "</i>");
        (meaning.definitions || []).slice(0, 2).forEach((def, i) => {
          lines.push((i + 1) + ". " + escapeHtml(String(def.definition || "").slice(0, 260)));
          if (def.example) lines.push("   Example: \"" + escapeHtml(String(def.example).slice(0, 180)) + "\"");
        });
      }
    }
    const audio = collectAudio(entries);
    const text = lines.join("\n").slice(0, 3900);
    await ctx.reply(text + (audio ? "\n\n🔊 Pronunciation audio follows." : ""), { parse_mode: "HTML" });
    if (audio) {
      try { await ctx.replyWithAudio(audio); } catch (error) { /* audio is optional */ }
    }
  });

  bot.command("synonym", async (ctx) => {
    const word = String(ctx.payload || "").trim().toLowerCase().replace(/[^a-z'-]/g, "");
    if (!word) { await ctx.reply("Send a word to find synonyms: /synonym happy"); return; }
    let entries;
    try { entries = await lookup(word); } catch (error) { await ctx.reply("No English dictionary entry for \"" + word + "\"."); return; }
    const syns = new Set();
    const ants = new Set();
    for (const entry of entries) for (const meaning of entry.meanings || []) {
      for (const def of meaning.definitions || []) {
        for (const s of def.synonyms || []) syns.add(s);
        for (const a of def.antonyms || []) ants.add(a);
      }
      for (const s of meaning.synonyms || []) syns.add(s);
      for (const a of meaning.antonyms || []) ants.add(a);
    }
    if (!syns.size && !ants.size) { await ctx.reply("The dictionary lists no synonyms or antonyms for \"" + word + "\"."); return; }
    const lines = ["<b>" + escapeHtml(word) + "</b>"];
    if (syns.size) lines.push("", "Synonyms: " + escapeHtml([...syns].slice(0, 25).join(", ")));
    if (ants.size) lines.push("", "Antonyms: " + escapeHtml([...ants].slice(0, 15).join(", ")));
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });
}
`,
};

const fontChanger: TemplateDef = {
  id: "font-changer-tbc",
  name: "Font changer Tbc Bot",
  description: "Change text into stylish Unicode fonts with the TBC template.",
  price: 0,
  category: "Text Tools",
  tags: ["fonts", "unicode", "text"],
  origin: "telebot",
  commands: [
    { command: "font", description: "Convert text (/font bold Hello) or preview all styles" },
    { command: "fonts", description: "List available font styles" },
  ],
  howItWorks: "Maps your ASCII text into 10 real Unicode alphabets (bold, italic, bold italic, monospace, script, bold script, fraktur, double-struck, circled, fullwidth, small caps) that render as styled letters inside Telegram. /font <style> <text> converts; /font <text> shows every style.",
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml } from "./kit.js";

const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWER = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";

function mapRange(text, upperStart, lowerStart, digitStart) {
  return Array.from(String(text)).map((ch) => {
    const u = UPPER.indexOf(ch), l = LOWER.indexOf(ch), d = DIGITS.indexOf(ch);
    if (u >= 0 && upperStart) return String.fromCodePoint(upperStart + u);
    if (l >= 0 && lowerStart) return String.fromCodePoint(lowerStart + l);
    if (d >= 0 && digitStart !== undefined && digitStart !== null) return String.fromCodePoint(digitStart + d);
    return ch;
  }).join("");
}

const STYLES = {
  bold: (t) => mapRange(t, 0x1d400, 0x1d41a, 0x1d7ce),
  italic: (t) => mapRange(t, 0x1d434, 0x1d44e, null).replace(/h/g, "ℎ"),
  bolditalic: (t) => mapRange(t, 0x1d468, 0x1d482, 0x1d7ce),
  mono: (t) => mapRange(t, 0x1d670, 0x1d68a, 0x1d7f6),
  script: (t) => mapRange(t, 0x1d49c, 0x1d4b6, null).replace(/B/g, "ℬ").replace(/E/g, "ℰ").replace(/F/g, "ℱ").replace(/H/g, "ℋ").replace(/I/g, "ℐ").replace(/L/g, "ℒ").replace(/M/g, "ℳ").replace(/R/g, "ℛ").replace(/e/g, "ℯ").replace(/g/g, "ℊ").replace(/o/g, "ℴ"),
  boldscript: (t) => mapRange(t, 0x1d4d0, 0x1d4ea, null),
  fraktur: (t) => mapRange(t, 0x1d504, 0x1d51e, null).replace(/C/g, "ℭ").replace(/H/g, "ℌ").replace(/I/g, "ℑ").replace(/R/g, "ℜ").replace(/Z/g, "ℨ"),
  doublestruck: (t) => mapRange(t, 0x1d538, 0x1d552, 0x1d7d8).replace(/C/g, "ℂ").replace(/H/g, "ℍ").replace(/N/g, "ℕ").replace(/P/g, "ℙ").replace(/Q/g, "ℚ").replace(/R/g, "ℝ").replace(/Z/g, "ℤ"),
  circled: (t) => mapRange(t, 0x24b6, 0x24d0, null),
  fullwidth: (t) => Array.from(t).map((ch) => {
    const c = ch.charCodeAt(0);
    if (c === 32) return "　";
    if (c >= 33 && c <= 126) return String.fromCharCode(c + 0xfee0);
    return ch;
  }).join(""),
  smallcaps: (t) => Array.from(String(t).toLowerCase()).map((ch) => ({ a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ", s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ" }[ch] || ch)).join(""),
  upside: (t) => Array.from(String(t).toLowerCase()).reverse().map((ch) => ({ a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ƃ", h: "ɥ", i: "ᴉ", j: "ɾ", k: "ʞ", l: "l", m: "ɯ", n: "u", o: "o", p: "d", q: "b", r: "ɹ", s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z", "?": "¿", "!": "¡", ".": "˙", ",": "'" }[ch] || ch)).join(""),
};
const ORDER = Object.keys(STYLES);

export const commandList = [
  ["font", "Convert text: /font bold Hello or /font Hello for all styles"],
  ["fonts", "List available font styles"],
];

export async function registerHandlers(bot) {
  bot.command("fonts", async (ctx) => {
    await ctx.reply("Available font styles:\n" + ORDER.join(", ") + "\n\nUse /font <style> <text>, e.g. /font fraktur Telegram");
  });

  bot.command("font", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    if (!raw) { await ctx.reply("Usage: /font <style> <text> — e.g. /font bold Hello\nOr /font Hello to preview every style. Send /fonts for the list."); return; }
    const match = raw.match(/^([a-z]+)\s+([\s\S]+)$/i);
    const style = match ? match[1].toLowerCase() : "";
    if (style && STYLES[style]) {
      const text = match[2].slice(0, 600);
      await ctx.reply("<b>" + escapeHtml(style) + "</b>\n\n" + escapeHtml(STYLES[style](text)), { parse_mode: "HTML" });
      return;
    }
    const text = raw.slice(0, 200);
    const blocks = ORDER.slice(0, 8).map((name) => "<b>" + escapeHtml(name) + "</b>\n" + escapeHtml(STYLES[name](text)));
    await ctx.reply("<b>Font preview</b>\n\n" + blocks.join("\n\n") + "\n\nUse /font <style> <text> to pick one. /fonts lists all styles.", { parse_mode: "HTML" });
  });
}
`,
};

const emojiToJson: TemplateDef = {
  id: "emoji-to-json",
  name: "Emoji to JSON Bot",
  description: "All-in-one Telegram Bot powered template. Deploy now.",
  price: 0,
  category: "Developer",
  tags: ["emoji", "json", "developer"],
  origin: "telebot",
  howItWorks: "Splits any message into grapheme clusters with Intl.Segmenter (so ZWJ families and flags stay intact), then outputs a clean JSON array with each emoji, Unicode code points, HTML entity, UTF-8 bytes and repetition count. Also works on sticker and custom-emoji messages.",
  commands: [
    { command: "emojijson", description: "Convert emojis in text to JSON (/emojijson 😀🔥)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml } from "./kit.js";

const NAMES = {
  "😀": "grinning face", "😂": "face with tears of joy", "🥰": "smiling face with hearts", "😍": "smiling face with heart-eyes", "😎": "smiling face with sunglasses",
  "🤔": "thinking face", "😭": "loudly crying face", "🔥": "fire", "❤️": "red heart", "👍": "thumbs up", "👎": "thumbs down", "🎉": "party popper",
  "🚀": "rocket", "🌟": "glowing star", "✨": "sparkles", "💯": "hundred points", "🙏": "folded hands", "👀": "eyes", "💀": "skull", "🤖": "robot",
  "🍕": "pizza", "☕": "hot beverage", "🌍": "globe showing Europe-Africa", "🇳🇬": "flag: Nigeria", "🇺🇸": "flag: United States", "✅": "check mark button", "❌": "cross mark",
};

function segment(text) {
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
    return [...seg.segment(text)].map((s) => s.segment);
  }
  return Array.from(text);
}

function isEmojiLike(g) {
  return /\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F1E6}-\u{1F1FF}]/u.test(g) || /[\u{1F300}-\u{1FAFF}]/u.test(g);
}

function describe(grapheme, count) {
  const codepoints = Array.from(grapheme).map((ch) => "U+" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"));
  return {
    emoji: grapheme,
    name: NAMES[grapheme] || "emoji sequence",
    codepoints,
    html: Array.from(grapheme).map((ch) => "&#x" + ch.codePointAt(0).toString(16).toUpperCase() + ";").join(""),
    utf8Bytes: Buffer.byteLength(grapheme, "utf8"),
    count,
    jsonEscape: Array.from(grapheme).map((ch) => "\\u" + ch.codePointAt(0).toString(16).padStart(4, "0")).join(""),
  };
}

export function convertEmojiToJson(text) {
  const counts = new Map();
  for (const g of segment(String(text || ""))) {
    if (isEmojiLike(g)) counts.set(g, (counts.get(g) || 0) + 1);
  }
  return [...counts.entries()].map(([g, count]) => describe(g, count));
}

export const commandList = [
  ["emojijson", "Convert emojis in text to JSON (/emojijson 😀🔥)"],
];

export async function registerHandlers(bot) {
  bot.command("emojijson", async (ctx) => {
    const text = String(ctx.payload || "").trim();
    if (!text) { await ctx.reply("Send some emojis after the command: /emojijson 😀🔥🚀"); return; }
    const result = convertEmojiToJson(text);
    if (!result.length) { await ctx.reply("No emojis found in that text. Try /emojijson 😀🔥🚀"); return; }
    const json = JSON.stringify({ input: text.slice(0, 200), emojiCount: result.length, emojis: result }, null, 2);
    const parts = [];
    for (let i = 0; i < json.length; i += 3500) parts.push(json.slice(i, i + 3500));
    for (let i = 0; i < Math.min(parts.length, 3); i += 1) {
      await ctx.reply("<pre>" + escapeHtml(parts[i]) + "</pre>" + (i === 0 ? "\nUse this JSON in your bot, app or CSS." : ""), { parse_mode: "HTML" });
    }
  });

  bot.on("message", async (ctx, next) => {
    const msg = ctx.message;
    if (!msg || msg.text || msg.sticker || msg.document) return next();
  });
}
`,
};

const advancedShortener: TemplateDef = {
  id: "advanced-shortener",
  name: "Advanced Shortener Bot",
  description: "All-in-one Telegram Bot powered template. Deploy now.",
  price: 0,
  category: "Utilities",
  tags: ["url-shortener", "links", "history"],
  origin: "telebot",
  howItWorks: "Shortens any http(s) link with is.gd (custom alias supported) and falls back to TinyURL. /expand follows a short link to reveal its destination, /my links shows your saved history, and /qr sends a QR code for any short URL.",
  commands: [
    { command: "shorten", description: "Shorten a URL (/shorten https://example.com [alias])" },
    { command: "expand", description: "Reveal where a short link goes (/expand https://is.gd/abc)" },
    { command: "mylinks", description: "Show your recently shortened links" },
    { command: "qr", description: "Create a QR code for a URL (/qr https://example.com)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, escapeHtml, getBuffer, getJson, getText, loadStore, normalizeUrl } from "./kit.js";

const store = loadStore("shortener", { users: {} });
store.users = store.users || {};
const ALIAS = /^[A-Za-z0-9_-]{4,20}$/;

async function shorten(url, alias) {
  let isgdUrl = "https://is.gd/create.php?format=json&url=" + encodeURIComponent(url);
  if (alias) isgdUrl += "&shorturl=" + encodeURIComponent(alias);
  try {
    const data = await getJson(isgdUrl, {}, 15000);
    if (data && data.shorturl) return { short: data.shorturl, service: "is.gd" };
    if (data && data.errormessage) throw new Error(data.errormessage);
  } catch (error) {
    if (alias) throw error;
  }
  const short = (await getText("https://tinyurl.com/api-create.php?url=" + encodeURIComponent(url), {}, 15000)).trim();
  if (!/^https?:\/\//i.test(short)) throw new Error("TinyURL did not return a short URL.");
  return { short, service: "TinyURL" };
}

export const commandList = [
  ["shorten", "Shorten a URL (/shorten https://example.com [alias])"],
  ["expand", "Reveal the destination of a short URL"],
  ["mylinks", "Show your recently shortened links"],
  ["qr", "Create a QR code for any URL (/qr https://example.com)"],
];

export async function registerHandlers(bot) {
  bot.command("shorten", async (ctx) => {
    const args = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const url = normalizeUrl(args[0]);
    const alias = args[1] || "";
    if (!url) { await ctx.reply("Usage: /shorten https://example.com [optional-alias]\nThe alias must be 4–20 letters, numbers, dashes or underscores."); return; }
    if (alias && !ALIAS.test(alias)) { await ctx.reply("Alias must be 4–20 characters: letters, numbers, dashes or underscores."); return; }
    await ctx.sendChatAction("typing").catch(() => {});
    try {
      const result = await shorten(url, alias);
      const user = cleanUser(ctx);
      store.users[user.id] = [{ long: url, short: result.short, service: result.service, at: new Date().toISOString() }, ...(store.users[user.id] || [])].slice(0, 25);
      store.save();
      await ctx.reply("<b>Short link ready</b>\n" + escapeHtml(result.short) + "\n\n→ " + escapeHtml(url.slice(0, 200)) + "\nvia " + result.service, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not shorten that link: " + String(error.message || error).slice(0, 150));
    }
  });

  bot.command("expand", async (ctx) => {
    const target = normalizeUrl(String(ctx.payload || "").trim());
    if (!target) { await ctx.reply("Usage: /expand https://is.gd/abc123"); return; }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      let response;
      try {
        response = await fetch(target, { method: "GET", redirect: "follow", headers: { "User-Agent": "TeleBotCreator/1.0" }, signal: controller.signal });
        await response.body?.cancel?.();
      } finally { clearTimeout(timer); }
      const finalUrl = response.url || target;
      await ctx.reply("<b>Destination</b>\n" + escapeHtml(finalUrl) + (response.status ? "\nHTTP " + response.status : ""), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not expand that link. Make sure it is a valid URL reachable by the bot.");
    }
  });

  bot.command("mylinks", async (ctx) => {
    const list = store.users[cleanUser(ctx).id] || [];
    if (!list.length) { await ctx.reply("You have not shortened any links yet. Try /shorten https://example.com"); return; }
    await ctx.reply("<b>Your recent links</b>\n\n" + list.slice(0, 10).map((item, i) => (i + 1) + ". " + escapeHtml(item.short) + "\n   → " + escapeHtml(item.long.slice(0, 80))).join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("qr", async (ctx) => {
    const target = normalizeUrl(String(ctx.payload || "").trim());
    if (!target) { await ctx.reply("Usage: /qr https://example.com"); return; }
    try {
      const image = await getBuffer("https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=16&data=" + encodeURIComponent(target), {}, 15000);
      await ctx.replyWithPhoto({ source: image.buffer, filename: "qr.png" }, { caption: "QR code for " + target.slice(0, 180) });
    } catch (error) {
      await ctx.reply("Could not generate a QR code right now. Try again shortly.");
    }
  });
}
`,
};

export const utilityTemplates: TemplateDef[] = [tempmail, calculator, autoReaction, forwardTagRemover, weather, dictionary, fontChanger, emojiToJson, advancedShortener];
