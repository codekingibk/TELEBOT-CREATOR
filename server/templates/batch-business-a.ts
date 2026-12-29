import type { TemplateDef } from "./types.js";

const allAiPremium: TemplateDef = {
  id: "all-ai-premium",
  name: "All AI premium Model chatbot",
  description: "Chat with premium AI models for smart, context-aware answers.",
  price: 20,
  category: "AI",
  tags: ["ai", "chatbot", "models", "context"],
  origin: "telebot",
  featured: true,
  howItWorks: "A context-aware AI chat assistant. In a private chat, just send a message and the bot answers using your selected model, keeping the last 12 messages as conversation memory. /model lists 7 models (OpenAI, OpenAI Fast, OpenAI Large, Mistral, Llama, Qwen Coder, DeepSeek) with tap buttons; /persona lets you give the AI a custom system prompt; /reset clears your memory; /ask works in any chat or group without storing history. Requests go through TeleBot Creator's built-in AI chain (Pollinations, Qasim fallback) with no API key required.",
  commands: [
    { command: "start", description: "Welcome and current AI settings" },
    { command: "model", description: "Pick an AI model (/model or /model mistral)" },
    { command: "ask", description: "Ask a one-off question in any chat (/ask why is the sky blue?)" },
    { command: "persona", description: "Give the AI a custom persona (/persona You are a pirate) or /persona off" },
    { command: "reset", description: "Clear your conversation memory" },
  ],
  configExtras: { models: ["openai", "openai-fast", "openai-large", "mistral", "llama", "qwen-coder", "deepseek"], defaultModel: "openai", maxHistory: 12 },
  commandsCode: String.raw`import config from "./config.js";
import { aiChat, cleanUser, escapeHtml, loadStore } from "./kit.js";

const store = loadStore("aichat", { users: {} });
store.users = store.users || {};
const MODELS = Array.isArray(config.models) && config.models.length ? config.models : ["openai", "openai-fast", "openai-large", "mistral", "llama", "qwen-coder", "deepseek"];
const MODEL_NOTES = {
  "openai": "Balanced general assistant",
  "openai-fast": "Quick short answers",
  "openai-large": "Deeper reasoning and longer replies",
  "mistral": "Fast open-weight model",
  "llama": "Llama family chat model",
  "qwen-coder": "Programming and technical questions",
  "deepseek": "Reasoning and math",
};

function userRecord(userId) {
  if (!store.users[userId]) {
    store.users[userId] = { model: MODELS.includes(config.defaultModel) ? config.defaultModel : MODELS[0], persona: "", history: [] };
    store.save();
  }
  if (!MODELS.includes(store.users[userId].model)) store.users[userId].model = MODELS[0];
  return store.users[userId];
}

function systemPrompt(record) {
  const base = "You are " + config.botName + ", a helpful AI assistant inside Telegram. Answer clearly and concisely. Formatting: plain text with short paragraphs and simple hyphen lists; no markdown tables, no code fences unless the user asks for code.";
  return record.persona ? base + " Follow this persona/style for every reply: " + record.persona : base;
}

function modelKeyboard(record) {
  const rows = MODELS.map((m) => [{ text: (m === record.model ? "✅ " : "") + m + " — " + (MODEL_NOTES[m] || "AI model"), callback_data: "ai:model:" + m }]);
  rows.push([{ text: "🧹 Reset memory", callback_data: "ai:reset" }]);
  return { inline_keyboard: rows };
}

export const commandList = [
  ["start", "Welcome and current AI settings"],
  ["model", "Pick an AI model (/model or /model mistral)"],
  ["ask", "Ask a one-off question (/ask why is the sky blue?)"],
  ["persona", "Set an AI persona (/persona You are a pirate) or /persona off"],
  ["reset", "Clear your conversation memory"],
];

export async function registerHandlers(bot) {
  async function answer(ctx, text, remember) {
    const record = userRecord(String(ctx.from.id));
    const messages = [{ role: "system", content: systemPrompt(record) }];
    if (remember) {
      record.history = [...(record.history || []).slice(-(Number(config.maxHistory) || 12)), { role: "user", content: text }];
      messages.push(...record.history);
    } else {
      messages.push({ role: "user", content: text });
    }
    await ctx.sendChatAction("typing").catch(() => {});
    try {
      const reply = await aiChat(messages, { model: record.model });
      if (remember) {
        record.history.push({ role: "assistant", content: String(reply).slice(0, 3500) });
        store.save();
      }
      const parts = String(reply).slice(0, 12000);
      for (let i = 0; i < parts.length; i += 3800) {
        await ctx.reply(escapeHtml(parts.slice(i, i + 3800)), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      }
    } catch (error) {
      await ctx.reply("⚠️ " + String(error.message || error).slice(0, 180) + "\nTry /model to switch models, or try again shortly.");
    }
  }

  bot.start(async (ctx) => {
    const record = userRecord(String(ctx.from.id));
    await ctx.reply("🤖 <b>" + escapeHtml(config.botName) + "</b>\n\nCurrent model: <b>" + escapeHtml(record.model) + "</b>\nMemory: " + (record.history || []).length + " messages" + (record.persona ? "\nPersona: " + escapeHtml(record.persona.slice(0, 80)) : "") + "\n\nJust send a message here to chat with context. In groups use /ask.\n\n/model — choose a model\n/persona text — set a custom persona (/persona off clears it)\n/reset — clear conversation memory\n/ask question — one-off question without memory", { parse_mode: "HTML" });
  });

  bot.command("model", async (ctx) => {
    const record = userRecord(String(ctx.from.id));
    const wanted = String(ctx.payload || "").trim().toLowerCase();
    if (wanted) {
      if (!MODELS.includes(wanted)) { await ctx.reply("Unknown model. Available: " + MODELS.join(", ") + "\nSend /model to pick with buttons."); return; }
      record.model = wanted;
      store.save();
      await ctx.reply("✅ Model set to <b>" + escapeHtml(wanted) + "</b> — " + escapeHtml(MODEL_NOTES[wanted] || "AI model") + ".\nYour memory is kept; send /reset to start fresh.", { parse_mode: "HTML" });
      return;
    }
    await ctx.reply("🧠 <b>Choose a model</b>\nCurrent: " + escapeHtml(record.model) + "\nTap one below or send /model &lt;name&gt;.", { parse_mode: "HTML", reply_markup: modelKeyboard(record) });
  });

  bot.action(/^ai:(model|reset)(?::([a-z0-9-]+))?$/, async (ctx) => {
    const kind = ctx.match[1];
    const value = ctx.match[2] || "";
    const record = userRecord(cleanUser(ctx).id);
    if (kind === "reset") {
      record.history = [];
      store.save();
      await ctx.answerCbQuery("Conversation memory cleared.");
      await ctx.editMessageText("🧠 <b>Model</b>\nMemory cleared. Current: " + escapeHtml(record.model), { parse_mode: "HTML", reply_markup: modelKeyboard(record) }).catch(() => {});
      return;
    }
    if (!MODELS.includes(value)) { await ctx.answerCbQuery("That model is not available.", { show_alert: true }); return; }
    record.model = value;
    store.save();
    await ctx.answerCbQuery("Model set to " + value);
    await ctx.editMessageText("🧠 <b>Model</b>\nCurrent: " + escapeHtml(value) + " — " + escapeHtml(MODEL_NOTES[value] || "AI model") + "\nTap another to switch.", { parse_mode: "HTML", reply_markup: modelKeyboard(record) }).catch(() => {});
  });

  bot.command("reset", async (ctx) => {
    const record = userRecord(String(ctx.from.id));
    record.history = [];
    store.save();
    await ctx.reply("🧹 Conversation memory cleared. Send a new message to start fresh.");
  });

  bot.command("persona", async (ctx) => {
    const record = userRecord(String(ctx.from.id));
    const text = String(ctx.payload || "").trim();
    if (!text) { await ctx.reply(record.persona ? "Current persona: " + record.persona + "\n\nSend /persona new instructions to change it, or /persona off to clear it." : "Give the AI a persona or style:\n/persona Reply like a strict computer science teacher\n/persona You are a witty pirate who loves jokes\n\n/persona off clears it."); return; }
    if (/^off$/i.test(text) || /^clear$/i.test(text)) { record.persona = ""; store.save(); await ctx.reply("Persona cleared — back to the default assistant."); return; }
    record.persona = text.slice(0, 300);
    store.save();
    await ctx.reply("✅ Persona saved:\n" + record.persona + "\n\nEvery reply from now on follows it. Your chat memory is kept.");
  });

  bot.command("ask", async (ctx) => {
    const question = String(ctx.payload || "").trim();
    if (!question) { await ctx.reply("Ask a question:\n/ask Explain photosynthesis in two sentences\n/ask Write a Python function to reverse a string"); return; }
    await answer(ctx, question.slice(0, 2000), false);
  });

  bot.on("text", async (ctx, next) => {
    const text = String(ctx.message.text || "").trim();
    if (!text || text.startsWith("/")) return next();
    if (ctx.chat.type !== "private") return next();
    await answer(ctx, text.slice(0, 2000), true);
  });
}
`,
};

