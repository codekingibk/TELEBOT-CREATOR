import type { TemplateDef } from "./types.js";

const channelAutoApprove: TemplateDef = {
  id: "channel-auto-approve",
  name: "Channel Auto Approves Bot",
  description: "Automatically approves new members in your channel or group.",
  price: 0,
  category: "Channels",
  tags: ["channel", "join-request", "auto-approve"],
  origin: "telebot",
  featured: true,
  howItWorks: "Make this bot an admin in your channel or group with 'Invite users via link' permission (join requests must be enabled in the chat's invite link settings). As owner, run /setchannel @yourchannel (or forward a message from the chat), then /autoapprove on. Every new join request is approved instantly through Telegram's approveChatJoinRequest API, and the bot optionally DMs the new member your welcome text with a button back to the chat. /channels lists configured chats, /stats shows approval counts, /setwelcome sets the DM text ({name} and {chat} are replaced).",
  commands: [
    { command: "start", description: "Show setup status and instructions" },
    { command: "setchannel", description: "Owner: watch a channel/group for join requests (/setchannel @name or forward a post)" },
    { command: "removechannel", description: "Owner: stop auto-approving a chat (/removechannel @name)" },
    { command: "channels", description: "Owner: list watched chats and approval counts" },
    { command: "autoapprove", description: "Owner: turn auto approval on or off (/autoapprove on|off)" },
    { command: "setwelcome", description: "Owner: DM sent after approval (/setwelcome Welcome {name}!)" },
    { command: "stats", description: "Owner: approval statistics" },
  ],
  configExtras: { autoApproveEnabled: true, welcomeMessage: "Welcome {name}! You have been approved to join {chat}." },
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, loadStore, ownerOnly } from "./kit.js";

const store = loadStore("autoapprove", { enabled: config.autoApproveEnabled !== false, chats: {}, log: [] });
store.chats = store.chats || {};
store.log = store.log || [];
if (typeof store.enabled !== "boolean") store.enabled = config.autoApproveEnabled !== false;
if (!store.welcome) store.welcome = config.welcomeMessage || "";

function isOwner(ctx) { return ownerOnly(ctx, config); }

function chatFromForward(msg) {
  if (!msg) return null;
  if (msg.forward_from_chat) return msg.forward_from_chat;
  if (msg.forward_origin && msg.forward_origin.type === "channel" && msg.forward_origin.chat) return msg.forward_origin.chat;
  return null;
}

async function resolveChat(ctx, input) {
  const fromForward = chatFromForward(ctx.message && ctx.message.reply_to_message);
  if (fromForward) return fromForward;
  const raw = String(input || "").trim();
  if (!raw) return null;
  const target = /^-?\d+$/.test(raw) ? Number(raw) : raw.startsWith("@") ? raw : "@" + raw;
  try {
    return await ctx.telegram.getChat(target);
  } catch (error) {
    return null;
  }
}

function chatKey(chat) { return String(chat.id); }

function chatLine(key, info) {
  return "• <b>" + escapeHtml(info.title || key) + "</b>" + (info.username ? " (@" + escapeHtml(info.username) + ")" : "") + "\n  ID <code>" + key + "</code> · approvals: " + (info.approvals || 0) + (info.pending || 0 ? " · pending: " + info.pending : "");
}

export const commandList = [
  ["start", "Show setup status and instructions"],
  ["setchannel", "Owner: watch a chat for join requests (/setchannel @channel or forward a post)"],
  ["removechannel", "Owner: stop watching a chat (/removechannel @channel)"],
  ["channels", "Owner: list watched chats"],
  ["autoapprove", "Owner: auto approval on/off (/autoapprove on|off)"],
  ["setwelcome", "Owner: set welcome DM (/setwelcome text with {name} and {chat})"],
  ["stats", "Owner: approval statistics"],
];

