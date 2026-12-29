import type { TemplateDef } from "./types.js";

const anonymousChat: TemplateDef = {
  id: "anonymous-chat",
  name: "Anonymous Chatting Telegram Bot",
  description: "Chat anonymously with random people in total privacy.",
  price: 29,
  category: "Social",
  tags: ["anonymous", "chat", "random", "social"],
  origin: "telebot",
  featured: true,
  howItWorks: "A real anonymous chat roulette: /find puts you in a waiting queue. When someone else is waiting, the bot pairs you both and relays every message (text, photos, videos, voice notes, stickers, files) through copyMessage so neither side ever sees the other's name, username or ID. /next skips to a new partner, /stop ends the chat, and /report blocks the partner and notifies the owner. Messages are not stored after delivery.",
  commands: [
    { command: "start", description: "Welcome and quick instructions" },
    { command: "find", description: "Find a random anonymous chat partner" },
    { command: "next", description: "Skip this partner and find a new one" },
    { command: "stop", description: "End the current chat or leave the queue" },
    { command: "report", description: "Report and block your current partner" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore } from "./kit.js";

const store = loadStore("anonchat", { queue: [], pairs: {}, blocked: {}, lastHint: {}, stats: { matches: 0, reports: 0 } });
store.queue = Array.isArray(store.queue) ? store.queue : [];
store.pairs = store.pairs || {};
store.blocked = store.blocked || {};
store.lastHint = store.lastHint || {};
store.stats = store.stats || { matches: 0, reports: 0 };

function isBlocked(a, b) {
  return (store.blocked[a] || []).includes(b) || (store.blocked[b] || []).includes(a);
}

function queued(userId) { return store.queue.includes(userId); }

function removeFromQueue(userId) {
  store.queue = store.queue.filter((id) => id !== userId);
}

async function notify(bot, userId, text, extra = {}) {
  try {
    await bot.telegram.sendMessage(userId, text, { parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...extra });
    return true;
  } catch (error) {
    return false;
  }
}

async function pairUp(bot, userId) {
  removeFromQueue(userId);
  let partnerId = null;
  while (store.queue.length) {
    const candidate = store.queue.shift();
    if (!candidate || candidate === userId) continue;
    if (store.pairs[candidate]) continue;
    if (isBlocked(userId, candidate)) continue;
    partnerId = candidate;
    break;
  }
  if (!partnerId) {
    store.queue.push(userId);
    store.save();
    return null;
  }
  store.pairs[userId] = partnerId;
  store.pairs[partnerId] = userId;
  store.stats.matches += 1;
  delete store.lastHint[userId];
  delete store.lastHint[partnerId];
  store.save();
  const text = "✅ <b>Connected!</b>\n\nYou are now chatting anonymously with a stranger. Say hi 👋\n\n/next — skip to someone new\n/stop — end this chat\n/report — report and block";
  await notify(bot, userId, text);
  await notify(bot, partnerId, text);
  return partnerId;
}

async function unpair(bot, userId, notice) {
  const partnerId = store.pairs[userId];
  if (!partnerId) return null;
  delete store.pairs[userId];
  delete store.pairs[partnerId];
  store.save();
  if (notice) await notify(bot, partnerId, notice);
  return partnerId;
}

async function endAndPair(bot, userId, partnerNotice) {
  const partnerId = await unpair(bot, userId, partnerNotice);
  const next = await pairUp(bot, userId);
  if (next) return;
  if (!partnerId) {
    await notify(bot, userId, "🔎 Searching for a stranger... I will message you the moment someone is available.\n\n/stop cancels the search.");
  } else {
    await notify(bot, userId, "🔎 Searching for a new partner... I will message you when someone is available.\n\n/stop cancels the search.");
  }
}

export const commandList = [
  ["start", "Welcome and quick instructions"],
  ["find", "Find a random anonymous chat partner"],
  ["next", "Skip this partner and find a new one"],
  ["stop", "End the current chat or leave the queue"],
  ["report", "Report and block your current partner"],
];

export async function registerHandlers(bot) {
  bot.start(async (ctx) => {
    const userId = String(ctx.from.id);
    const waiting = queued(userId);
    const partner = store.pairs[userId];
    const status = partner ? "You are currently in a chat." : waiting ? "You are in the waiting queue." : "You are not in a chat.";
    await ctx.reply("👤 <b>Anonymous Chat</b>\n\n" + status + "\n\n• /find — meet a random stranger\n• /next — skip to a new partner\n• /stop — end the chat or leave the queue\n• /report — block and report your partner\n\nYour name, username and ID are never shown to the other person.", { parse_mode: "HTML" });
  });

  bot.command("find", async (ctx) => {
    if (ctx.chat.type !== "private") { await ctx.reply("Anonymous chat works only in my private chat. Open a DM with me and send /find."); return; }
    const userId = String(ctx.from.id);
    if (store.pairs[userId]) { await ctx.reply("You are already in a chat. Send /next to skip or /stop to end it."); return; }
    if (queued(userId)) { await ctx.reply("You are already in the queue. Hang tight — I will message you when a stranger is available.\n\n/stop cancels the search."); return; }
    const partner = await pairUp(bot, userId);
    if (!partner) await ctx.reply("🔎 <b>Searching for a stranger...</b>\n\nI will message you as soon as someone is available. Send /stop to cancel.", { parse_mode: "HTML" });
  });

  bot.command("next", async (ctx) => {
    if (ctx.chat.type !== "private") { await ctx.reply("Use /next in my private chat."); return; }
    const userId = String(ctx.from.id);
    if (!store.pairs[userId]) {
      if (queued(userId)) { removeFromQueue(userId); store.save(); }
      await endAndPair(bot, userId, null);
      return;
    }
    await endAndPair(bot, userId, "⏭ Your partner skipped to a new chat. Send /find to meet someone new.");
  });

  bot.command("stop", async (ctx) => {
    if (ctx.chat.type !== "private") { await ctx.reply("Use /stop in my private chat."); return; }
    const userId = String(ctx.from.id);
    const wasQueued = queued(userId);
    removeFromQueue(userId);
    const partnerId = await unpair(bot, userId, "👋 Your partner ended the chat. Send /find to meet someone new.");
    store.save();
    if (!partnerId && !wasQueued) { await ctx.reply("You are not in a chat or queue. Send /find to meet someone."); return; }
    await ctx.reply(partnerId ? "Chat ended. Send /find whenever you want to meet someone new." : "You left the waiting queue. Send /find to search again.");
  });

  bot.command("report", async (ctx) => {
    if (ctx.chat.type !== "private") { await ctx.reply("Use /report in my private chat."); return; }
    const userId = String(ctx.from.id);
    const partnerId = store.pairs[userId];
    if (!partnerId) { await ctx.reply("You are not in a chat to report. Use /find to meet someone."); return; }
    delete store.pairs[userId];
    delete store.pairs[partnerId];
    store.blocked[userId] = [...new Set([...(store.blocked[userId] || []), partnerId])];
    store.stats.reports += 1;
    store.save();
    await ctx.reply("🚫 Reported and blocked. You will never be matched with that person again. Send /find to meet someone new.");
    await notify(bot, partnerId, "⚠️ The chat was ended.");
    bot.telegram.sendMessage(config.ownerId, "🚨 <b>Anonymous chat report</b>\nReporter: <code>" + userId + "</code>\nReported: <code>" + partnerId + "</code>\nThey are now blocked from matching each other.", { parse_mode: "HTML" }).catch(() => {});
  });

  bot.on("message", async (ctx, next) => {
    if (!ctx.chat || ctx.chat.type !== "private" || !ctx.from || ctx.from.is_bot) return next();
    const msg = ctx.message || {};
    if (msg.text && msg.text.startsWith("/")) return next();
    const userId = String(ctx.from.id);
    const partnerId = store.pairs[userId];
    if (!partnerId) {
      const last = store.lastHint[userId] || 0;
      if (Date.now() - last > 120000) {
        store.lastHint[userId] = Date.now();
        store.save();
        await ctx.reply("You are not in an anonymous chat right now. Send /find to meet a random stranger.").catch(() => {});
      }
      return;
    }
    try {
      await ctx.telegram.copyMessage(partnerId, ctx.chat.id, msg.message_id);
    } catch (error) {
      delete store.pairs[userId];
      delete store.pairs[partnerId];
      store.save();
      await ctx.reply("⚠️ Your partner is no longer reachable, so the chat ended. Send /find to meet someone new.");
      await notify(bot, partnerId, "👋 Your partner is no longer reachable. Send /find to meet someone new.");
    }
  });
}
`,
};

const datingBot: TemplateDef = {
  id: "dating-bot",
  name: "Dating Bot",
  description: "Match and chat with new people in a dating-style bot.",
  price: 600,
  category: "Social",
  tags: ["dating", "matching", "profiles", "chat"],
  origin: "telebot",
  howItWorks: "A full 18+ dating flow stored on your runner. /profile runs a 7-step wizard (name, age with 18+ check, gender, city, bio, interests, optional photo). /browse shows real member profiles one at a time with Like and Pass buttons. When two people like each other the bot creates a match and notifies both; matched people open a private relay chat (messages are copied anonymously through the bot) with /chat or the Chat button, and /endchat closes it. /hide on removes you from browsing, /deleteprofile confirm erases your profile, likes and matches. There are no fake profiles — matches come only from real users of your bot.",
  commands: [
    { command: "start", description: "Welcome, profile status and quick guide" },
    { command: "profile", description: "Create, view or edit your dating profile" },
    { command: "browse", description: "Browse profiles and like or pass" },
    { command: "matches", description: "See your matches and open a chat" },
    { command: "chat", description: "Open a chat with a match (/chat USER_ID)" },
    { command: "endchat", description: "Close the current relay chat" },
    { command: "hide", description: "Hide or show your profile (/hide on|off)" },
    { command: "deleteprofile", description: "Erase your profile and matches (/deleteprofile confirm)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore } from "./kit.js";

const store = loadStore("dating", { profiles: {}, pending: {}, likes: {}, passes: {}, matches: [], chats: {}, counter: 0 });
store.profiles = store.profiles || {};
store.pending = store.pending || {};
store.likes = store.likes || {};
store.passes = store.passes || {};
store.matches = store.matches || [];
store.chats = store.chats || {};

function profileName(profile) { return profile && profile.name ? profile.name : "Member"; }

function profileCard(profile) {
  const lines = [
    "<b>" + escapeHtml(profile.name) + ", " + profile.age + "</b>",
    "📍 " + escapeHtml(profile.city) + (profile.gender ? " · " + escapeHtml(profile.gender) : ""),
    "",
    escapeHtml(profile.bio),
  ];
  if (profile.interests && profile.interests.length) lines.push("", "Interests: " + escapeHtml(profile.interests.join(", ")));
  return lines.join("\n");
}

function stepPrompt(step, data) {
  if (step === "name") return "💘 <b>Let's build your dating profile</b> (18+ only)\n\nStep 1/7 — What should people call you? Send your name or nickname (2–30 characters).\n\nSend /profile cancel to stop.";
  if (step === "age") return "Step 2/7 — How old are you? Send a number (18–99). You must be 18 or older to use this bot.";
  if (step === "gender") return "Step 3/7 — Your gender? Reply male, female or other.";
  if (step === "city") return "Step 4/7 — Which city or area are you in?";
  if (step === "bio") return "Step 5/7 — Write a short bio about yourself (10–240 characters).";
  if (step === "interests") return "Step 6/7 — Your interests, separated by commas (e.g. music, football, cooking). Send /skip for none.";
  if (step === "photo") return "Step 7/7 — Send a profile photo, or send /skip to finish without a photo.";
  return "";
}

function matchFor(matchId) { return store.matches.find((m) => m.id === Number(matchId)); }

function matchOfUsers(a, b) { return store.matches.find((m) => m.users.includes(a) && m.users.includes(b)); }

function startWizard(userId, from) {
  store.pending[userId] = { step: "name", data: {} };
  store.save();
  return stepPrompt("name", {});
}

async function finishWizard(bot, userId, from) {
  const pending = store.pending[userId];
  if (!pending) return;
  const existing = store.profiles[userId] || {};
  const profile = {
    ...existing,
    id: userId,
    name: pending.data.name,
    age: pending.data.age,
    gender: pending.data.gender,
    city: pending.data.city,
    bio: pending.data.bio,
    interests: pending.data.interests || [],
    photoId: pending.data.photoId || existing.photoId || "",
    hidden: false,
    createdAt: existing.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.profiles[userId] = profile;
  delete store.pending[userId];
  store.save();
  await bot.telegram.sendMessage(userId, "✅ <b>Profile saved!</b>\n\n" + profileCard(profile) + "\n\nBrowse people with /browse, see your matches with /matches, hide yourself with /hide on.", { parse_mode: "HTML" });
}

async function nextCandidate(bot, chatId, userId) {
  const seenLikes = new Set(store.likes[userId] || []);
  const seenPasses = new Set(store.passes[userId] || []);
  const candidates = Object.values(store.profiles).filter((p) => p.id !== userId && !p.hidden && !seenLikes.has(p.id) && !seenPasses.has(p.id));
  if (!candidates.length) {
    await bot.telegram.sendMessage(chatId, "That's everyone for now. Check back later — new members join all the time. You can review your /matches or widen your search by editing /profile.", { parse_mode: "HTML" }).catch(() => {});
    return false;
  }
  const target = candidates[Math.floor(Math.random() * candidates.length)];
  const caption = profileCard(target) + "\n\n<i>Like to match, Pass to skip.</i>";
  const keyboard = {
    inline_keyboard: [[
      { text: "❤️ Like", callback_data: "date:like:" + target.id },
      { text: "➡️ Pass", callback_data: "date:pass:" + target.id },
    ]],
  };
  try {
    if (target.photoId) await bot.telegram.sendPhoto(chatId, target.photoId, { caption, parse_mode: "HTML", reply_markup: keyboard });
    else await bot.telegram.sendMessage(chatId, caption, { parse_mode: "HTML", reply_markup: keyboard });
  } catch (error) {
    await bot.telegram.sendMessage(chatId, caption, { parse_mode: "HTML", reply_markup: keyboard }).catch(() => {});
  }
  return true;
}

async function openChat(bot, chatId, userId, match) {
  const partnerId = match.users.find((id) => id !== userId);
  if (!partnerId) return false;
  store.chats[userId] = partnerId;
  store.chats[partnerId] = userId;
  store.save();
  const me = store.profiles[userId];
  const partner = store.profiles[partnerId];
  await bot.telegram.sendMessage(chatId, "💬 <b>Chat with " + escapeHtml(profileName(partner)) + " is open.</b>\n\nSend any message (text, photo, voice, sticker, file) and I will deliver it anonymously. /endchat closes the chat for both of you.", { parse_mode: "HTML" }).catch(() => {});
  if (store.chats[partnerId] === userId) {
    await bot.telegram.sendMessage(partnerId, "💬 <b>" + escapeHtml(profileName(me)) + " opened a chat with you.</b>\n\nReply with any message to talk. /endchat closes the chat.", { parse_mode: "HTML" }).catch(() => {});
  }
  return true;
}

export const commandList = [
  ["start", "Welcome, profile status and quick guide"],
  ["profile", "Create, view or edit your dating profile"],
  ["browse", "Browse profiles and like or pass"],
  ["matches", "See your matches and open a chat"],
  ["chat", "Open a chat with a match (/chat USER_ID)"],
  ["endchat", "Close the current relay chat"],
  ["hide", "Hide or show your profile (/hide on|off)"],
  ["deleteprofile", "Erase your profile and matches (/deleteprofile confirm)"],
];

export async function registerHandlers(bot) {
  bot.start(async (ctx) => {
    const userId = String(ctx.from.id);
    const profile = store.profiles[userId];
    const lines = [
      "💘 <b>" + escapeHtml(config.botName) + "</b>",
      "",
      profile ? "Welcome back, " + escapeHtml(profile.name) + "! Your profile is " + (profile.hidden ? "hidden" : "visible") + "." : "Create your profile to start meeting people.",
      "",
      "/profile — " + (profile ? "view or edit your profile" : "create your profile (7 quick steps)") + "\n/browse — see people and like or pass\n/matches — your matches and chats\n/endchat — close current chat\n/hide on|off — hide or show your profile",
    ];
    if (!profile) lines.push("", "You must be 18 or older to use this bot.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("profile", async (ctx) => {
    const userId = String(ctx.from.id);
    const arg = String(ctx.payload || "").trim().toLowerCase();
    if (arg === "cancel" || arg === "stop") {
      delete store.pending[userId];
      store.save();
      await ctx.reply("Profile editing cancelled.");
      return;
    }
    if (arg === "edit" || arg === "new" || !store.profiles[userId]) {
      if (store.profiles[userId] && arg !== "edit" && arg !== "new") {
        const p = store.profiles[userId];
        await ctx.reply("💘 <b>Your profile</b>\n\n" + profileCard(p) + "\n\nStatus: " + (p.hidden ? "hidden" : "visible") + "\n\nSend /profile edit to change it, /browse to meet people, /hide on|off to toggle visibility, /deleteprofile confirm to erase it.", { parse_mode: "HTML" });
        return;
      }
      const prompt = startWizard(userId, ctx.from);
      await ctx.reply(prompt, { parse_mode: "HTML" });
      return;
    }
    const p = store.profiles[userId];
    await ctx.reply("💘 <b>Your profile</b>\n\n" + profileCard(p) + "\n\nStatus: " + (p.hidden ? "hidden" : "visible") + "\n\nSend /profile edit to change it, /browse to meet people, /hide on|off to toggle visibility, /deleteprofile confirm to erase it.", { parse_mode: "HTML" });
  });

  bot.command("browse", async (ctx) => {
    if (ctx.chat.type !== "private") { await ctx.reply("Open a private chat with me to browse profiles."); return; }
    const userId = String(ctx.from.id);
    if (!store.profiles[userId]) { await ctx.reply("Create your profile first with /profile — it takes a minute."); return; }
    if (store.pending[userId]) { await ctx.reply("Finish your profile first, or send /profile cancel."); return; }
    const found = await nextCandidate(bot, ctx.chat.id, userId);
    if (!found) return;
  });

  bot.command("matches", async (ctx) => {
    const userId = String(ctx.from.id);
    const mine = store.matches.filter((m) => m.users.includes(userId));
    if (!mine.length) { await ctx.reply("No matches yet. Send /browse and like people — when they like you back it's a match!"); return; }
    const lines = ["💞 <b>Your matches</b>", ""];
    const rows = [];
    mine.slice(-12).forEach((m, i) => {
      const partnerId = m.users.find((id) => id !== userId);
      const partner = store.profiles[partnerId];
      lines.push((i + 1) + ". " + escapeHtml(profileName(partner)) + (store.chats[userId] === partnerId ? " — chat open 💬" : ""));
      if (rows.length < 6) rows.push([{ text: "💬 Chat with " + profileName(partner).slice(0, 16), callback_data: "date:chatmatch:" + m.id }]);
    });
    lines.push("", "Tap a button or send /chat USER_ID to open a relay chat.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", reply_markup: { inline_keyboard: rows } });
  });

  bot.command("chat", async (ctx) => {
    const userId = String(ctx.from.id);
    const target = String(ctx.payload || "").trim().replace(/[^0-9]/g, "");
    if (!target) { await ctx.reply("Usage: /chat USER_ID\nFind user IDs under /matches, or just tap the Chat button there."); return; }
    if (target === userId) { await ctx.reply("You cannot chat with yourself."); return; }
    const match = matchOfUsers(userId, target);
    if (!match) { await ctx.reply("You can only chat with people you matched with. Send /browse to find someone."); return; }
    if (store.chats[userId] && store.chats[userId] !== target) { await ctx.reply("You are already in a chat. Send /endchat first."); return; }
    await openChat(bot, ctx.chat.id, userId, match);
  });

  bot.command("endchat", async (ctx) => {
    const userId = String(ctx.from.id);
    const partnerId = store.chats[userId];
    if (!partnerId) { await ctx.reply("You have no open chat. Use /matches to start one."); return; }
    delete store.chats[userId];
    delete store.chats[partnerId];
    store.save();
    await ctx.reply("Chat closed.");
    bot.telegram.sendMessage(partnerId, "👋 The chat was closed. Send /matches to open it again anytime.", {}).catch(() => {});
  });

  bot.command("hide", async (ctx) => {
    const userId = String(ctx.from.id);
    const profile = store.profiles[userId];
    if (!profile) { await ctx.reply("Create your profile first with /profile."); return; }
    const arg = String(ctx.payload || "").trim().toLowerCase();
    if (arg === "on") profile.hidden = true;
    else if (arg === "off") profile.hidden = false;
    store.save();
    await ctx.reply("Your profile is now " + (profile.hidden ? "hidden — nobody new will see you in /browse." : "visible — people can find you in /browse.") + "\nUse /hide on or /hide off to change it.");
  });

  bot.command("deleteprofile", async (ctx) => {
    const userId = String(ctx.from.id);
    if (String(ctx.payload || "").trim().toLowerCase() !== "confirm") {
      await ctx.reply("This erases your profile, likes, passes and matches. Send /deleteprofile confirm to go ahead.");
      return;
    }
    const partnerId = store.chats[userId];
    if (partnerId) { delete store.chats[partnerId]; delete store.chats[userId]; }
    delete store.profiles[userId];
    delete store.pending[userId];
    delete store.likes[userId];
    delete store.passes[userId];
    store.matches = store.matches.filter((m) => !m.users.includes(userId));
    for (const [liker, list] of Object.entries(store.likes)) store.likes[liker] = (list || []).filter((id) => id !== userId);
    for (const [passer, list] of Object.entries(store.passes)) store.passes[passer] = (list || []).filter((id) => id !== userId);
    store.save();
    await ctx.reply("🗑 Your dating profile, likes and matches were deleted. Send /profile to start fresh anytime.");
  });

  bot.action(/^date:(like|pass|chatmatch):([^:]+)$/, async (ctx) => {
    const userId = cleanUser(ctx).id;
    const action = ctx.match[1];
    const arg = ctx.match[2];
    if (action === "chatmatch") {
      const match = matchFor(Number(arg));
      if (!match || !match.users.includes(userId)) { await ctx.answerCbQuery("That match is no longer available.", { show_alert: true }); return; }
      const partnerId = match.users.find((id) => id !== userId);
      if (store.chats[userId] && store.chats[userId] !== partnerId) { await ctx.answerCbQuery("You are already in another chat. Send /endchat first.", { show_alert: true }); return; }
      await ctx.answerCbQuery("Opening chat...");
      await openChat(bot, ctx.chat.id, userId, match);
      return;
    }
    if (!store.profiles[userId]) { await ctx.answerCbQuery("Create your profile first with /profile.", { show_alert: true }); return; }
    const targetId = arg;
    if (targetId === userId) { await ctx.answerCbQuery("That's you!"); return; }
    const target = store.profiles[targetId];
    if (!target) { await ctx.answerCbQuery("This profile is no longer available.", { show_alert: true }); await nextCandidate(bot, ctx.chat.id, userId); return; }
    if (action === "pass") {
      if (!store.passes[userId]) store.passes[userId] = [];
      if (!store.passes[userId].includes(targetId)) store.passes[userId].push(targetId);
      if (store.pending[userId] && store.pending[userId].step === "browseNext") delete store.pending[userId];
      store.save();
      await ctx.answerCbQuery("Passed.");
      await nextCandidate(bot, ctx.chat.id, userId);
      return;
    }
    // like
    if (!store.likes[userId]) store.likes[userId] = [];
    if (store.likes[userId].includes(targetId)) { await ctx.answerCbQuery("You already liked this person."); return; }
    store.likes[userId].push(targetId);
    store.save();
    if ((store.likes[targetId] || []).includes(userId)) {
      let match = matchOfUsers(userId, targetId);
      if (!match) {
        store.counter += 1;
        match = { id: store.counter, users: [userId, targetId], createdAt: new Date().toISOString() };
        store.matches.push(match);
        store.save();
      }
      const me = store.profiles[userId];
      await ctx.answerCbQuery("It's a match! 💘", { show_alert: true });
      await ctx.editMessageReplyMarkup({ inline_keyboard: [[{ text: "💬 Open chat with " + profileName(target).slice(0, 16), callback_data: "date:chatmatch:" + match.id }]] }).catch(() => {});
      await ctx.telegram.sendMessage(userId, "🎉 <b>It's a match!</b>\n\nYou and <b>" + escapeHtml(profileName(target)) + "</b> liked each other. Tap below or send /matches to chat.", {
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: [[{ text: "💬 Chat with " + profileName(target), callback_data: "date:chatmatch:" + match.id }]] },
      }).catch(() => {});
      await ctx.telegram.sendMessage(targetId, "🎉 <b>It's a match!</b>\n\nYou and <b>" + escapeHtml(profileName(me)) + "</b> liked each other. Tap below or send /matches to chat.", {
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: [[{ text: "💬 Chat with " + profileName(me), callback_data: "date:chatmatch:" + match.id }]] },
      }).catch(() => {});
      return;
    }
    await ctx.answerCbQuery("Liked! ❤️");
    await ctx.editMessageReplyMarkup({ inline_keyboard: [] }).catch(() => {});
    await ctx.telegram.sendMessage(ctx.chat.id, "❤️ You liked " + profileName(target) + ". If they like you back you'll both get a match notification.").catch(() => {});
    await nextCandidate(bot, ctx.chat.id, userId);
  });

  bot.on("message", async (ctx, next) => {
    if (!ctx.chat || !ctx.from || ctx.from.is_bot) return next();
    const userId = String(ctx.from.id);
    const msg = ctx.message || {};
    const pending = store.pending[userId];
    if (pending && ctx.chat.type === "private") {
      const text = String(msg.text || "").trim();
      if (pending.step === "photo") {
        if (msg.photo && msg.photo.length) {
          pending.data.photoId = msg.photo[msg.photo.length - 1].file_id;
          await finishWizard(bot, userId, ctx.from);
          return;
        }
        if (text.toLowerCase() === "/skip") {
          pending.data.photoId = "";
          await finishWizard(bot, userId, ctx.from);
          return;
        }
        if (text.startsWith("/")) return next();
        await ctx.reply("Send a photo, or send /skip to finish without one.");
        return;
      }
      if (text.startsWith("/")) return next();
      if (!text) { await ctx.reply("Please reply with text for this step."); return; }
      const advance = async (step, nextStep) => {
        pending.step = nextStep;
        store.save();
        await ctx.reply(stepPrompt(nextStep, pending.data), { parse_mode: "HTML" });
      };
      if (pending.step === "name") {
        if (text.length < 2 || text.length > 30) { await ctx.reply("Names must be 2–30 characters. Try again."); return; }
        pending.data.name = text;
        await advance(null, "age");
        return;
      }
      if (pending.step === "age") {
        const age = Number(text);
        if (!Number.isInteger(age) || age < 18 || age > 99) { await ctx.reply("You must be 18 or older to use this bot. Send a real age between 18 and 99, or /profile cancel."); return; }
        pending.data.age = age;
        await advance(null, "gender");
        return;
      }
      if (pending.step === "gender") {
        const g = text.toLowerCase();
        const value = ["m", "male", "man"].includes(g) ? "male" : ["f", "female", "woman"].includes(g) ? "female" : ["o", "other", "nonbinary", "non-binary"].includes(g) ? "other" : "";
        if (!value) { await ctx.reply("Reply male, female or other."); return; }
        pending.data.gender = value;
        await advance(null, "city");
        return;
      }
      if (pending.step === "city") {
        if (text.length < 2 || text.length > 40) { await ctx.reply("Send a city or area name (2–40 characters)."); return; }
        pending.data.city = text;
        await advance(null, "bio");
        return;
      }
      if (pending.step === "bio") {
        if (text.length < 10 || text.length > 240) { await ctx.reply("Bios must be 10–240 characters. Tell people a bit about yourself."); return; }
        pending.data.bio = text;
        await advance(null, "interests");
        return;
      }
      if (pending.step === "interests") {
        if (text.toLowerCase() !== "/skip") {
          pending.data.interests = [...new Set(text.split(",").map((s) => s.trim().slice(0, 24)).filter(Boolean))].slice(0, 8);
        } else {
          pending.data.interests = [];
        }
        await advance(null, "photo");
        return;
      }
    }
    if (!ctx.chat || ctx.chat.type !== "private") return next();
    if (msg.text && msg.text.startsWith("/")) return next();
    const partnerId = store.chats[userId];
    if (!partnerId) return next();
    try {
      await ctx.telegram.copyMessage(partnerId, ctx.chat.id, msg.message_id);
    } catch (error) {
      delete store.chats[userId];
      delete store.chats[partnerId];
      store.save();
      await ctx.reply("⚠️ Your match is not reachable right now, so the chat closed. Try again later from /matches.");
    }
  });
}
`,
};

const livegramBot: TemplateDef = {
  id: "livegram-bot",
  name: "Livegram Bot",
  description: "Bring a contact widget to your channel so readers can DM you.",
  price: 100,
  category: "Support",
  tags: ["livegram", "support", "relay", "inbox"],
  origin: "telebot",
  featured: true,
  howItWorks: "A working Livegram-style support inbox. Put this bot's link under your channel or bio; when a reader sends it any message (text, photo, file, voice, video, sticker), the bot forwards a copy to you, the owner, with their name and ID. Reply to the forwarded copy (or use /reply USER_ID text) and the bot delivers your answer back to the reader with no forwarded header. /block and /unblock control who can message you, /setwelcome customises the reader's greeting, /blocked lists blocked IDs and /stats shows totals. Replies can be text, photos, files or voice notes.",
  commands: [
    { command: "start", description: "Owner panel or reader greeting" },
    { command: "help", description: "How readers and the owner use the bot" },
    { command: "reply", description: "Owner: send a reply to a reader (/reply USER_ID text)" },
    { command: "block", description: "Owner: stop a reader from messaging (/block USER_ID)" },
    { command: "unblock", description: "Owner: reopen messages from a reader (/unblock USER_ID)" },
    { command: "blocked", description: "Owner: list blocked readers" },
    { command: "setwelcome", description: "Owner: set the reader greeting (/setwelcome text)" },
    { command: "stats", description: "Owner: inbox statistics" },
  ],
  configExtras: { welcomeMessage: "Hi! Send me any message and it will be delivered privately to the owner. You can send text, photos, files, voice notes and more." },
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore, ownerOnly } from "./kit.js";

const store = loadStore("livegram", { users: {}, blocked: [], relay: {}, welcome: "", stats: { messages: 0 } });
store.users = store.users || {};
store.blocked = Array.isArray(store.blocked) ? store.blocked : [];
store.relay = store.relay || {};
store.stats = store.stats || { messages: 0 };
if (!store.welcome) store.welcome = config.welcomeMessage || "";

function isOwner(ctx) { return ownerOnly(ctx, config); }
const DEFAULT_WELCOME = "Hi! Send me any message and it will be delivered privately to the owner. You can send text, photos, files, voice notes and more.";

function rememberRelay(messageId, userId) {
  store.relay[String(messageId)] = userId;
  const keys = Object.keys(store.relay);
  if (keys.length > 600) for (const key of keys.slice(0, keys.length - 600)) delete store.relay[key];
  store.save();
}

function displayLine(user) {
  return escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " · ID <code>" + user.id + "</code>";
}

async function deliverToOwner(bot, ctx, user) {
  const header = "📩 <b>New message</b> from " + displayLine(user) + "\n<i>Reply to this message or the copy below to answer.</i>";
  try {
    const head = await bot.telegram.sendMessage(config.ownerId, header, { parse_mode: "HTML" });
    rememberRelay(head.message_id, user.id);
  } catch (error) { /* owner unreachable */ }
  try {
    const copy = await bot.telegram.copyMessage(config.ownerId, ctx.chat.id, ctx.message.message_id);
    rememberRelay(copy.message_id, user.id);
  } catch (error) {
    const text = ctx.message.text || ctx.message.caption || "[unsupported message]";
    try {
      const fallback = await bot.telegram.sendMessage(config.ownerId, "📩 " + displayLine(user) + "\n\n" + escapeHtml(text.slice(0, 3500)), { parse_mode: "HTML" });
      rememberRelay(fallback.message_id, user.id);
    } catch (inner) { /* ignore */ }
  }
}

export const commandList = [
  ["start", "Owner panel or reader greeting"],
  ["help", "How readers and the owner use the bot"],
  ["reply", "Owner: reply to a reader (/reply USER_ID text)"],
  ["block", "Owner: block a reader (/block USER_ID)"],
  ["unblock", "Owner: unblock a reader (/unblock USER_ID)"],
  ["blocked", "Owner: list blocked readers"],
  ["setwelcome", "Owner: set the reader greeting (/setwelcome text)"],
  ["stats", "Owner: inbox statistics"],
];

export async function registerHandlers(bot) {
  bot.help(async (ctx) => {
    if (isOwner(ctx)) {
      await ctx.reply("Owner commands:\n/reply USER_ID text\n/block USER_ID\n/unblock USER_ID\n/blocked\n/setwelcome text\n/stats\n\nYou can also reply directly to any forwarded message from a reader to answer them.", {});
      return;
    }
    await ctx.reply("Send any message (text, photo, file, voice, video, sticker) and it will be delivered privately to the owner. When they answer, it arrives here in this chat.");
  });

  bot.command("reply", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can use /reply."); return; }
    const raw = String(ctx.payload || "").trim();
    const match = raw.match(/^(\d+)\s+([\s\S]+)$/);
    if (!match) { await ctx.reply("Usage: /reply USER_ID message text\nExample: /reply 123456789 Thanks for reaching out!"); return; }
    const userId = match[1];
    const text = match[2];
    try {
      await bot.telegram.sendMessage(userId, text, { link_preview_options: { is_disabled: true } });
      await ctx.reply("✅ Reply sent to " + ((store.users[userId] && store.users[userId].name) || userId) + ".");
    } catch (error) {
      await ctx.reply("Could not deliver the reply: " + String(error.message || error).slice(0, 140) + "\nThe reader may have blocked the bot or never started it.");
    }
  });

  bot.command("block", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can block readers."); return; }
    const userId = String(ctx.payload || "").trim().replace(/[^0-9]/g, "");
    if (!userId) { await ctx.reply("Usage: /block USER_ID"); return; }
    if (!store.blocked.includes(userId)) store.blocked.push(userId);
    store.save();
    await ctx.reply("🚫 Blocked " + ((store.users[userId] && store.users[userId].name) || userId) + " (<code>" + userId + "</code>).", { parse_mode: "HTML" });
  });

  bot.command("unblock", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can unblock readers."); return; }
    const userId = String(ctx.payload || "").trim().replace(/[^0-9]/g, "");
    if (!userId) { await ctx.reply("Usage: /unblock USER_ID"); return; }
    const before = store.blocked.length;
    store.blocked = store.blocked.filter((id) => id !== userId);
    store.save();
    await ctx.reply(store.blocked.length < before ? "✅ Unblocked " + userId + "." : userId + " was not blocked.");
  });

  bot.command("blocked", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can see the block list."); return; }
    if (!store.blocked.length) { await ctx.reply("No blocked readers."); return; }
    await ctx.reply("<b>Blocked readers</b>\n\n" + store.blocked.map((id) => "• <code>" + id + "</code>" + (store.users[id] ? " — " + escapeHtml(store.users[id].name) : "")).join("\n") + "\n\nUnblock with /unblock USER_ID.", { parse_mode: "HTML" });
  });

  bot.command("setwelcome", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can set the welcome message."); return; }
    const text = String(ctx.payload || "").trim();
    store.welcome = text;
    store.save();
    await ctx.reply(text ? "Welcome message saved. Preview:\n\n" + text : "Welcome message reset to default.");
  });

  bot.command("stats", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can view stats."); return; }
    const recent = Object.values(store.users).sort((a, b) => String(b.lastAt || "").localeCompare(String(a.lastAt || ""))).slice(0, 5);
    const lines = ["<b>Livegram stats</b>", "", "Readers: " + Object.keys(store.users).length, "Messages received: " + (store.stats.messages || 0), "Blocked: " + store.blocked.length, "", "Recent readers:"];
    if (!recent.length) lines.push("None yet.");
    for (const u of recent) lines.push("• " + displayLine(u));
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.on("message", async (ctx, next) => {
    if (!ctx.chat || ctx.chat.type !== "private" || !ctx.from || ctx.from.is_bot) return next();
    const msg = ctx.message || {};
    if (msg.text && msg.text.startsWith("/")) return next();
    const userId = String(ctx.from.id);
    if (isOwner(ctx)) {
      const replied = msg.reply_to_message;
      if (replied) {
        const target = store.relay[String(replied.message_id)];
        if (target) {
          try {
            await ctx.telegram.copyMessage(target, ctx.chat.id, msg.message_id);
            await ctx.reply("✅ Delivered to " + ((store.users[target] && store.users[target].name) || target) + ".");
          } catch (error) {
            await ctx.reply("⚠️ Could not deliver: " + String(error.message || error).slice(0, 140));
          }
          return;
        }
        await ctx.reply("That message is not a reader relay. Reply to a forwarded reader message, or use /reply USER_ID text.");
        return;
      }
      return next();
    }
    if (store.blocked.includes(userId)) return;
    const user = ensureUser(ctx.from);
    if (store.blocked.includes(userId)) return;
    user.lastAt = new Date().toISOString();
    store.stats.messages = (store.stats.messages || 0) + 1;
    await deliverToOwner(bot, ctx, user);
    await ctx.reply("✅ Sent to the owner. I will message you here when they reply.").catch(() => {});
  });

  bot.start(async (ctx) => {
    if (isOwner(ctx)) {
      const count = Object.keys(store.users).length;
      await ctx.reply("<b>Livegram Bot — owner inbox</b>\n\nReaders: " + count + " · Blocked: " + store.blocked.length + " · Messages: " + (store.stats.messages || 0) + "\n\nReply to a forwarded reader message to answer, or use /reply USER_ID text. /setwelcome customises the reader greeting.", { parse_mode: "HTML" });
      return;
    }
    const user = ensureUser(ctx.from);
    if (store.blocked.includes(user.id)) { await ctx.reply("You are blocked from messaging this bot."); return; }
    await ctx.reply(store.welcome || DEFAULT_WELCOME);
  });
}

function ensureUser(from) {
  const id = String(from.id);
  const existing = store.users[id];
  if (existing) {
    existing.name = displayName(from);
    existing.username = from.username || existing.username || "";
    return existing;
  }
  const user = { id, name: displayName(from), username: from.username || "", createdAt: new Date().toISOString(), lastAt: new Date().toISOString() };
  store.users[id] = user;
  store.save();
  return user;
}
`,
};

export const communityCTemplates: TemplateDef[] = [anonymousChat, datingBot, livegramBot];