const translator: TemplateDef = {
  id: "translator-bot",
  name: "Translator Bot",
  description: "Translate text between dozens of languages instantly.",
  price: 15,
  category: "Utilities",
  tags: ["translate", "languages", "google", "mymemory"],
  origin: "telebot",
  commands: [
    { command: "tr", description: "Translate text (/tr es Hello world, or reply /tr fr)" },
    { command: "langs", description: "List supported language codes" },
  ],
  howItWorks: "Uses Google Translate's public gtx endpoint with automatic source-language detection and falls back to MyMemory when Google is unreachable. Send /tr <language> <text> (for example /tr es Good morning), or reply /tr <language> to any message to translate it. /langs lists 40+ supported language codes. Long text is translated in chunks of up to 1500 characters.",
  configExtras: { defaultTarget: "en" },
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, getJson, getText } from "./kit.js";

const LANGUAGES = {
  en: "English", es: "Spanish", fr: "French", de: "German", it: "Italian", pt: "Portuguese", ru: "Russian", ar: "Arabic",
  hi: "Hindi", bn: "Bengali", id: "Indonesian", ja: "Japanese", ko: "Korean", zh: "Chinese (Simplified)", "zh-CN": "Chinese (Simplified)", "zh-TW": "Chinese (Traditional)",
  tr: "Turkish", nl: "Dutch", pl: "Polish", sv: "Swedish", uk: "Ukrainian", vi: "Vietnamese", yo: "Yoruba", ha: "Hausa", ig: "Igbo", sw: "Swahili",
  fil: "Filipino", el: "Greek", he: "Hebrew", th: "Thai", ms: "Malay", cs: "Czech", ro: "Romanian", hu: "Hungarian", fa: "Persian", ur: "Urdu",
  ta: "Tamil", te: "Telugu", mr: "Marathi", gu: "Gujarati", pa: "Punjabi", my: "Burmese", km: "Khmer", no: "Norwegian", da: "Danish", fi: "Finnish",
  af: "Afrikaans", bg: "Bulgarian", ca: "Catalan", hr: "Croatian", sk: "Slovak", sr: "Serbian", sl: "Slovenian", lt: "Lithuanian", lv: "Latvian", et: "Estonian",
};
const ALIASES = { chinese: "zh-CN", mandarin: "zh-CN", spanish: "es", french: "fr", german: "de", arabic: "ar", hindi: "hi", japanese: "ja", korean: "ko", russian: "ru", portuguese: "pt", italian: "it", turkish: "tr", yoruba: "yo", hausa: "ha", igbo: "ig", swahili: "sw", english: "en", dutch: "nl", polish: "pl", vietnamese: "vi", thai: "th", indonesian: "id", filipino: "fil" };