export async function registerHandlers(bot) {
  bot.command("setchannel", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can configure channels."); return; }
    const chat = await resolveChat(ctx, ctx.payload);
    if (!chat) {
      await ctx.reply("Send /setchannel @yourchannel, /setchannel -1001234567890, or forward any message from the channel/group with /setchannel as a reply.\n\nMake sure I am an admin there with permission to invite users and that join requests are enabled on the invite link.");
      return;
    }
    if (chat.type === "private") { await ctx.reply("That is a private chat. Add me to a channel or supergroup and make me an admin with invite permission."); return; }
    const key = chatKey(chat);
    const existing = store.chats[key] || { approvals: 0, pending: 0, addedAt: new Date().toISOString() };
    store.chats[key] = { ...existing, id: key, title: chat.title || "Chat", username: chat.username || "", type: chat.type, autoApprove: existing.autoApprove !== false };
    store.save();
    await ctx.reply("✅ Watching <b>" + escapeHtml(chat.title || key) + "</b> (<code>" + key + "</code>).\nJoin requests will be " + (store.enabled && store.chats[key].autoApprove ? "approved automatically" : "held (auto approval is OFF — send /autoapprove on)") + ".", { parse_mode: "HTML" });
  });

  bot.command("removechannel", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can change channels."); return; }
    const chat = await resolveChat(ctx, ctx.payload);
    const raw = String(ctx.payload || "").trim();
    let key = chat ? chatKey(chat) : (/^-?\d+$/.test(raw) ? raw : "");
    if (!key && raw) {
      const found = Object.values(store.chats).find((c) => (c.username || "").toLowerCase() === raw.replace(/^@/, "").toLowerCase());
      if (found) key = found.id;
    }
    if (!key || !store.chats[key]) { await ctx.reply("That chat is not in my watch list. See /channels."); return; }
    const title = store.chats[key].title;
    delete store.chats[key];
    store.save();
    await ctx.reply("Stopped watching " + (title || key) + ".");
  });

  bot.command("channels", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can view channels. Send /start to learn how to add me to a channel."); return; }
    const entries = Object.entries(store.chats);
    if (!entries.length) { await ctx.reply("No chats configured yet. Add one with /setchannel @channel."); return; }
    await ctx.reply("<b>Watched chats</b> — auto approval globally " + (store.enabled ? "ON" : "OFF") + "\n\n" + entries.map(([key, info]) => chatLine(key, info)).join("\n\n"), { parse_mode: "HTML" });
  });

  bot.command("autoapprove", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can toggle auto approval."); return; }
    const sub = String(ctx.payload || "").trim().toLowerCase();
    if (sub === "on" || sub === "off") store.enabled = sub === "on";
    store.save();
    await ctx.reply("Auto approval is " + (store.enabled ? "ON — new join requests in watched chats will be approved instantly." : "OFF — new join requests will be left pending.") + "\nSend /autoapprove on|off to change it.");
  });

  bot.command("setwelcome", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can set the welcome message."); return; }
    const text = String(ctx.payload || "").trim();
    if (!text && !/^\/setwelcome/i.test(text)) {
      store.welcome = "";
      store.save();
      await ctx.reply("Welcome DM cleared. Approved members will not receive a DM (they still see Telegram's approval notice).");
      return;
    }
    if (text.length > 900) { await ctx.reply("Keep the welcome message under 900 characters."); return; }
    store.welcome = text;
    store.save();
    await ctx.reply("Welcome DM saved. Use {name} and {chat} as placeholders.\n\nPreview:\n" + text.replace(/\{name\}/g, "Ada").replace(/\{chat\}/g, "My Channel"));
  });

  bot.command("stats", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can view stats."); return; }
    const total = Object.values(store.chats).reduce((sum, c) => sum + (c.approvals || 0), 0);
    const lines = ["<b>Auto Approve stats</b>", "", "Watched chats: " + Object.keys(store.chats).length, "Total approved: " + total, "Global switch: " + (store.enabled ? "ON" : "OFF"), "", "Recent approvals:"];
    const recent = store.log.slice(-10).reverse();
    if (!recent.length) lines.push("None yet.");
    for (const item of recent) lines.push("• " + escapeHtml(item.name || "User") + " → " + escapeHtml(item.chatTitle || item.chatId) + " · " + escapeHtml(String(item.at).slice(0, 16).replace("T", " ")));
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.on("chat_join_request", async (ctx) => {
    const request = ctx.chatJoinRequest;
    if (!request) return;
    const chatId = String(request.chat.id);
    const info = store.chats[chatId];
    if (!store.enabled || !info || info.autoApprove === false) return;
    try {
      await ctx.telegram.approveChatJoinRequest(request.chat.id, request.from.id);
    } catch (error) {
      await bot.telegram.sendMessage(config.ownerId, "⚠️ Could not approve join request in " + escapeHtml(info.title || chatId) + ": " + escapeHtml(String(error.message || error).slice(0, 140)) + "\nCheck that I am an admin with 'Invite users via link' permission.", { parse_mode: "HTML" }).catch(() => {});
      return;
    }
    info.approvals = (info.approvals || 0) + 1;
    const name = [request.from.first_name, request.from.last_name].filter(Boolean).join(" ") || request.from.username || "New member";
    store.log = [...store.log, { userId: String(request.from.id), name, chatId, chatTitle: info.title, at: new Date().toISOString() }].slice(-200);
    store.save();
    const welcome = (store.welcome || "").replace(/\{name\}/g, name).replace(/\{chat\}/g, info.title || "the chat");
    if (welcome) {
      const extra = { parse_mode: "HTML" };
      if (info.username) extra.reply_markup = { inline_keyboard: [[{ text: "Open " + info.title, url: "https://t.me/" + info.username }]] };
      try {
        await bot.telegram.sendMessage(request.from.id, welcome, extra);
      } catch (error) {
        // The user may not have started the bot or restricted DMs.
      }
    }
  });

  bot.start(async (ctx) => {
    if (isOwner(ctx)) {
      await ctx.reply("<b>Channel Auto Approves Bot</b>\n\nAuto approval: " + (store.enabled ? "ON" : "OFF") + "\nWatched chats: " + Object.keys(store.chats).length + "\n\n<b>Commands</b>\n/setchannel @channel — start watching a chat\n/channels — list watched chats\n/autoapprove on|off — toggle\n/setwelcome text — welcome DM with {name} and {chat}\n/stats — approval stats\n/removechannel @channel — stop watching\n\nAdd me to your channel/group as admin with invite permission and enable join requests on your invite link.", { parse_mode: "HTML" });
      return;
    }
    await ctx.reply("👋 I automatically approve join requests for the chats my owner configures. Just open the invite link for the channel or group you were invited to — once you request to join, I approve you instantly.");
  });
}
`,
};

const messageWhisper: TemplateDef = {
  id: "message-whisper-inline",
  name: "Message Whisper inline Bot",
  description: "Send private whisper messages inline inside group chats.",
  price: 5,
  category: "Group Tools",
  tags: ["whisper", "inline", "privacy"],
  origin: "telebot",
  howItWorks: "Enable inline mode for your bot once in @BotFather (/setinline). In any group, type @yourbot whisper @username your secret message — the bot posts a locked card with an Open button. Only the matching @username (or numeric user ID) can open it: tapping the button shows the text in a private alert just for them, and everyone else gets 'This whisper is not for you'. You can also send /whisper @username message in a chat, or privately in DM and share the resulting button. Whispers are stored for 24 hours and then expire.",
  commands: [
    { command: "whisper", description: "Create a whisper card in the current chat (/whisper @user secret text)" },
    { command: "whisperhelp", description: "How to send whisper messages inline" },
    { command: "mywhispers", description: "List whispers you created recently" },
  ],
  readmeExtra: "## Inline mode setup\n\nOpen @BotFather → /setinline → pick this bot → enter a placeholder such as \"Whisper: whisper @user message\". Then in any group type `@yourbot whisper @friend secret text` and tap the result to post the locked whisper card.",
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore } from "./kit.js";

const store = loadStore("whispers", { items: {}, byUser: {} });
store.items = store.items || {};
store.byUser = store.byUser || {};
const TTL_MS = 24 * 60 * 60 * 1000;

function prune() {
  const now = Date.now();
  let changed = false;
  for (const [id, item] of Object.entries(store.items)) {
    if (now - item.createdAt > TTL_MS) { delete store.items[id]; changed = true; }
  }
  if (changed) store.save();
}

function newId() {
  for (let i = 0; i < 20; i += 1) {
    const id = Math.random().toString(36).slice(2, 10);
    if (!store.items[id]) return id;
  }
  return Date.now().toString(36).slice(-8);
}

function parseWhisper(text) {
  const raw = String(text || "").trim().replace(/^whisper\s+/i, "");
  const match = raw.match(/^(@[A-Za-z0-9_]{3,32}|\d{5,15})\s+([\s\S]{1,600})$/);
  if (!match) return null;
  const target = match[1];
  return {
    targetUsername: target.startsWith("@") ? target.slice(1).toLowerCase() : "",
    targetId: target.startsWith("@") ? "" : target,
    targetLabel: target,
    text: match[2].trim(),
  };
}

function createWhisper(from, parsed) {
  const id = newId();
  const item = {
    id,
    fromId: String(from.id),
    fromName: displayName(from),
    fromUsername: from.username || "",
    targetUsername: parsed.targetUsername,
    targetId: parsed.targetId,
    targetLabel: parsed.targetLabel,
    text: parsed.text,
    createdAt: Date.now(),
  };
  store.items[id] = item;
  store.byUser[item.fromId] = [id, ...(store.byUser[item.fromId] || []).filter((x) => x !== id)].slice(0, 30);
  const ids = Object.keys(store.items);
  if (ids.length > 3000) {
    ids.sort((a, b) => store.items[a].createdAt - store.items[b].createdAt);
    for (const old of ids.slice(0, ids.length - 3000)) delete store.items[old];
  }
  store.save();
  return item;
}

function cardText(item) {
  return "🔒 <b>Private whisper</b>\n\n<b>To:</b> " + escapeHtml(item.targetLabel) + "\n<b>From:</b> " + escapeHtml(item.fromName) + (item.fromUsername ? " (@" + escapeHtml(item.fromUsername) + ")" : "") + "\n\nOnly " + escapeHtml(item.targetLabel) + " can open this whisper. Tap the button below.";
}

function cardKeyboard(item) {
  return { inline_keyboard: [[{ text: "🔓 Open whisper (for " + item.targetLabel + " only)", callback_data: "whisper:open:" + item.id }]] };
}

function isRecipient(item, user) {
  if (item.targetId && String(user.id) === String(item.targetId)) return true;
  if (item.targetUsername && user.username && user.username.toLowerCase() === item.targetUsername) return true;
  return false;
}

async function shareWhisper(ctx, raw) {
  const parsed = parseWhisper(raw);
  if (!parsed) {
    await ctx.reply("Format:\n/whisper @username your secret message\nor\n/whisper 123456789 your secret message\n\nFor groups, you can also use me inline: type @yourbot whisper @username message and pick the result.");
    return;
  }
  const item = createWhisper(ctx.from, parsed);
  await ctx.reply(cardText(item), { parse_mode: "HTML", reply_markup: cardKeyboard(item), link_preview_options: { is_disabled: true } });
}

export const commandList = [
  ["whisper", "Create a whisper card in this chat (/whisper @user secret message)"],
  ["whisperhelp", "How to send private whispers inline"],
  ["mywhispers", "List whispers you created recently"],
];

export async function registerHandlers(bot) {
  bot.command("whisperhelp", async (ctx) => {
    const username = (ctx.botInfo && ctx.botInfo.username) || config.botUsername || "yourbot";
    await ctx.reply("<b>Message Whisper — how it works</b>\n\n1. Enable inline mode in @BotFather → /setinline (placeholder: \"Whisper: whisper @user message\").\n2. In any group type:\n<code>@" + escapeHtml(username) + " whisper @friend your secret text</code>\n3. Pick the result to post a locked whisper card.\n4. Only @friend can tap Open and see the message; everyone else is refused.\n\nYou can also send /whisper @friend your text here in a chat, or in private and the card will appear where you send it.", { parse_mode: "HTML" });
  });

  bot.command("whisper", async (ctx) => {
    await shareWhisper(ctx, ctx.payload);
  });

  bot.command("mywhispers", async (ctx) => {
    prune();
    const user = cleanUser(ctx);
    const items = (store.byUser[user.id] || []).map((id) => store.items[id]).filter(Boolean).slice(0, 10);
    if (!items.length) { await ctx.reply("You have not created any whispers in the last 24 hours. Try /whisper @friend hello!"); return; }
    const lines = ["<b>Your recent whispers</b>", ""];
    items.forEach((item, i) => lines.push((i + 1) + ". To " + escapeHtml(item.targetLabel) + " — \"" + escapeHtml(item.text.slice(0, 60)) + (item.text.length > 60 ? "…" : "") + "\" (" + Math.max(1, Math.round((TTL_MS - (Date.now() - item.createdAt)) / 3600000)) + "h left)"));
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.on("inline_query", async (ctx) => {
    prune();
    const parsed = parseWhisper(ctx.inlineQuery.query);
    if (!parsed) {
      await ctx.answerInlineQuery([], {
        cache_time: 0,
        switch_pm_text: "Type: whisper @user your secret message",
        switch_pm_parameter: "help",
      });
      return;
    }
    const item = createWhisper(ctx.inlineQuery.from, parsed);
    await ctx.answerInlineQuery([
      {
        type: "article",
        id: item.id,
        title: "🔒 Whisper to " + item.targetLabel,
        description: "Only " + item.targetLabel + " can open this message",
        input_message_content: {
          message_text: cardText(item),
          parse_mode: "HTML",
          link_preview_options: { is_disabled: true },
        },
        reply_markup: cardKeyboard(item),
      },
    ], { cache_time: 0, is_personal: true });
  });

  bot.action(/^whisper:open:([a-z0-9]+)$/i, async (ctx) => {
    prune();
    const id = ctx.match[1];
    const item = store.items[id];
    if (!item) {
      await ctx.answerCbQuery("This whisper expired or was deleted.", { show_alert: true });
      return;
    }
    const user = cleanUser(ctx);
    if (!isRecipient(item, user)) {
      await ctx.answerCbQuery("🔒 This whisper is for " + item.targetLabel + " only.", { show_alert: true });
      return;
    }
    const alertText = "🔒 From " + item.fromName + ":\n\n" + item.text;
    if (alertText.length <= 200) {
      await ctx.answerCbQuery(alertText, { show_alert: true });
    } else {
      try {
        await ctx.telegram.sendMessage(user.id, "🔒 <b>Whisper from " + escapeHtml(item.fromName) + "</b>\n\n" + escapeHtml(item.text), { parse_mode: "HTML" });
        await ctx.answerCbQuery("🔒 Whisper opened — full text sent to your private chat with me.", { show_alert: true });
      } catch (error) {
        await ctx.answerCbQuery("Could not DM you. Start my bot privately, then tap again.", { show_alert: true });
      }
    }
  });
}
`,
};

const starReferral: TemplateDef = {
  id: "telegram-star-refer",
  name: "Telegram Star Refer And Earn Bot",
  description: "Earn Telegram Stars by referring friends to the bot.",
  price: 3,
  category: "Referral",
  tags: ["referral", "stars", "rewards", "ledger"],
  origin: "telebot",
  howItWorks: "A complete referral ledger stored on your runner. Every user gets a personal invite link (/refer → t.me link with ?start=ref_USERID). When a new user joins through it, the referrer instantly earns the configured bonus points and gets a DM notification. /balance shows points and referrals; /leaderboard ranks referrers; /withdraw AMOUNT creates a payout request and holds the points. Telegram does not let bots transfer Stars programmatically, so the owner fulfills requests manually with Telegram Stars and records them with /paid ID (or /reject ID to refund the points).",
  commands: [
    { command: "start", description: "Register and capture referral invites" },
    { command: "refer", description: "Get your personal invite link and stats" },
    { command: "balance", description: "Show your points and referral count" },
    { command: "leaderboard", description: "Top referrers" },
    { command: "withdraw", description: "Request a Stars payout (/withdraw 50)" },
    { command: "withdrawals", description: "Owner: list pending payout requests" },
    { command: "paid", description: "Owner: mark a payout as sent (/paid ID)" },
    { command: "reject", description: "Owner: reject a payout and refund points (/reject ID)" },
  ],
  configExtras: { referralReward: 5, minWithdraw: 50, currencyName: "points" },
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore, ownerOnly } from "./kit.js";