function normalizeLang(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  const alias = ALIASES[value.toLowerCase()];
  if (alias) return alias;
  if (LANGUAGES[value]) return value;
  const lower = value.toLowerCase();
  if (LANGUAGES[lower]) return lower;
  const base = lower.split("-")[0];
  if (LANGUAGES[base]) return base;
  return /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(value) ? value : "";
}

function langName(code) { return LANGUAGES[code] || code; }

async function translateGoogle(text, target) {
  const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" + encodeURIComponent(target) + "&dt=t&q=" + encodeURIComponent(text);
  const raw = await getText(url, { headers: { "User-Agent": "Mozilla/5.0" } }, 15000);
  const data = JSON.parse(raw);
  if (!Array.isArray(data) || !Array.isArray(data[0])) throw new Error("Unexpected translation response");
  const translated = data[0].map((segment) => (Array.isArray(segment) ? segment[0] : "")).filter(Boolean).join("");
  if (!translated) throw new Error("Empty translation");
  return { translated, detected: typeof data[2] === "string" ? data[2] : "" };
}

async function translateMyMemory(text, target) {
  const data = await getJson("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text.slice(0, 480)) + "&langpair=autodetect|" + encodeURIComponent(target), {}, 15000);
  const translated = data && data.responseData && data.responseData.translatedText;
  if (!translated) throw new Error("Empty translation");
  return { translated: String(translated), detected: data.responseData.detectedLanguage || "" };
}

async function translate(text, target) {
  const chunks = [];
  let rest = String(text);
  while (rest.length > 1400) {
    let cut = rest.lastIndexOf(" ", 1400);
    if (cut < 600) cut = 1400;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) chunks.push(rest);
  const out = [];
  let detected = "";
  for (const chunk of chunks.slice(0, 4)) {
    let result;
    try {
      result = await translateGoogle(chunk, target);
    } catch (error) {
      result = await translateMyMemory(chunk, target);
    }
    if (!detected && result.detected) detected = result.detected;
    out.push(result.translated);
  }
  return { translated: out.join(" "), detected };
}

export const commandList = [
  ["tr", "Translate text: /tr es Hello world (or reply /tr fr to a message)"],
  ["langs", "List supported language codes"],
];

export async function registerHandlers(bot) {
  bot.command("langs", async (ctx) => {
    const entries = Object.entries(LANGUAGES);
    const lines = entries.map(([code, name]) => code + " — " + name);
    const half = Math.ceil(lines.length / 2);
    await ctx.reply("<b>Supported languages</b>\n\n" + escapeHtml(lines.slice(0, half).join("\n")), { parse_mode: "HTML" });
    if (lines.length > half) await ctx.reply(escapeHtml(lines.slice(half).join("\n")), { parse_mode: "HTML" });
    await ctx.reply("Usage: /tr <language> <text>\nExample: /tr es Good morning\nOr reply /tr <language> to any message.");
  });

  bot.command(["tr", "translate"], async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    const replied = ctx.message.reply_to_message && (ctx.message.reply_to_message.text || ctx.message.reply_to_message.caption);
    if (!raw && !replied) {
      await ctx.reply("Translate text like this:\n/tr es Hello world\n/tr fr Good morning\n/tr yo How are you?\n\nOr reply to any message with /tr <language>, e.g. /tr en.\nSee /langs for all codes.");
      return;
    }
    const parts = raw.split(/\s+/);
    const first = parts[0] || "";
    const target = normalizeLang(first);
    let text = "";
    let usedTarget = "";
    if (target && (parts.length > 1 || replied)) {
      usedTarget = target;
      text = replied && parts.length === 1 ? String(replied) : raw.slice(first.length).trim();
    } else if (replied) {
      usedTarget = normalizeLang(config.defaultTarget) || "en";
      text = raw || String(replied);
    } else {
      await ctx.reply("Pick a target language code first: /tr <code> <text>\nExample: /tr es Hello world\nSee /langs for codes.");
      return;
    }
    if (!text) { await ctx.reply("Add the text to translate: /tr " + usedTarget + " Hello world"); return; }
    if (text.length > 4500) text = text.slice(0, 4500);
    await ctx.sendChatAction("typing").catch(() => {});
    try {
      const result = await translate(text, usedTarget);
      const detected = result.detected ? " · detected: " + escapeHtml(result.detected) : "";
      await ctx.reply("<b>Translation</b> → " + escapeHtml(langName(usedTarget)) + " (" + escapeHtml(usedTarget) + ")" + detected + "\n\n" + escapeHtml(result.translated.slice(0, 4000)), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Translation failed right now (" + String(error.message || error).slice(0, 110) + "). Try again in a moment.");
    }
  });
}
`,
};

export const UPI_HANDLES = ["ybl", "ibl", "axl", "okaxis", "oksbi", "okicici", "okhdfcbank", "paytm", "apl", "upi", "airtel", "jio", "fbl", "kotak", "idfcfirst", "indus", "rbl", "yesbank", "barodampay", "cnrb", "unionbank", "pnb", "bob", "payu", "sliceaxis", "naviaxis", "fam", "supermoney", "freo", "mbnk", "waaxis", "waicici", "wasbi", "rmhdfc", "abfspay", "timecosmos"];

const upiReferral: TemplateDef = {
  id: "upi-refer-earn",
  name: "Upi Refer And Earn Bot",
  description: "Earn rewards by referring users through UPI-backed invites.",
  price: 13,
  category: "Referral",
  tags: ["referral", "upi", "withdraw", "ledger"],
  origin: "telebot",
  howItWorks: "A real referral and UPI payout ledger. Each user gets an invite link (/refer → t.me link with ?start=ref_USERID). New users who join through it credit the referrer with the configured rupee bonus instantly and the bot DMs the referrer. /balance shows earnings and referrals; /withdraw <upi-id> <amount> validates the VPA format and bank handle from a 36-handle list, holds the balance and files a payout request for the owner. The owner sends the UPI transfer from their own UPI app and records it with /paid ID UTR (or /reject ID to refund). No bank API or automatic transfer is faked.",
  commands: [
    { command: "start", description: "Register and capture referral invites" },
    { command: "refer", description: "Get your invite link and referral count" },
    { command: "balance", description: "Show your balance and payout history" },
    { command: "withdraw", description: "Request a UPI payout (/withdraw name@bank 100)" },
    { command: "payouts", description: "Owner: list pending payout requests" },
    { command: "paid", description: "Owner: mark paid with UTR (/paid ID UTR)" },
    { command: "reject", description: "Owner: reject and refund a payout (/reject ID)" },
  ],
  configExtras: { referralReward: 10, minWithdraw: 100, currency: "₹", upiHandles: UPI_HANDLES },
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore, ownerOnly } from "./kit.js";

const store = loadStore("upirefer", { users: {}, withdrawals: [], counter: 0 });
store.users = store.users || {};
store.withdrawals = store.withdrawals || [];
const DEFAULT_HANDLES = ${JSON.stringify(UPI_HANDLES)};

function reward() { return Math.max(1, Number(config.referralReward) || 10); }
function minWithdraw() { return Math.max(1, Number(config.minWithdraw) || 100); }
function currency() { return config.currency || "₹"; }
function handles() { const list = Array.isArray(config.upiHandles) && config.upiHandles.length ? config.upiHandles : DEFAULT_HANDLES; return new Set(list.map((h) => String(h).toLowerCase().replace(/^@/, ""))); }
function isOwner(ctx) { return ownerOnly(ctx, config); }

function validateVpa(raw) {
  const vpa = String(raw || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{1,60}@[a-z][a-z0-9]{1,30}$/.test(vpa)) return { valid: false, reason: "UPI ID must look like name@bank (letters, numbers, dots, dashes or underscores before @)." };
  const handle = vpa.split("@")[1];
  if (!handles().has(handle)) return { valid: false, reason: "Unknown UPI handle @" + handle + ". Supported handles include @ybl, @okaxis, @oksbi, @okicici, @okhdfcbank, @paytm, @apl, @upi, @ibl and @axl." };
  return { valid: true, vpa, handle };
}

function ensureUser(from) {
  const id = String(from.id);
  let user = store.users[id];
  let created = false;
  if (!user) {
    user = { id, name: displayName(from), username: from.username || "", balance: 0, referredBy: null, referrals: [], createdAt: new Date().toISOString() };
    store.users[id] = user;
    created = true;
  }
  return { user, created };
}

function link(ctx, userId) {
  const username = (ctx.botInfo && ctx.botInfo.username) || config.botUsername || "your_bot";
  return "https://t.me/" + username + "?start=ref_" + userId;
}

function money(n) { return currency() + String(n); }

export const commandList = [
  ["start", "Register and capture referral invites"],
  ["refer", "Get your invite link and referral count"],
  ["balance", "Show your balance and payout history"],
  ["withdraw", "Request a UPI payout (/withdraw name@bank 100)"],
  ["payouts", "Owner: list pending payout requests"],
  ["paid", "Owner: mark paid with UTR (/paid ID UTR)"],
  ["reject", "Owner: reject and refund a payout (/reject ID)"],
];

export async function registerHandlers(bot) {
  bot.start(async (ctx) => {
    const { user, created } = ensureUser(ctx.from);
    user.name = displayName(ctx.from);
    user.username = ctx.from.username || user.username;
    const payload = String(ctx.payload || "").trim();
    let note = "";
    if (created && payload.startsWith("ref_")) {
      const refId = payload.slice(4).replace(/[^0-9]/g, "");
      const referrer = store.users[refId];
      if (referrer && refId !== user.id && !user.referredBy) {
        user.referredBy = refId;
        referrer.referrals = [...new Set([...(referrer.referrals || []), user.id])];
        referrer.balance = (referrer.balance || 0) + reward();
        note = "\n\n🎁 You joined through " + escapeHtml(referrer.name) + "'s invite. They earned " + money(reward()) + ".";
        bot.telegram.sendMessage(refId, "🎉 <b>New referral!</b>\n" + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " joined with your link.\n+" + money(reward()) + " added. Balance: " + money(referrer.balance), { parse_mode: "HTML" }).catch(() => {});
      }
    }
    store.save();
    await ctx.reply((created ? "👋 <b>Welcome to " + escapeHtml(config.botName) + "!</b>" : "👋 Welcome back, " + escapeHtml(user.name) + "!") + "\n\nEarn " + money(reward()) + " for every new user who joins through your invite link. Cash out to UPI from " + money(minWithdraw()) + ".\n\nYour invite link:\n" + escapeHtml(link(ctx, user.id)) + note + "\n\n/refer — invite link & stats\n/balance — wallet & payouts\n/withdraw name@bank amount — request a UPI payout", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("refer", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    await ctx.reply("<b>Your UPI referral link</b>\n<code>" + escapeHtml(link(ctx, user.id)) + "</code>\n\nReward per new user: <b>" + money(reward()) + "</b>\nJoined through your link: <b>" + (user.referrals || []).length + "</b>\nBalance: <b>" + money(user.balance || 0) + "</b>\nMinimum payout: " + money(minWithdraw()), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("balance", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const mine = store.withdrawals.filter((w) => w.userId === user.id);
    const pending = mine.filter((w) => w.status === "pending").reduce((s, w) => s + w.amount, 0);
    const paid = mine.filter((w) => w.status === "paid").reduce((s, w) => s + w.amount, 0);
    const lines = ["💰 <b>Your wallet</b>", "", "Available balance: <b>" + money(user.balance || 0) + "</b>", "Pending payouts: " + money(pending), "Paid out: " + money(paid), "Referrals: " + (user.referrals || []).length, "Minimum payout: " + money(minWithdraw())];
    if (mine.length) {
      lines.push("", "<b>Recent payout requests</b>");
      mine.slice(-5).reverse().forEach((w) => lines.push("#" + w.id + " · " + money(w.amount) + " · " + w.status + (w.utr ? " · UTR " + escapeHtml(w.utr) : "")));
    }
    lines.push("", "Request a payout: /withdraw yourname@bank " + minWithdraw());
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("withdraw", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    const parts = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const amount = Number(parts[1]);
    if (parts.length < 2) { await ctx.reply("Usage: /withdraw UPI_ID AMOUNT\nExample: /withdraw yourname@ybl " + minWithdraw() + "\n\nYour balance: " + money(user.balance || 0)); return; }
    const checked = validateVpa(parts[0]);
    if (!checked.valid) { await ctx.reply("⚠️ " + checked.reason); return; }
    if (!Number.isInteger(amount) || amount < minWithdraw()) { await ctx.reply("Amount must be a whole number of at least " + money(minWithdraw()) + "."); return; }
    if (amount > (user.balance || 0)) { await ctx.reply("Insufficient balance. You have " + money(user.balance || 0) + ". Invite more people with /refer."); return; }
    const existing = store.withdrawals.find((w) => w.userId === user.id && w.status === "pending");
    if (existing) { await ctx.reply("You already have a pending request #" + existing.id + " for " + money(existing.amount) + ". Wait for the owner to process it."); return; }
    user.balance -= amount;
    store.counter += 1;
    const request = { id: store.counter, userId: user.id, name: user.name, username: user.username, amount, vpa: checked.vpa, handle: checked.handle, status: "pending", utr: "", createdAt: new Date().toISOString(), paidAt: null };
    store.withdrawals.push(request);
    store.save();
    await ctx.reply("✅ <b>Payout request #" + request.id + " submitted</b>\n\nAmount: " + money(amount) + "\nUPI ID: <code>" + escapeHtml(checked.vpa) + "</code>\n\n" + money(amount) + " is on hold until the owner sends the UPI transfer and marks it paid. You will get a DM when it is done.", { parse_mode: "HTML" });
    bot.telegram.sendMessage(config.ownerId, "💸 <b>UPI payout request #" + request.id + "</b>\n" + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " · <code>" + user.id + "</code>\nAmount: <b>" + money(amount) + "</b>\nUPI ID: <code>" + escapeHtml(checked.vpa) + "</code> (@" + escapeHtml(checked.handle) + ")\n\nSend the UPI transfer from your own app, then run:\n/paid " + request.id + " &lt;UTR&gt;\nOr /reject " + request.id + " to refund.", { parse_mode: "HTML" }).catch(() => {});
  });

  bot.command("payouts", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can view payout requests."); return; }
    const pending = store.withdrawals.filter((w) => w.status === "pending");
    if (!pending.length) { await ctx.reply("No pending UPI payout requests."); return; }
    const lines = ["<b>Pending UPI payouts</b>", ""];
    pending.forEach((w) => lines.push("#" + w.id + " — " + escapeHtml(w.name) + " · <code>" + w.userId + "</code> · <b>" + money(w.amount) + "</b> → <code>" + escapeHtml(w.vpa) + "</code> · " + escapeHtml(String(w.createdAt).slice(0, 10))));
    lines.push("", "Send the transfer manually, then /paid ID UTR. /reject ID refunds.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("paid", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can mark payouts as paid."); return; }
    const parts = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const id = Number(String(parts[0] || "").replace(/^#/, ""));
    const utr = (parts[1] || "").slice(0, 40);
    const request = store.withdrawals.find((w) => w.id === id);
    if (!request) { await ctx.reply("No payout request with that ID. See /payouts."); return; }
    if (request.status !== "pending") { await ctx.reply("Request #" + id + " is already " + request.status + "."); return; }
    if (!utr) { await ctx.reply("Include the UPI transaction reference (UTR):\n/paid " + id + " 123456789012"); return; }
    request.status = "paid";
    request.utr = utr;
    request.paidAt = new Date().toISOString();
    store.save();
    await ctx.reply("✅ Payout #" + id + " marked paid — " + money(request.amount) + " to " + request.vpa + " (UTR " + utr + ").");
    bot.telegram.sendMessage(request.userId, "✅ <b>Payout #" + request.id + " paid!</b>\n\n" + money(request.amount) + " was sent to <code>" + escapeHtml(request.vpa) + "</code>.\nUTR: <code>" + escapeHtml(utr) + "</code>", { parse_mode: "HTML" }).catch(() => {});
  });

  bot.command("reject", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can reject payouts."); return; }
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const request = store.withdrawals.find((w) => w.id === id);
    if (!request) { await ctx.reply("No payout request with that ID."); return; }
    if (request.status !== "pending") { await ctx.reply("Request #" + id + " is already " + request.status + "."); return; }
    request.status = "rejected";
    request.resolvedAt = new Date().toISOString();
    const user = store.users[request.userId];
    if (user) user.balance = (user.balance || 0) + request.amount;
    store.save();
    await ctx.reply("Rejected payout #" + id + " and refunded " + money(request.amount) + " to " + request.name + ".");
    bot.telegram.sendMessage(request.userId, "⚠️ Your payout request #" + request.id + " was rejected and " + money(request.amount) + " was refunded to your balance.", {}).catch(() => {});
  });
}
`,
};

const upiReferralNx: TemplateDef = {
  id: "upi-refer-earn-nxcreate",
  name: "Upi refer and earn Bot (nxcreate)",
  description: "Refer friends via UPI and earn rewards automatically.",
  price: 13,
  category: "Referral",
  tags: ["referral", "upi", "daily-bonus", "ledger"],
  origin: "telebot",
  howItWorks: "The nxcreate edition of the UPI referral wallet: a complete ledger with invite links, a daily check-in streak bonus and referral milestones, plus audited UPI payouts. /start ref_USERID credits the referrer and tracks a transaction log; /daily gives a daily bonus that grows to a 7-day streak reward; /refer shows your link, referrals and progress to the next milestone (every 5 referrals pays a bonus); /balance shows everything with recent transactions; /withdraw UPI_ID AMOUNT validates the VPA handle, holds funds and files a request the owner settles manually and records with /paid ID UTR (or /reject ID to refund).",
  commands: [
    { command: "start", description: "Register and capture referral invites" },
    { command: "refer", description: "Invite link, referrals and milestone progress" },
    { command: "daily", description: "Claim your daily bonus (streak grows to day 7)" },
    { command: "balance", description: "Balance, transactions and payout history" },
    { command: "withdraw", description: "Request a UPI payout (/withdraw name@bank 100)" },
    { command: "payouts", description: "Owner: pending payout requests" },
    { command: "paid", description: "Owner: mark paid with UTR (/paid ID UTR)" },
    { command: "reject", description: "Owner: reject and refund (/reject ID)" },
  ],
  configExtras: { referralReward: 15, milestoneEvery: 5, milestoneBonus: 25, dailyBonus: 2, streakDay7Bonus: 10, minWithdraw: 100, currency: "₹", upiHandles: UPI_HANDLES },
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore, ownerOnly } from "./kit.js";