const store = loadStore("referrals", { users: {}, withdrawals: [], counter: 0 });
store.users = store.users || {};
store.withdrawals = store.withdrawals || [];

function reward() { return Math.max(1, Number(config.referralReward) || 5); }
function minWithdraw() { return Math.max(1, Number(config.minWithdraw) || 50); }
function pointsName() { return config.currencyName || "points"; }
function isOwner(ctx) { return ownerOnly(ctx, config); }

function ensureUser(from) {
  const id = String(from.id);
  let user = store.users[id];
  let created = false;
  if (!user) {
    user = { id, name: displayName(from), username: from.username || "", points: 0, referredBy: null, referrals: [], createdAt: new Date().toISOString() };
    store.users[id] = user;
    created = true;
  }
  return { user, created };
}

function referralLink(ctx, userId) {
  const username = (ctx.botInfo && ctx.botInfo.username) || config.botUsername || "your_bot";
  return "https://t.me/" + username + "?start=ref_" + userId;
}

function topReferrers(limit = 10) {
  return Object.values(store.users).filter((u) => (u.referrals || []).length > 0).sort((a, b) => b.referrals.length - a.referrals.length).slice(0, limit);
}

export const commandList = [
  ["start", "Register and capture referral invites"],
  ["refer", "Get your personal invite link and stats"],
  ["balance", "Show your points and referral count"],
  ["leaderboard", "Top referrers"],
  ["withdraw", "Request a Stars payout (/withdraw 50)"],
  ["withdrawals", "Owner: list pending payout requests"],
  ["paid", "Owner: mark a payout as sent (/paid ID)"],
  ["reject", "Owner: reject a payout and refund points (/reject ID)"],
];