const store = loadStore("upirefernx", { users: {}, withdrawals: [], counter: 0 });
store.users = store.users || {};
store.withdrawals = store.withdrawals || [];
const DEFAULT_HANDLES = ${JSON.stringify(UPI_HANDLES)};

function num(value, fallback) { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : fallback; }
function reward() { return num(config.referralReward, 15); }
function milestoneEvery() { return Math.max(1, Math.floor(num(config.milestoneEvery, 5))); }
function milestoneBonus() { return num(config.milestoneBonus, 25); }
function dailyBonus() { return num(config.dailyBonus, 2); }
function streakBonus() { return num(config.streakDay7Bonus, 10); }
function minWithdraw() { return num(config.minWithdraw, 100); }
function currency() { return config.currency || "₹"; }
function money(n) { return currency() + String(n); }
function handles() { const list = Array.isArray(config.upiHandles) && config.upiHandles.length ? config.upiHandles : DEFAULT_HANDLES; return new Set(list.map((h) => String(h).toLowerCase().replace(/^@/, ""))); }
function isOwner(ctx) { return ownerOnly(ctx, config); }
function today() { return new Date().toISOString().slice(0, 10); }

function validateVpa(raw) {
  const vpa = String(raw || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{1,60}@[a-z][a-z0-9]{1,30}$/.test(vpa)) return { valid: false, reason: "UPI ID must look like name@bank (letters, numbers, dots, dashes or underscores before @)." };
  const handle = vpa.split("@")[1];
  if (!handles().has(handle)) return { valid: false, reason: "Unknown UPI handle @" + handle + ". Try @ybl, @okaxis, @oksbi, @okicici, @okhdfcbank, @paytm, @apl, @upi, @ibl or @axl." };
  return { valid: true, vpa, handle };
}