export async function registerHandlers(bot) {
  bot.start(async (ctx) => {
    const { user, created } = ensureUser(ctx.from);
    user.name = displayName(ctx.from);
    user.username = ctx.from.username || user.username;
    const payload = String(ctx.payload || "").trim();
    let extraNote = "";
    if (created && payload.startsWith("ref_")) {
      const referrerId = payload.slice(4).replace(/[^0-9]/g, "");
      const referrer = store.users[referrerId];
      if (referrer && referrerId !== user.id && !user.referredBy) {
        user.referredBy = referrerId;
        referrer.referrals = [...new Set([...(referrer.referrals || []), user.id])];
        referrer.points = (referrer.points || 0) + reward();
        extraNote = "\n\n🎁 You joined through " + escapeHtml(referrer.name) + "'s invite link. They earned " + reward() + " " + pointsName() + "!";
        bot.telegram.sendMessage(referrerId, "🎉 <b>New referral!</b>\n" + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " joined using your link.\n+" + reward() + " " + pointsName() + " added. Balance: " + referrer.points + " " + pointsName() + ".", { parse_mode: "HTML" }).catch(() => {});
      }
    }
    store.save();
    const lines = [
      created ? "👋 <b>Welcome to " + escapeHtml(config.botName) + "!</b>" : "👋 <b>Welcome back, " + escapeHtml(user.name) + "!</b>",
      "",
      "Invite friends and earn " + pointsName() + " you can cash out as Telegram Stars.",
      "• Earn <b>" + reward() + " " + pointsName() + "</b> per new user who joins through your link.",
      "• Cash out from <b>" + minWithdraw() + " " + pointsName() + "</b> with /withdraw.",
      "",
      "Your personal link:",
      escapeHtml(referralLink(ctx, user.id)),
      "",
      "/refer — stats · /balance — wallet · /withdraw — cash out · /leaderboard — top referrers",
    ];
    await ctx.reply(lines.join("\n") + extraNote, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("refer", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const link = referralLink(ctx, user.id);
    await ctx.reply("<b>Your referral link</b>\n<code>" + escapeHtml(link) + "</code>\n\nShare it anywhere. You earn <b>" + reward() + " " + pointsName() + "</b> for every new user who starts the bot through it.\n\nJoined so far: <b>" + (user.referrals || []).length + "</b>\nBalance: <b>" + (user.points || 0) + " " + pointsName() + "</b>", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("balance", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const pending = store.withdrawals.filter((w) => w.userId === user.id && w.status === "pending").reduce((sum, w) => sum + w.amount, 0);
    const paid = store.withdrawals.filter((w) => w.userId === user.id && w.status === "paid").reduce((sum, w) => sum + w.amount, 0);
    await ctx.reply("💰 <b>Your wallet</b>\n\nAvailable: <b>" + (user.points || 0) + " " + pointsName() + "</b>\nPending payouts: " + pending + " " + pointsName() + "\nPaid out: " + paid + " " + pointsName() + "\nReferrals: " + (user.referrals || []).length + "\nMinimum withdrawal: " + minWithdraw() + " " + pointsName(), { parse_mode: "HTML" });
  });

  bot.command("leaderboard", async (ctx) => {
    const top = topReferrers(10);
    if (!top.length) { await ctx.reply("No referrals yet — be the first! Send /refer to get your link."); return; }
    const lines = ["🏆 <b>Top referrers</b>", ""];
    top.forEach((u, i) => lines.push((i + 1) + ". " + escapeHtml(u.name) + (i === 0 ? " 👑" : "") + " — " + u.referrals.length + " referrals"));
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("withdraw", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    const amount = Number(String(ctx.payload || "").trim());
    if (!Number.isInteger(amount) || amount <= 0) { await ctx.reply("Usage: /withdraw AMOUNT\nExample: /withdraw " + minWithdraw() + "\nYou currently have " + (user.points || 0) + " " + pointsName() + "."); return; }
    if (amount < minWithdraw()) { await ctx.reply("Minimum withdrawal is " + minWithdraw() + " " + pointsName() + "."); return; }
    if (amount > (user.points || 0)) { await ctx.reply("You only have " + (user.points || 0) + " " + pointsName() + ". Invite more friends with /refer."); return; }
    const existing = store.withdrawals.find((w) => w.userId === user.id && w.status === "pending");
    if (existing) { await ctx.reply("You already have a pending payout (#" + existing.id + " for " + existing.amount + " " + pointsName() + "). Wait for the owner to process it."); return; }
    const count = store.withdrawals.filter((w) => w.userId === user.id).length;
    if (config.maxWithdrawalsPerUser && count >= Number(config.maxWithdrawalsPerUser)) { await ctx.reply("You reached the maximum number of payouts for this account."); return; }
    user.points -= amount;
    store.counter += 1;
    const request = { id: store.counter, userId: user.id, name: user.name, username: user.username, amount, status: "pending", createdAt: new Date().toISOString(), paidAt: null };
    store.withdrawals.push(request);
    store.save();
    await ctx.reply("✅ <b>Payout request #" + request.id + " submitted</b>\n\nAmount: " + amount + " " + pointsName() + "\nThe " + amount + " " + pointsName() + " are held until the owner approves it. You will get a DM when it is paid.", { parse_mode: "HTML" });
    bot.telegram.sendMessage(config.ownerId, "💸 <b>Payout request #" + request.id + "</b>\n" + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + "\nUser ID: <code>" + user.id + "</code>\nAmount: <b>" + amount + " " + pointsName() + "</b>\n\nSend Telegram Stars to the user manually, then run:\n/paid " + request.id + "\nOr /reject " + request.id + " to refund their points.", { parse_mode: "HTML" }).catch(() => {});
  });

  bot.command("withdrawals", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can view payout requests."); return; }
    const pending = store.withdrawals.filter((w) => w.status === "pending");
    if (!pending.length) { await ctx.reply("No pending payout requests."); return; }
    const lines = ["<b>Pending payouts</b>", ""];
    for (const w of pending) lines.push("#" + w.id + " — " + escapeHtml(w.name) + (w.username ? " (@" + escapeHtml(w.username) + ")" : "") + " · <code>" + w.userId + "</code> · <b>" + w.amount + " " + pointsName() + "</b> · " + escapeHtml(String(w.createdAt).slice(0, 10)));
    lines.push("", "Pay manually in Telegram Stars, then /paid ID. Or /reject ID to refund.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("paid", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can mark payouts as paid."); return; }
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const request = store.withdrawals.find((w) => w.id === id);
    if (!request) { await ctx.reply("No payout request with that ID. See /withdrawals."); return; }
    if (request.status !== "pending") { await ctx.reply("Request #" + id + " is already " + request.status + "."); return; }
    request.status = "paid";
    request.paidAt = new Date().toISOString();
    store.save();
    await ctx.reply("Marked payout #" + id + " as paid (" + request.amount + " " + pointsName() + " to " + request.name + ").");
    bot.telegram.sendMessage(request.userId, "✅ <b>Payout #" + request.id + " paid!</b>\nThe owner sent you " + request.amount + " Telegram Stars. Thanks for inviting friends!", { parse_mode: "HTML" }).catch(() => {});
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
    if (user) user.points = (user.points || 0) + request.amount;
    store.save();
    await ctx.reply("Rejected payout #" + id + " and refunded " + request.amount + " " + pointsName() + " to " + request.name + ".");
    bot.telegram.sendMessage(request.userId, "⚠️ Your payout request #" + request.id + " was rejected and " + request.amount + " " + pointsName() + " were returned to your balance. Contact the owner if you have questions.", {}).catch(() => {});
  });
}
`,
};

export const communityBTemplates: TemplateDef[] = [channelAutoApprove, messageWhisper, starReferral];