function ensureUser(from) {
  const id = String(from.id);
  let user = store.users[id];
  let created = false;
  if (!user) {
    user = { id, name: displayName(from), username: from.username || "", balance: 0, referredBy: null, referrals: [], tx: [], streak: 0, lastDaily: "", createdAt: new Date().toISOString() };
    store.users[id] = user;
    created = true;
  }
  if (!Array.isArray(user.tx)) user.tx = [];
  return { user, created };
}

function credit(user, amount, note) {
  user.balance = (user.balance || 0) + amount;
  user.tx = [{ type: "credit", amount, note, at: new Date().toISOString() }, ...(user.tx || [])].slice(0, 40);
}

function debit(user, amount, note) {
  user.balance = (user.balance || 0) - amount;
  user.tx = [{ type: "payout", amount: -amount, note, at: new Date().toISOString() }, ...(user.tx || [])].slice(0, 40);
}

function inviteLink(ctx, userId) {
  const username = (ctx.botInfo && ctx.botInfo.username) || config.botUsername || "your_bot";
  return "https://t.me/" + username + "?start=ref_" + userId;
}

export const commandList = [
  ["start", "Register and capture referral invites"],
  ["refer", "Invite link, referrals and milestone progress"],
  ["daily", "Claim your daily bonus (streak grows to day 7)"],
  ["balance", "Balance, transactions and payout history"],
  ["withdraw", "Request a UPI payout (/withdraw name@bank 100)"],
  ["payouts", "Owner: pending payout requests"],
  ["paid", "Owner: mark paid with UTR (/paid ID UTR)"],
  ["reject", "Owner: reject and refund (/reject ID)"],
];

export async function registerHandlers(bot) {
  bot.start(async (ctx) => {
    const { user, created } = ensureUser(ctx.from);
    user.name = displayName(ctx.from);
    user.username = ctx.from.username || user.username;
    const payload = String(ctx.payload || "").trim();
    let note = "";
    if (created && payload.startsWith("ref_")) {
      const refId = payload.slice(4).replace(/[^0-9]/g, "");
      const referrer = store.users[refId];
      if (referrer && refId !== user.id && !user.referredBy) {
        user.referredBy = refId;
        referrer.referrals = [...new Set([...(referrer.referrals || []), user.id])];
        credit(referrer, reward(), "Referral bonus: " + user.name);
        let milestone = "";
        if (referrer.referrals.length % milestoneEvery() === 0) {
          credit(referrer, milestoneBonus(), "Milestone bonus: " + referrer.referrals.length + " referrals");
          milestone = "\n🏅 Milestone reached (" + referrer.referrals.length + " referrals)! +" + money(milestoneBonus()) + " bonus.";
        }
        note = "\n\n🎁 You joined through " + escapeHtml(referrer.name) + "'s invite link. They earned " + money(reward()) + ".";
        bot.telegram.sendMessage(refId, "🎉 <b>New referral!</b>\n" + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " joined with your link.\n+" + money(reward()) + " added. Balance: " + money(referrer.balance) + milestone, { parse_mode: "HTML" }).catch(() => {});
      }
    }
    store.save();
    await ctx.reply((created ? "👋 <b>Welcome to " + escapeHtml(config.botName) + " (nxcreate)!</b>" : "👋 Welcome back, " + escapeHtml(user.name) + "!") + "\n\nEarn " + money(reward()) + " per referral, " + money(milestoneBonus()) + " every " + milestoneEvery() + " referrals, and a daily check-in bonus.\n\nYour invite link:\n" + escapeHtml(inviteLink(ctx, user.id)) + note + "\n\n/refer — link & milestones\n/daily — claim today's bonus\n/balance — wallet & transactions\n/withdraw name@bank amount — cash out to UPI", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("refer", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const count = (user.referrals || []).length;
    const toNext = milestoneEvery() - (count % milestoneEvery());
    await ctx.reply("<b>Your invite link</b>\n<code>" + escapeHtml(inviteLink(ctx, user.id)) + "</code>\n\nReferrals: <b>" + count + "</b>\nReward per join: " + money(reward()) + "\nNext milestone bonus: " + money(milestoneBonus()) + " in " + toNext + " more referral" + (toNext === 1 ? "" : "s") + "\nBalance: <b>" + money(user.balance || 0) + "</b>", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("daily", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    const day = today();
    if (user.lastDaily === day) { await ctx.reply("You already claimed today's bonus. Come back tomorrow! 🔥 Streak: " + (user.streak || 0) + " day" + (user.streak === 1 ? "" : "s") + "."); return; }
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    user.streak = user.lastDaily === yesterday ? (user.streak || 0) + 1 : 1;
    user.lastDaily = day;
    const base = dailyBonus();
    const seventh = user.streak % 7 === 0;
    const bonus = base + (seventh ? streakBonus() : 0);
    credit(user, bonus, "Daily check-in day " + user.streak + (seventh ? " (+7-day streak bonus)" : ""));
    store.save();
    const nextIn = Math.max(0, 6 - (((user.streak - 1) % 7)));
    await ctx.reply("✅ <b>Daily bonus claimed!</b>\n\n+" + money(bonus) + (seventh ? " (includes 7-day streak bonus " + money(streakBonus()) + ")" : "") + "\nStreak: " + user.streak + " day" + (user.streak === 1 ? "" : "s") + "\nBalance: " + money(user.balance) + (nextIn ? "\nNext streak bonus in " + nextIn + " day" + (nextIn === 1 ? "" : "s") + "." : "\nStreak bonus paid — a new 7-day cycle starts tomorrow."), { parse_mode: "HTML" });
  });

  bot.command("balance", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const mine = store.withdrawals.filter((w) => w.userId === user.id);
    const pending = mine.filter((w) => w.status === "pending").reduce((s, w) => s + w.amount, 0);
    const paid = mine.filter((w) => w.status === "paid").reduce((s, w) => s + w.amount, 0);
    const lines = ["💰 <b>Your wallet</b>", "", "Available: <b>" + money(user.balance || 0) + "</b>", "Pending payouts: " + money(pending), "Paid out: " + money(paid), "Referrals: " + (user.referrals || []).length + " · Daily streak: " + (user.streak || 0), "Minimum payout: " + money(minWithdraw())];
    if ((user.tx || []).length) {
      lines.push("", "<b>Recent transactions</b>");
      user.tx.slice(0, 8).forEach((t) => lines.push((t.amount >= 0 ? "+" : "") + money(t.amount) + " · " + escapeHtml(t.note) + " · " + escapeHtml(String(t.at).slice(0, 10))));
    }
    lines.push("", "Cash out: /withdraw yourname@bank " + minWithdraw());
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("withdraw", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    const parts = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const amount = Number(parts[1]);
    if (parts.length < 2) { await ctx.reply("Usage: /withdraw UPI_ID AMOUNT\nExample: /withdraw yourname@ybl " + minWithdraw() + "\n\nYour balance: " + money(user.balance || 0)); return; }
    const checked = validateVpa(parts[0]);
    if (!checked.valid) { await ctx.reply("⚠️ " + checked.reason); return; }
    if (!Number.isInteger(amount) || amount < minWithdraw()) { await ctx.reply("Amount must be a whole number of at least " + money(minWithdraw()) + "."); return; }
    if (amount > (user.balance || 0)) { await ctx.reply("Insufficient balance. You have " + money(user.balance || 0) + ". Invite friends with /refer or claim /daily."); return; }
    if (store.withdrawals.some((w) => w.userId === user.id && w.status === "pending")) { await ctx.reply("You already have a pending payout request. Wait for the owner to process it."); return; }
    debit(user, amount, "Payout request");
    store.counter += 1;
    const request = { id: store.counter, userId: user.id, name: user.name, username: user.username, amount, vpa: checked.vpa, handle: checked.handle, status: "pending", utr: "", createdAt: new Date().toISOString(), paidAt: null };
    store.withdrawals.push(request);
    store.save();
    await ctx.reply("✅ <b>Payout request #" + request.id + " submitted</b>\n\nAmount: " + money(amount) + "\nUPI ID: <code>" + escapeHtml(checked.vpa) + "</code>\n\nThe amount is held. The owner will send the UPI transfer and mark it paid; you will get a DM with the UTR.", { parse_mode: "HTML" });
    bot.telegram.sendMessage(config.ownerId, "💸 <b>UPI payout request #" + request.id + " (nxcreate)</b>\n" + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " · <code>" + user.id + "</code>\nAmount: <b>" + money(amount) + "</b>\nUPI ID: <code>" + escapeHtml(checked.vpa) + "</code> (@" + escapeHtml(checked.handle) + ")\n\nSend the transfer manually, then /paid " + request.id + " &lt;UTR&gt; or /reject " + request.id + ".", { parse_mode: "HTML" }).catch(() => {});
  });

  bot.command("payouts", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can view payout requests."); return; }
    const pending = store.withdrawals.filter((w) => w.status === "pending");
    if (!pending.length) { await ctx.reply("No pending UPI payout requests."); return; }
    const lines = ["<b>Pending UPI payouts</b>", ""];
    pending.forEach((w) => lines.push("#" + w.id + " — " + escapeHtml(w.name) + " · <code>" + w.userId + "</code> · <b>" + money(w.amount) + "</b> → <code>" + escapeHtml(w.vpa) + "</code> · " + escapeHtml(String(w.createdAt).slice(0, 10))));
    lines.push("", "Send the transfer, then /paid ID UTR. /reject ID refunds.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("paid", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can mark payouts as paid."); return; }
    const parts = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const id = Number(String(parts[0] || "").replace(/^#/, ""));
    const utr = (parts[1] || "").slice(0, 40);
    const request = store.withdrawals.find((w) => w.id === id);
    if (!request) { await ctx.reply("No payout request with that ID. See /payouts."); return; }
    if (request.status !== "pending") { await ctx.reply("Request #" + id + " is already " + request.status + "."); return; }
    if (!utr) { await ctx.reply("Include the UPI transaction reference (UTR):\n/paid " + id + " 123456789012"); return; }
    request.status = "paid";
    request.utr = utr;
    request.paidAt = new Date().toISOString();
    store.save();
    await ctx.reply("✅ Payout #" + id + " marked paid — " + money(request.amount) + " to " + request.vpa + " (UTR " + utr + ").");
    bot.telegram.sendMessage(request.userId, "✅ <b>Payout #" + request.id + " paid!</b>\n\n" + money(request.amount) + " was sent to <code>" + escapeHtml(request.vpa) + "</code>.\nUTR: <code>" + escapeHtml(utr) + "</code>", { parse_mode: "HTML" }).catch(() => {});
  });

  bot.command("reject", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can reject payouts."); return; }
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const request = store.withdrawals.find((w) => w.id === id);
    if (!request) { await ctx.reply("No payout request with that ID."); return; }
    if (request.status !== "pending") { await ctx.reply("Request #" + id + " is already " + request.status + "."); return; }
    request.status = "rejected";
    request.resolvedAt = new Date().toISOString();
    const user = store.users[request.userId];
    if (user) credit(user, request.amount, "Refund for rejected payout #" + request.id);
    store.save();
    await ctx.reply("Rejected payout #" + id + " and refunded " + money(request.amount) + " to " + request.name + ".");
    bot.telegram.sendMessage(request.userId, "⚠️ Your payout request #" + request.id + " was rejected and " + money(request.amount) + " was refunded to your balance.", {}).catch(() => {});
  });
}
`,
};

export const businessATemplates: TemplateDef[] = [allAiPremium, translator, upiReferral, upiReferralNx];
