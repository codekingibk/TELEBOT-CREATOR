import type { TemplateDef } from "./types.js";
import { UPI_HANDLES } from "./batch-business-a.js";

/* -------------------------------------------------------------------------- */
/*  Netflix Premium Refer And Earn Bot (60 Stars)                              */
/* -------------------------------------------------------------------------- */

const netflixRefer: TemplateDef = {
  id: "netflix-refer-earn",
  name: "Netflix Premium Refer And Earn Bot",
  description: "Earn stars by referring users to Netflix premium deals.",
  price: 60,
  category: "Referral",
  tags: ["referral", "deals", "rewards", "netflix"],
  origin: "telebot",
  featured: true,
  howItWorks:
    "A working referral-rewards storefront. Every user gets an invite link (/refer ?start=ref_ID). When a new user joins through the link, the referrer earns reward points (shown as ⭐) instantly — or the reward is held as pending if the referrer has not joined the owner's required channels (checked live with getChatMember, collected with /claim). Users spend points in /deals: the owner publishes deals with /adddeal Title | price | description, buyers redeem with /redeem ID, the owner is notified, and /process ID done|cancel fulfills or refunds the order. Points are internal ledger units tracked by this bot (the owner decides what they are worth); no Netflix account is delivered automatically and this bot is not affiliated with Netflix.",
  commands: [
    { command: "start", description: "Register and capture referral invites" },
    { command: "refer", description: "Your invite link, reward and referral count" },
    { command: "claim", description: "Collect referral rewards held for missing channels" },
    { command: "balance", description: "Show reward balance, referrals and orders" },
    { command: "deals", description: "Browse published deals" },
    { command: "deal", description: "View a deal (/deal ID)" },
    { command: "redeem", description: "Redeem a deal with your rewards (/redeem ID)" },
    { command: "adddeal", description: "Owner: publish a deal (/adddeal Title | price | description)" },
    { command: "deldeal", description: "Owner: remove a deal (/deldeal ID)" },
    { command: "orders", description: "Owner: list deal orders" },
    { command: "process", description: "Owner: fulfill or refund an order (/process ID done|cancel)" },
    { command: "channels", description: "Owner: set required channels (/channels @chan1 @chan2, or /channels off)" },
  ],
  configExtras: {
    referralReward: 50,
    signupBonus: 10,
    rewardName: "⭐",
    requiredChannels: [],
    starterDeals: [
      {
        title: "Netflix Premium — 1 Month",
        price: 500,
        description: "Owner-delivered 1-month premium plan slot. After redeeming, the owner contacts you to arrange delivery.",
      },
      {
        title: "Netflix Premium — 3 Months",
        price: 1350,
        description: "Owner-delivered 3-month premium plan slot. After redeeming, the owner contacts you to arrange delivery.",
      },
    ],
  },
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore, ownerOnly } from "./kit.js";

const STARTER_DEALS = [
  { title: "Netflix Premium — 1 Month", price: 500, description: "Owner-delivered 1-month premium plan slot. After redeeming, the owner contacts you to arrange delivery." },
  { title: "Netflix Premium — 3 Months", price: 1350, description: "Owner-delivered 3-month premium plan slot. After redeeming, the owner contacts you to arrange delivery." },
];

const store = loadStore("netflixrefer", { users: {}, deals: [], orders: [], counter: 0, dealCounter: 0, settings: {}, seeded: false });
store.users = store.users || {};
store.deals = store.deals || [];
store.orders = store.orders || [];
store.settings = store.settings || {};
store.counter = Number(store.counter) || 0;
store.dealCounter = Number(store.dealCounter) || 0;

if (!store.seeded) {
  store.seeded = true;
  if (!store.deals.length) {
    const seed = Array.isArray(config.starterDeals) && config.starterDeals.length ? config.starterDeals : STARTER_DEALS;
    seed.forEach((item) => {
      store.dealCounter += 1;
      store.deals.push({
        id: store.dealCounter,
        title: String(item.title || "Deal").slice(0, 80),
        price: Math.max(1, Math.round(Number(item.price) || 100)),
        description: String(item.description || "Owner-delivered deal.").slice(0, 500),
        active: true,
        createdAt: new Date().toISOString(),
      });
    });
  }
  store.save();
}

function reward() { return Math.max(1, Math.round(Number(config.referralReward) || 50)); }
function signupBonus() { return Math.max(0, Math.round(Number(config.signupBonus) || 10)); }
function unit(amount) { const name = config.rewardName || "⭐"; return amount === undefined ? name : String(amount) + " " + name; }
function isOwner(ctx) { return ownerOnly(ctx, config); }

function requiredChannels() {
  if (Array.isArray(store.settings.channels)) return store.settings.channels.filter(Boolean);
  return Array.isArray(config.requiredChannels) ? config.requiredChannels.map(String).filter(Boolean) : [];
}

function credit(user, amount, note) {
  user.balance = Math.max(0, Math.round((Number(user.balance) || 0) + amount));
  user.history = [...(user.history || []), { amount, note, at: new Date().toISOString() }].slice(-40);
}

function ensureUser(from) {
  const id = String(from.id);
  let user = store.users[id];
  let created = false;
  if (!user) {
    user = { id, name: displayName(from), username: from.username || "", balance: 0, referredBy: null, referrals: [], pending: [], orders: [], history: [], createdAt: new Date().toISOString() };
    store.users[id] = user;
    created = true;
    if (signupBonus() > 0) credit(user, signupBonus(), "Welcome bonus");
  }
  return { user, created };
}

function inviteLink(bot, ctx, userId) {
  const username = (ctx.botInfo && ctx.botInfo.username) || (bot.botInfo && bot.botInfo.username) || "your_bot";
  return "https://t.me/" + username + "?start=ref_" + userId;
}

async function missingChannels(bot, userId) {
  const missing = [];
  for (const chat of requiredChannels()) {
    try {
      const member = await bot.telegram.getChatMember(chat, Number(userId));
      const status = member && member.status;
      const ok = status === "creator" || status === "administrator" || status === "member" || (status === "restricted" && member.is_member !== false);
      if (!ok) missing.push(chat);
    } catch (error) {
      missing.push(chat);
    }
  }
  return missing;
}

function dealText(deal) {
  return "🎬 <b>" + escapeHtml(deal.title) + "</b>\nPrice: <b>" + unit(deal.price) + "</b>\n\n" + escapeHtml(deal.description || "Owner-delivered deal.") + "\n\nDeal ID: #" + deal.id + "\nRedeem with /redeem " + deal.id + " or the button below.";
}

function dealKeyboard(deal) {
  return { inline_keyboard: [[{ text: "Redeem for " + deal.price + " " + unit(), callback_data: "deal:redeem:" + deal.id }]] };
}

export const commandList = [
  ["start", "Register and capture referral invites"],
  ["refer", "Your invite link, reward and referral count"],
  ["claim", "Collect referral rewards held for missing channels"],
  ["balance", "Show reward balance, referrals and orders"],
  ["deals", "Browse published deals"],
  ["deal", "View a deal (/deal ID)"],
  ["redeem", "Redeem a deal with your rewards (/redeem ID)"],
  ["adddeal", "Owner: publish a deal (/adddeal Title | price | description)"],
  ["deldeal", "Owner: remove a deal (/deldeal ID)"],
  ["orders", "Owner: list deal orders"],
  ["process", "Owner: fulfill or refund an order (/process ID done|cancel)"],
  ["channels", "Owner: set required channels (/channels @chan1 @chan2, or /channels off)"],
];

export async function registerHandlers(bot) {
  async function redeemDeal(ctx, dealId) {
    const { user } = ensureUser(ctx.from);
    store.save();
    const deal = store.deals.find((d) => d.id === dealId && d.active);
    if (!deal) { await ctx.reply("That deal is not available. See /deals."); return; }
    if ((user.balance || 0) < deal.price) {
      await ctx.reply("You need " + unit(deal.price - (user.balance || 0)) + " more to redeem " + deal.title + ".\nYour balance: " + unit(user.balance || 0) + "\nInvite friends with /refer to earn " + unit(reward()) + " each.");
      return;
    }
    const open = store.orders.find((o) => o.userId === user.id && o.dealId === deal.id && o.status === "pending");
    if (open) { await ctx.reply("You already have pending order #" + open.id + " for " + deal.title + ". The owner will process it soon."); return; }
    credit(user, -deal.price, "Redeemed: " + deal.title);
    store.counter += 1;
    const order = { id: store.counter, userId: user.id, name: user.name, username: user.username, dealId: deal.id, title: deal.title, price: deal.price, status: "pending", createdAt: new Date().toISOString(), resolvedAt: null };
    store.orders.push(order);
    user.orders = [...(user.orders || []), order.id];
    store.save();
    await ctx.reply("✅ <b>Order #" + order.id + " placed</b>\n" + escapeHtml(deal.title) + " — " + unit(deal.price) + "\n\nYour balance: " + unit(user.balance || 0) + "\nThe owner has been notified and will deliver your deal. You will get a DM when it is marked done.", { parse_mode: "HTML" });
    bot.telegram.sendMessage(config.ownerId, "🛒 <b>New deal order #" + order.id + "</b>\n" + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " · <code>" + user.id + "</code>\nDeal: " + escapeHtml(deal.title) + " · " + unit(deal.price) + "\n\nDeliver the deal yourself, then mark it:\n/process " + order.id + " done\n/process " + order.id + " cancel (refunds the buyer)", { parse_mode: "HTML" }).catch(() => {});
  }

  bot.start(async (ctx) => {
    const { user, created } = ensureUser(ctx.from);
    user.name = displayName(ctx.from);
    user.username = ctx.from.username || user.username || "";
    const payload = String(ctx.payload || "").trim();
    let note = "";
    if (created && payload.startsWith("ref_")) {
      const refId = payload.slice(4).replace(/[^0-9]/g, "");
      const referrer = store.users[refId];
      if (referrer && refId !== user.id && !user.referredBy) {
        user.referredBy = refId;
        referrer.referrals = [...new Set([...(referrer.referrals || []), user.id])];
        const missing = await missingChannels(bot, refId);
        if (!missing.length) {
          credit(referrer, reward(), "Referral: " + user.name);
          store.save();
          bot.telegram.sendMessage(refId, "🎉 <b>New referral!</b>\n" + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " joined with your link.\n+" + unit(reward()) + " added. Balance: " + unit(referrer.balance || 0), { parse_mode: "HTML" }).catch(() => {});
        } else {
          referrer.pending = [...(referrer.pending || []), { userId: user.id, name: user.name, at: new Date().toISOString() }];
          store.save();
          bot.telegram.sendMessage(refId, "🎁 <b>New referral waiting</b>\n" + escapeHtml(user.name) + " joined with your link, but you still need to join: " + escapeHtml(missing.join(", ")) + ".\nJoin, then send /claim to collect " + unit(reward()) + ".", { parse_mode: "HTML" }).catch(() => {});
        }
        note = "\n\n🎁 You joined through " + escapeHtml(referrer.name) + "'s invite.";
      }
    }
    store.save();
    await ctx.reply(
      (created ? "👋 <b>Welcome to " + escapeHtml(config.botName) + "!</b>" : "👋 Welcome back, " + escapeHtml(user.name) + "!") +
        "\n\nEarn <b>" + unit(reward()) + "</b> for every new user who joins through your invite link, then spend your rewards on deals in /deals.\n\nYour invite link:\n<code>" + escapeHtml(inviteLink(bot, ctx, user.id)) + "</code>\n\nYour balance: <b>" + unit(user.balance || 0) + "</b>" + note +
        "\n\n/refer — invite link &amp; stats\n/deals — browse deals\n/balance — rewards &amp; orders\n\nRewards are points tracked by this bot's owner, not cash or Telegram Stars. This bot is not affiliated with Netflix; the owner publishes and delivers every deal.",
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } }
    );
  });

  bot.command("refer", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    await ctx.reply(
      "<b>Your invite link</b>\n<code>" + escapeHtml(inviteLink(bot, ctx, user.id)) + "</code>\n\nReward per new user: <b>" + unit(reward()) + "</b>\nJoined through your link: <b>" + (user.referrals || []).length + "</b>\nPending claim: <b>" + (user.pending || []).length + "</b>\nBalance: <b>" + unit(user.balance || 0) + "</b>\n\nShare the link — new users who start the bot through it credit you automatically.",
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } }
    );
  });

  bot.command("claim", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const pending = Array.isArray(user.pending) ? user.pending : [];
    if (!pending.length) { await ctx.reply("You have no pending referral rewards. Share your invite link from /refer to earn " + unit(reward()) + " per new user."); return; }
    const missing = await missingChannels(bot, user.id);
    if (missing.length) {
      await ctx.reply("⚠️ Join these channels first:\n" + missing.map((c) => "• " + escapeHtml(c)).join("\n") + "\n\nIf you already joined, make sure @" + escapeHtml((ctx.botInfo && ctx.botInfo.username) || "this bot") + " is an admin in each channel, then send /claim again.");
      return;
    }
    const amount = pending.length * reward();
    credit(user, amount, "Claimed " + pending.length + " pending referral(s)");
    user.pending = [];
    store.save();
    await ctx.reply("✅ Claimed <b>" + unit(amount) + "</b> from " + pending.length + " pending referral(s).\nBalance: <b>" + unit(user.balance || 0) + "</b>", { parse_mode: "HTML" });
  });

  bot.command("balance", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const myOrders = store.orders.filter((o) => o.userId === user.id);
    const lines = ["💰 <b>Your rewards</b>", "", "Balance: <b>" + unit(user.balance || 0) + "</b>", "Referrals: " + (user.referrals || []).length, "Pending claim: " + (user.pending || []).length, "Orders: " + myOrders.length];
    if (myOrders.length) {
      lines.push("", "<b>Recent orders</b>");
      myOrders.slice(-5).reverse().forEach((o) => lines.push("#" + o.id + " · " + escapeHtml(o.title) + " · " + unit(o.price) + " · " + o.status));
    }
    if ((user.history || []).length) {
      lines.push("", "<b>Recent activity</b>");
      user.history.slice(-5).reverse().forEach((h) => lines.push((h.amount >= 0 ? "+" : "") + h.amount + " " + unit() + " — " + escapeHtml(h.note || "Reward")));
    }
    lines.push("", "/deals — spend your rewards\n/refer — earn more");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("deals", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const active = store.deals.filter((d) => d.active);
    if (!active.length) { await ctx.reply("No deals are published yet. The owner can add one with /adddeal Title | price | description."); return; }
    const lines = ["🎬 <b>Available deals</b>", ""];
    active.forEach((d) => lines.push("#" + d.id + " — <b>" + escapeHtml(d.title) + "</b> · " + unit(d.price)));
    lines.push("", "Tap a deal to view details, or use /deal ID and /redeem ID.", "Your balance: " + unit(user.balance || 0));
    const rows = active.slice(0, 40).map((d) => [{ text: "#" + d.id + " " + d.title.slice(0, 30) + " — " + d.price + " " + unit(), callback_data: "deal:view:" + d.id }]);
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", reply_markup: { inline_keyboard: rows } });
  });

  bot.command("deal", async (ctx) => {
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const deal = store.deals.find((d) => d.id === id && d.active);
    if (!deal) { await ctx.reply("Deal not found. Send /deals to see what is available."); return; }
    await ctx.reply(dealText(deal), { parse_mode: "HTML", reply_markup: dealKeyboard(deal) });
  });

  bot.command("redeem", async (ctx) => {
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    if (!id) { await ctx.reply("Usage: /redeem DEAL_ID\nSend /deals to see deal IDs and prices."); return; }
    await redeemDeal(ctx, id);
  });

  bot.action(/^deal:(view|redeem):(\d+)$/, async (ctx) => {
    const kind = ctx.match[1];
    const id = Number(ctx.match[2]);
    await ctx.answerCbQuery().catch(() => {});
    const deal = store.deals.find((d) => d.id === id && d.active);
    if (!deal) { await ctx.reply("That deal is no longer available. See /deals."); return; }
    if (kind === "view") { await ctx.reply(dealText(deal), { parse_mode: "HTML", reply_markup: dealKeyboard(deal) }); return; }
    await redeemDeal(ctx, id);
  });

  bot.command("adddeal", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can publish deals."); return; }
    const raw = String(ctx.payload || "").trim();
    const parts = raw.split("|").map((p) => p.trim());
    if (parts.length < 2 || !parts[0]) { await ctx.reply("Usage: /adddeal Title | price | description\nExample: /adddeal Netflix Premium 1 Month | 500 | Delivered by the owner after redeem."); return; }
    const price = Math.round(Number(String(parts[1]).replace(/[^0-9]/g, "")));
    if (!Number.isFinite(price) || price < 1 || price > 1000000) { await ctx.reply("Price must be a whole number of at least 1, for example 500."); return; }
    const title = parts[0].slice(0, 80);
    const description = (parts.slice(2).join(" | ") || "Owner-delivered deal.").slice(0, 500);
    store.dealCounter += 1;
    store.deals.push({ id: store.dealCounter, title, price, description, active: true, createdAt: new Date().toISOString() });
    store.save();
    await ctx.reply("✅ Deal #" + store.dealCounter + " published: <b>" + escapeHtml(title) + "</b> — " + unit(price), { parse_mode: "HTML" });
  });

  bot.command("deldeal", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can remove deals."); return; }
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const deal = store.deals.find((d) => d.id === id && d.active);
    if (!deal) { await ctx.reply("No active deal with that ID. Send /deals to check."); return; }
    deal.active = false;
    deal.removedAt = new Date().toISOString();
    store.save();
    await ctx.reply("🗑 Deal #" + id + " (" + deal.title + ") removed from /deals. Existing orders stay in /orders.");
  });

  bot.command("orders", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can view orders."); return; }
    const pending = store.orders.filter((o) => o.status === "pending");
    const recent = store.orders.filter((o) => o.status !== "pending").slice(-8).reverse();
    if (!pending.length && !recent.length) { await ctx.reply("No deal orders yet."); return; }
    const lines = ["<b>Deal orders</b>"];
    if (pending.length) {
      lines.push("", "<b>Pending</b>");
      pending.forEach((o) => lines.push("#" + o.id + " — " + escapeHtml(o.title) + " · " + unit(o.price) + " · " + escapeHtml(o.name) + (o.username ? " (@" + escapeHtml(o.username) + ")" : "") + " · <code>" + o.userId + "</code>"));
      lines.push("", "Fulfill with /process ID done, refund with /process ID cancel.");
    }
    if (recent.length) {
      lines.push("", "<b>Recently resolved</b>");
      recent.forEach((o) => lines.push("#" + o.id + " — " + escapeHtml(o.title) + " · " + o.status));
    }
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("process", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can process orders."); return; }
    const parts = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const id = Number(String(parts[0] || "").replace(/^#/, ""));
    const action = String(parts[1] || "").toLowerCase();
    if (!id || !["done", "cancel", "refund"].includes(action)) { await ctx.reply("Usage: /process ORDER_ID done\nOr: /process ORDER_ID cancel"); return; }
    const order = store.orders.find((o) => o.id === id);
    if (!order) { await ctx.reply("No order with that ID. See /orders."); return; }
    if (order.status !== "pending") { await ctx.reply("Order #" + id + " is already " + order.status + "."); return; }
    if (action === "done") {
      order.status = "done";
      order.resolvedAt = new Date().toISOString();
      store.save();
      await ctx.reply("✅ Order #" + id + " marked done — " + order.title + " for " + order.name + ".");
      bot.telegram.sendMessage(order.userId, "✅ <b>Order #" + order.id + " completed</b>\n" + escapeHtml(order.title) + " — " + unit(order.price) + "\n\nThe owner marked your order as delivered. If you have not received it, reply here or contact the owner.", { parse_mode: "HTML" }).catch(() => {});
      return;
    }
    order.status = "cancelled";
    order.resolvedAt = new Date().toISOString();
    const buyer = store.users[order.userId];
    if (buyer) credit(buyer, order.price, "Refund for cancelled order #" + order.id);
    store.save();
    await ctx.reply("↩️ Order #" + id + " cancelled and " + unit(order.price) + " refunded to " + order.name + ".");
    bot.telegram.sendMessage(order.userId, "↩️ <b>Order #" + order.id + " cancelled</b>\n" + unit(order.price) + " was refunded to your balance. New balance: " + unit(buyer ? buyer.balance : order.price), { parse_mode: "HTML" }).catch(() => {});
  });

  bot.command("channels", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can configure required channels."); return; }
    const raw = String(ctx.payload || "").trim();
    if (!raw) {
      const current = requiredChannels();
      await ctx.reply("Required channels for referral rewards: " + (current.length ? current.map((c) => escapeHtml(c)).join(", ") : "none") + "\n\nSet them with /channels @channel1 @channel2\nRemove all with /channels off\nAdd @" + escapeHtml((ctx.botInfo && ctx.botInfo.username) || "this bot") + " as an admin in each channel so membership can be checked.", { parse_mode: "HTML" });
      return;
    }
    if (/^(off|none|clear|0)$/i.test(raw)) { store.settings.channels = []; store.save(); await ctx.reply("✅ Required channels cleared. Referral rewards are credited immediately."); return; }
    const list = raw.split(/[\s,]+/).filter(Boolean).map((c) => (/^-?\d+$/.test(c) ? c : c.startsWith("@") ? c : "@" + c)).slice(0, 10);
    store.settings.channels = list;
    store.save();
    await ctx.reply("✅ Required channels set (" + list.length + "):\n" + list.map((c) => "• " + escapeHtml(c)).join("\n") + "\n\nNew referrals are held as pending until the referrer joins these channels and sends /claim.", { parse_mode: "HTML" });
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  YouTube Premium Refer and Earn Bot (50 Stars)                              */
/* -------------------------------------------------------------------------- */

const youtubeRefer: TemplateDef = {
  id: "youtube-refer-earn",
  name: "YouTube Premium Refer and Earn Bot",
  description: "Refer friends to YouTube premium and earn rewards.",
  price: 50,
  category: "Referral",
  tags: ["referral", "leaderboard", "milestones", "youtube"],
  origin: "telebot",
  howItWorks:
    "A referral engine with leaderboard, milestone bonuses and a deals storefront. /refer gives each user an invite link (?start=ref_ID); new users who join through it credit the referrer with reward points (⭐) plus an automatic milestone bonus every N referrals (default 5 → +100). Owners can gate rewards behind channel membership with /channels — checked live through getChatMember and collected with /claim. /leaderboard ranks the top referrers, /deals lists owner-published rewards (/adddeal Title | price | description), /redeem ID spends points and notifies the owner, and /process ID done|cancel fulfills or refunds. Reward points are ledger units tracked by this bot's owner; there is no automatic YouTube subscription and no affiliation with YouTube.",
  commands: [
    { command: "start", description: "Register and capture referral invites" },
    { command: "refer", description: "Your invite link, reward and referral count" },
    { command: "claim", description: "Collect referral rewards held for missing channels" },
    { command: "balance", description: "Show reward balance, referrals and milestone progress" },
    { command: "leaderboard", description: "Top referrers and your rank" },
    { command: "deals", description: "Browse published reward deals" },
    { command: "deal", description: "View a deal (/deal ID)" },
    { command: "redeem", description: "Redeem a deal with your rewards (/redeem ID)" },
    { command: "adddeal", description: "Owner: publish a deal (/adddeal Title | price | description)" },
    { command: "deldeal", description: "Owner: remove a deal (/deldeal ID)" },
    { command: "orders", description: "Owner: list deal orders" },
    { command: "process", description: "Owner: fulfill or refund an order (/process ID done|cancel)" },
    { command: "channels", description: "Owner: set required channels (/channels @chan1 @chan2, or /channels off)" },
  ],
  configExtras: {
    referralReward: 40,
    signupBonus: 5,
    milestoneEvery: 5,
    milestoneBonus: 100,
    rewardName: "⭐",
    requiredChannels: [],
    starterDeals: [
      {
        title: "YouTube Premium — 1 Month",
        price: 400,
        description: "Owner-delivered 1-month premium plan slot. After redeeming, the owner contacts you to arrange delivery.",
      },
      {
        title: "YouTube Premium — 3 Months",
        price: 1100,
        description: "Owner-delivered 3-month premium plan slot. After redeeming, the owner contacts you to arrange delivery.",
      },
    ],
  },
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore, ownerOnly } from "./kit.js";

const STARTER_DEALS = [
  { title: "YouTube Premium — 1 Month", price: 400, description: "Owner-delivered 1-month premium plan slot. After redeeming, the owner contacts you to arrange delivery." },
  { title: "YouTube Premium — 3 Months", price: 1100, description: "Owner-delivered 3-month premium plan slot. After redeeming, the owner contacts you to arrange delivery." },
];

const store = loadStore("youtuberefer", { users: {}, deals: [], orders: [], counter: 0, dealCounter: 0, settings: {}, seeded: false });
store.users = store.users || {};
store.deals = store.deals || [];
store.orders = store.orders || [];
store.settings = store.settings || {};
store.counter = Number(store.counter) || 0;
store.dealCounter = Number(store.dealCounter) || 0;

if (!store.seeded) {
  store.seeded = true;
  if (!store.deals.length) {
    const seed = Array.isArray(config.starterDeals) && config.starterDeals.length ? config.starterDeals : STARTER_DEALS;
    seed.forEach((item) => {
      store.dealCounter += 1;
      store.deals.push({
        id: store.dealCounter,
        title: String(item.title || "Deal").slice(0, 80),
        price: Math.max(1, Math.round(Number(item.price) || 100)),
        description: String(item.description || "Owner-delivered deal.").slice(0, 500),
        active: true,
        createdAt: new Date().toISOString(),
      });
    });
  }
  store.save();
}

function reward() { return Math.max(1, Math.round(Number(config.referralReward) || 40)); }
function signupBonus() { return Math.max(0, Math.round(Number(config.signupBonus) || 5)); }
function milestoneEvery() { return Math.max(1, Math.round(Number(config.milestoneEvery) || 5)); }
function milestoneBonus() { return Math.max(0, Math.round(Number(config.milestoneBonus) || 100)); }
function unit(amount) { const name = config.rewardName || "⭐"; return amount === undefined ? name : String(amount) + " " + name; }
function isOwner(ctx) { return ownerOnly(ctx, config); }

function requiredChannels() {
  if (Array.isArray(store.settings.channels)) return store.settings.channels.filter(Boolean);
  return Array.isArray(config.requiredChannels) ? config.requiredChannels.map(String).filter(Boolean) : [];
}

function credit(user, amount, note) {
  user.balance = Math.max(0, Math.round((Number(user.balance) || 0) + amount));
  user.history = [...(user.history || []), { amount, note, at: new Date().toISOString() }].slice(-40);
}

function ensureUser(from) {
  const id = String(from.id);
  let user = store.users[id];
  let created = false;
  if (!user) {
    user = { id, name: displayName(from), username: from.username || "", balance: 0, referredBy: null, referrals: [], pending: [], orders: [], history: [], createdAt: new Date().toISOString() };
    store.users[id] = user;
    created = true;
    if (signupBonus() > 0) credit(user, signupBonus(), "Welcome bonus");
  }
  return { user, created };
}

function inviteLink(bot, ctx, userId) {
  const username = (ctx.botInfo && ctx.botInfo.username) || (bot.botInfo && bot.botInfo.username) || "your_bot";
  return "https://t.me/" + username + "?start=ref_" + userId;
}

async function missingChannels(bot, userId) {
  const missing = [];
  for (const chat of requiredChannels()) {
    try {
      const member = await bot.telegram.getChatMember(chat, Number(userId));
      const status = member && member.status;
      const ok = status === "creator" || status === "administrator" || status === "member" || (status === "restricted" && member.is_member !== false);
      if (!ok) missing.push(chat);
    } catch (error) {
      missing.push(chat);
    }
  }
  return missing;
}

function creditReferral(bot, referrer, newUser) {
  referrer.referrals = [...new Set([...(referrer.referrals || []), newUser.id])];
  const count = (referrer.referrals || []).length;
  let bonus = reward();
  let milestone = 0;
  if (milestoneBonus() > 0 && count % milestoneEvery() === 0) { bonus += milestoneBonus(); milestone = milestoneBonus(); }
  credit(referrer, bonus, "Referral: " + newUser.name + (milestone ? " (+" + milestone + " milestone)" : ""));
  return { count, bonus, milestone };
}

function dealText(deal) {
  return "▶️ <b>" + escapeHtml(deal.title) + "</b>\nPrice: <b>" + unit(deal.price) + "</b>\n\n" + escapeHtml(deal.description || "Owner-delivered deal.") + "\n\nDeal ID: #" + deal.id + "\nRedeem with /redeem " + deal.id + " or the button below.";
}

function dealKeyboard(deal) {
  return { inline_keyboard: [[{ text: "Redeem for " + deal.price + " " + unit(), callback_data: "deal:redeem:" + deal.id }]] };
}

export const commandList = [
  ["start", "Register and capture referral invites"],
  ["refer", "Your invite link, reward and referral count"],
  ["claim", "Collect referral rewards held for missing channels"],
  ["balance", "Show reward balance, referrals and milestone progress"],
  ["leaderboard", "Top referrers and your rank"],
  ["deals", "Browse published reward deals"],
  ["deal", "View a deal (/deal ID)"],
  ["redeem", "Redeem a deal with your rewards (/redeem ID)"],
  ["adddeal", "Owner: publish a deal (/adddeal Title | price | description)"],
  ["deldeal", "Owner: remove a deal (/deldeal ID)"],
  ["orders", "Owner: list deal orders"],
  ["process", "Owner: fulfill or refund an order (/process ID done|cancel)"],
  ["channels", "Owner: set required channels (/channels @chan1 @chan2, or /channels off)"],
];

export async function registerHandlers(bot) {
  async function redeemDeal(ctx, dealId) {
    const { user } = ensureUser(ctx.from);
    store.save();
    const deal = store.deals.find((d) => d.id === dealId && d.active);
    if (!deal) { await ctx.reply("That deal is not available. See /deals."); return; }
    if ((user.balance || 0) < deal.price) {
      await ctx.reply("You need " + unit(deal.price - (user.balance || 0)) + " more to redeem " + deal.title + ".\nYour balance: " + unit(user.balance || 0) + "\nInvite friends with /refer to earn " + unit(reward()) + " each.");
      return;
    }
    const open = store.orders.find((o) => o.userId === user.id && o.dealId === deal.id && o.status === "pending");
    if (open) { await ctx.reply("You already have pending order #" + open.id + " for " + deal.title + ". The owner will process it soon."); return; }
    credit(user, -deal.price, "Redeemed: " + deal.title);
    store.counter += 1;
    const order = { id: store.counter, userId: user.id, name: user.name, username: user.username, dealId: deal.id, title: deal.title, price: deal.price, status: "pending", createdAt: new Date().toISOString(), resolvedAt: null };
    store.orders.push(order);
    user.orders = [...(user.orders || []), order.id];
    store.save();
    await ctx.reply("✅ <b>Order #" + order.id + " placed</b>\n" + escapeHtml(deal.title) + " — " + unit(deal.price) + "\n\nYour balance: " + unit(user.balance || 0) + "\nThe owner has been notified and will deliver your deal. You will get a DM when it is marked done.", { parse_mode: "HTML" });
    bot.telegram.sendMessage(config.ownerId, "🛒 <b>New deal order #" + order.id + "</b>\n" + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " · <code>" + user.id + "</code>\nDeal: " + escapeHtml(deal.title) + " · " + unit(deal.price) + "\n\nDeliver the deal yourself, then mark it:\n/process " + order.id + " done\n/process " + order.id + " cancel (refunds the buyer)", { parse_mode: "HTML" }).catch(() => {});
  }

  bot.start(async (ctx) => {
    const { user, created } = ensureUser(ctx.from);
    user.name = displayName(ctx.from);
    user.username = ctx.from.username || user.username || "";
    const payload = String(ctx.payload || "").trim();
    let note = "";
    if (created && payload.startsWith("ref_")) {
      const refId = payload.slice(4).replace(/[^0-9]/g, "");
      const referrer = store.users[refId];
      if (referrer && refId !== user.id && !user.referredBy) {
        user.referredBy = refId;
        referrer.referrals = [...new Set([...(referrer.referrals || []), user.id])];
        const missing = await missingChannels(bot, refId);
        if (!missing.length) {
          const result = creditReferral(bot, referrer, user);
          store.save();
          bot.telegram.sendMessage(refId, "🎉 <b>New referral!</b>\n" + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " joined with your link.\n+" + unit(result.bonus) + (result.milestone ? " (includes +" + result.milestone + " milestone bonus for " + result.count + " referrals)" : "") + "\nBalance: " + unit(referrer.balance || 0), { parse_mode: "HTML" }).catch(() => {});
        } else {
          referrer.pending = [...(referrer.pending || []), { userId: user.id, name: user.name, at: new Date().toISOString() }];
          store.save();
          bot.telegram.sendMessage(refId, "🎁 <b>New referral waiting</b>\n" + escapeHtml(user.name) + " joined with your link, but you still need to join: " + escapeHtml(missing.join(", ")) + ".\nJoin, then send /claim to collect your reward.", { parse_mode: "HTML" }).catch(() => {});
        }
        note = "\n\n🎁 You joined through " + escapeHtml(referrer.name) + "'s invite.";
      }
    }
    store.save();
    await ctx.reply(
      (created ? "👋 <b>Welcome to " + escapeHtml(config.botName) + "!</b>" : "👋 Welcome back, " + escapeHtml(user.name) + "!") +
        "\n\nEarn <b>" + unit(reward()) + "</b> for every new user who joins through your invite link, plus <b>" + unit(milestoneBonus()) + "</b> every " + milestoneEvery() + " referrals. Spend rewards on deals in /deals.\n\nYour invite link:\n<code>" + escapeHtml(inviteLink(bot, ctx, user.id)) + "</code>\n\nYour balance: <b>" + unit(user.balance || 0) + "</b>" + note +
        "\n\n/refer — invite link &amp; stats\n/leaderboard — top referrers\n/deals — browse deals\n/balance — rewards &amp; orders\n\nRewards are points tracked by this bot's owner, not cash or Telegram Stars. This bot is not affiliated with YouTube; the owner publishes and delivers every deal.",
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } }
    );
  });

  bot.command("refer", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const count = (user.referrals || []).length;
    const toNext = milestoneEvery() - (count % milestoneEvery());
    await ctx.reply(
      "<b>Your invite link</b>\n<code>" + escapeHtml(inviteLink(bot, ctx, user.id)) + "</code>\n\nReward per new user: <b>" + unit(reward()) + "</b>\nMilestone bonus: <b>" + unit(milestoneBonus()) + "</b> every " + milestoneEvery() + " referrals (" + toNext + " to go)\nJoined through your link: <b>" + count + "</b>\nPending claim: <b>" + (user.pending || []).length + "</b>\nBalance: <b>" + unit(user.balance || 0) + "</b>",
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } }
    );
  });

  bot.command("claim", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const pending = Array.isArray(user.pending) ? user.pending : [];
    if (!pending.length) { await ctx.reply("You have no pending referral rewards. Share your invite link from /refer to earn " + unit(reward()) + " per new user."); return; }
    const missing = await missingChannels(bot, user.id);
    if (missing.length) {
      await ctx.reply("⚠️ Join these channels first:\n" + missing.map((c) => "• " + escapeHtml(c)).join("\n") + "\n\nIf you already joined, make sure @" + escapeHtml((ctx.botInfo && ctx.botInfo.username) || "this bot") + " is an admin in each channel, then send /claim again.");
      return;
    }
    let totalCredit = 0;
    pending.forEach((item) => { totalCredit += creditReferral(bot, user, { id: item.userId, name: item.name }).bonus; });
    user.pending = [];
    store.save();
    await ctx.reply("✅ Claimed <b>" + unit(totalCredit) + "</b> from " + pending.length + " pending referral(s).\nBalance: <b>" + unit(user.balance || 0) + "</b>\nReferrals: " + (user.referrals || []).length, { parse_mode: "HTML" });
  });

  bot.command("balance", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const myOrders = store.orders.filter((o) => o.userId === user.id);
    const count = (user.referrals || []).length;
    const lines = ["💰 <b>Your rewards</b>", "", "Balance: <b>" + unit(user.balance || 0) + "</b>", "Referrals: " + count + " (" + (milestoneEvery() - (count % milestoneEvery())) + " to next milestone)", "Pending claim: " + (user.pending || []).length, "Orders: " + myOrders.length];
    if (myOrders.length) {
      lines.push("", "<b>Recent orders</b>");
      myOrders.slice(-5).reverse().forEach((o) => lines.push("#" + o.id + " · " + escapeHtml(o.title) + " · " + unit(o.price) + " · " + o.status));
    }
    if ((user.history || []).length) {
      lines.push("", "<b>Recent activity</b>");
      user.history.slice(-5).reverse().forEach((h) => lines.push((h.amount >= 0 ? "+" : "") + h.amount + " " + unit() + " — " + escapeHtml(h.note || "Reward")));
    }
    lines.push("", "/deals — spend your rewards\n/refer — earn more");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("leaderboard", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const ranked = Object.values(store.users).filter((u) => (u.referrals || []).length > 0).sort((a, b) => (b.referrals || []).length - (a.referrals || []).length || String(a.createdAt).localeCompare(String(b.createdAt)));
    if (!ranked.length) { await ctx.reply("No referrals yet. Be the first — grab your invite link with /refer."); return; }
    const lines = ["🏆 <b>Top referrers</b>", ""];
    ranked.slice(0, 10).forEach((u, index) => {
      const medal = index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : String(index + 1) + ".";
      lines.push(medal + " " + escapeHtml(u.name || "User") + (u.username ? " (@" + escapeHtml(u.username) + ")" : "") + " — <b>" + (u.referrals || []).length + "</b> referral" + ((u.referrals || []).length === 1 ? "" : "s"));
    });
    const myIndex = ranked.findIndex((u) => u.id === user.id);
    lines.push("", myIndex >= 0 ? "Your rank: #" + (myIndex + 1) + " with " + (user.referrals || []).length + " referral(s)" : "You are not on the board yet — share your link from /refer.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("deals", async (ctx) => {
    const { user } = ensureUser(ctx.from);
    store.save();
    const active = store.deals.filter((d) => d.active);
    if (!active.length) { await ctx.reply("No deals are published yet. The owner can add one with /adddeal Title | price | description."); return; }
    const lines = ["▶️ <b>Available deals</b>", ""];
    active.forEach((d) => lines.push("#" + d.id + " — <b>" + escapeHtml(d.title) + "</b> · " + unit(d.price)));
    lines.push("", "Tap a deal to view details, or use /deal ID and /redeem ID.", "Your balance: " + unit(user.balance || 0));
    const rows = active.slice(0, 40).map((d) => [{ text: "#" + d.id + " " + d.title.slice(0, 30) + " — " + d.price + " " + unit(), callback_data: "deal:view:" + d.id }]);
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", reply_markup: { inline_keyboard: rows } });
  });

  bot.command("deal", async (ctx) => {
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const deal = store.deals.find((d) => d.id === id && d.active);
    if (!deal) { await ctx.reply("Deal not found. Send /deals to see what is available."); return; }
    await ctx.reply(dealText(deal), { parse_mode: "HTML", reply_markup: dealKeyboard(deal) });
  });

  bot.command("redeem", async (ctx) => {
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    if (!id) { await ctx.reply("Usage: /redeem DEAL_ID\nSend /deals to see deal IDs and prices."); return; }
    await redeemDeal(ctx, id);
  });

  bot.action(/^deal:(view|redeem):(\d+)$/, async (ctx) => {
    const kind = ctx.match[1];
    const id = Number(ctx.match[2]);
    await ctx.answerCbQuery().catch(() => {});
    const deal = store.deals.find((d) => d.id === id && d.active);
    if (!deal) { await ctx.reply("That deal is no longer available. See /deals."); return; }
    if (kind === "view") { await ctx.reply(dealText(deal), { parse_mode: "HTML", reply_markup: dealKeyboard(deal) }); return; }
    await redeemDeal(ctx, id);
  });

  bot.command("adddeal", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can publish deals."); return; }
    const raw = String(ctx.payload || "").trim();
    const parts = raw.split("|").map((p) => p.trim());
    if (parts.length < 2 || !parts[0]) { await ctx.reply("Usage: /adddeal Title | price | description\nExample: /adddeal YouTube Premium 1 Month | 400 | Delivered by the owner after redeem."); return; }
    const price = Math.round(Number(String(parts[1]).replace(/[^0-9]/g, "")));
    if (!Number.isFinite(price) || price < 1 || price > 1000000) { await ctx.reply("Price must be a whole number of at least 1, for example 400."); return; }
    const title = parts[0].slice(0, 80);
    const description = (parts.slice(2).join(" | ") || "Owner-delivered deal.").slice(0, 500);
    store.dealCounter += 1;
    store.deals.push({ id: store.dealCounter, title, price, description, active: true, createdAt: new Date().toISOString() });
    store.save();
    await ctx.reply("✅ Deal #" + store.dealCounter + " published: <b>" + escapeHtml(title) + "</b> — " + unit(price), { parse_mode: "HTML" });
  });

  bot.command("deldeal", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can remove deals."); return; }
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const deal = store.deals.find((d) => d.id === id && d.active);
    if (!deal) { await ctx.reply("No active deal with that ID. Send /deals to check."); return; }
    deal.active = false;
    deal.removedAt = new Date().toISOString();
    store.save();
    await ctx.reply("🗑 Deal #" + id + " (" + deal.title + ") removed from /deals. Existing orders stay in /orders.");
  });

  bot.command("orders", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can view orders."); return; }
    const pending = store.orders.filter((o) => o.status === "pending");
    const recent = store.orders.filter((o) => o.status !== "pending").slice(-8).reverse();
    if (!pending.length && !recent.length) { await ctx.reply("No deal orders yet."); return; }
    const lines = ["<b>Deal orders</b>"];
    if (pending.length) {
      lines.push("", "<b>Pending</b>");
      pending.forEach((o) => lines.push("#" + o.id + " — " + escapeHtml(o.title) + " · " + unit(o.price) + " · " + escapeHtml(o.name) + (o.username ? " (@" + escapeHtml(o.username) + ")" : "") + " · <code>" + o.userId + "</code>"));
      lines.push("", "Fulfill with /process ID done, refund with /process ID cancel.");
    }
    if (recent.length) {
      lines.push("", "<b>Recently resolved</b>");
      recent.forEach((o) => lines.push("#" + o.id + " — " + escapeHtml(o.title) + " · " + o.status));
    }
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("process", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can process orders."); return; }
    const parts = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const id = Number(String(parts[0] || "").replace(/^#/, ""));
    const action = String(parts[1] || "").toLowerCase();
    if (!id || !["done", "cancel", "refund"].includes(action)) { await ctx.reply("Usage: /process ORDER_ID done\nOr: /process ORDER_ID cancel"); return; }
    const order = store.orders.find((o) => o.id === id);
    if (!order) { await ctx.reply("No order with that ID. See /orders."); return; }
    if (order.status !== "pending") { await ctx.reply("Order #" + id + " is already " + order.status + "."); return; }
    if (action === "done") {
      order.status = "done";
      order.resolvedAt = new Date().toISOString();
      store.save();
      await ctx.reply("✅ Order #" + id + " marked done — " + order.title + " for " + order.name + ".");
      bot.telegram.sendMessage(order.userId, "✅ <b>Order #" + order.id + " completed</b>\n" + escapeHtml(order.title) + " — " + unit(order.price) + "\n\nThe owner marked your order as delivered. If you have not received it, reply here or contact the owner.", { parse_mode: "HTML" }).catch(() => {});
      return;
    }
    order.status = "cancelled";
    order.resolvedAt = new Date().toISOString();
    const buyer = store.users[order.userId];
    if (buyer) credit(buyer, order.price, "Refund for cancelled order #" + order.id);
    store.save();
    await ctx.reply("↩️ Order #" + id + " cancelled and " + unit(order.price) + " refunded to " + order.name + ".");
    bot.telegram.sendMessage(order.userId, "↩️ <b>Order #" + order.id + " cancelled</b>\n" + unit(order.price) + " was refunded to your balance. New balance: " + unit(buyer ? buyer.balance : order.price), { parse_mode: "HTML" }).catch(() => {});
  });

  bot.command("channels", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can configure required channels."); return; }
    const raw = String(ctx.payload || "").trim();
    if (!raw) {
      const current = requiredChannels();
      await ctx.reply("Required channels for referral rewards: " + (current.length ? current.map((c) => escapeHtml(c)).join(", ") : "none") + "\n\nSet them with /channels @channel1 @channel2\nRemove all with /channels off\nAdd @" + escapeHtml((ctx.botInfo && ctx.botInfo.username) || "this bot") + " as an admin in each channel so membership can be checked.", { parse_mode: "HTML" });
      return;
    }
    if (/^(off|none|clear|0)$/i.test(raw)) { store.settings.channels = []; store.save(); await ctx.reply("✅ Required channels cleared. Referral rewards are credited immediately."); return; }
    const list = raw.split(/[\s,]+/).filter(Boolean).map((c) => (/^-?\d+$/.test(c) ? c : c.startsWith("@") ? c : "@" + c)).slice(0, 10);
    store.settings.channels = list;
    store.save();
    await ctx.reply("✅ Required channels set (" + list.length + "):\n" + list.map((c) => "• " + escapeHtml(c)).join("\n") + "\n\nNew referrals are held as pending until the referrer joins these channels and sends /claim.", { parse_mode: "HTML" });
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  UPI verification IP Bot (120 Stars)                                        */
/* -------------------------------------------------------------------------- */

const UPI_HANDLE_MAP: Record<string, string> = {
  ybl: "PhonePe (Yes Bank)",
  ibl: "PhonePe (ICICI Bank)",
  axl: "PhonePe (Axis Bank)",
  okaxis: "Google Pay (Axis Bank)",
  oksbi: "Google Pay (SBI)",
  okicici: "Google Pay (ICICI Bank)",
  okhdfcbank: "Google Pay (HDFC Bank)",
  paytm: "Paytm Payments Bank",
  apl: "Amazon Pay",
  upi: "BHIM (NPCI)",
  airtel: "Airtel Payments Bank",
  jio: "Jio Payments Bank",
  fbl: "FBL PSP/bank handle",
  kotak: "Kotak Mahindra Bank",
  idfcfirst: "IDFC FIRST Bank",
  indus: "IndusInd Bank",
  rbl: "RBL Bank",
  yesbank: "Yes Bank",
  barodampay: "Bank of Baroda",
  cnrb: "Canara Bank",
  unionbank: "Union Bank of India",
  pnb: "Punjab National Bank",
  bob: "Bank of Baroda",
  payu: "PayU",
  sliceaxis: "Slice (Axis Bank)",
  naviaxis: "Navi (Axis Bank)",
  fam: "FamPay",
  supermoney: "SuperMoney",
  freo: "Freo",
  mbnk: "MBNK PSP/bank handle",
  waaxis: "WhatsApp Pay (Axis Bank)",
  waicici: "WhatsApp Pay (ICICI Bank)",
  wasbi: "WhatsApp Pay (SBI)",
  rmhdfc: "RM HDFC PSP/bank handle",
  abfspay: "ABFS Pay",
  timecosmos: "Timecosmos",
};

const upiVerificationIp: TemplateDef = {
  id: "upi-verification-ip",
  name: "Upi verification IP Bot",
  description: "Verify UPI-enabled IP addresses and merchant details.",
  price: 120,
  category: "Utility",
  tags: ["upi", "ip", "verification", "lookup"],
  origin: "telebot",
  featured: true,
  howItWorks:
    "A real verification toolkit with two live checks and one combined report. /verifyupi <name@handle> validates the VPA format, maps the handle to its indicative PSP/bank from a 36-handle reference table and lists format-level risk signals. /ipinfo <ip> validates the address with Node's net.isIP and pulls live geolocation, ASN, ISP, timezone and proxy/VPN/hosting flags from the public ipwho.is API. /check <vpa> <ip> runs both and adds cross-checks — for example flagging when a UPI handle's India market disagrees with the IP's country or when the IP is a proxy/VPN/host. /handles lists the full handle table. Format, routing hints and public IP intelligence only: no bank API is contacted and a valid-looking VPA does not prove merchant authorization.",
  commands: [
    { command: "verifyupi", description: "Validate a UPI ID and show indicative PSP/bank (/verifyupi name@ybl)" },
    { command: "ipinfo", description: "Look up an IP address (/ipinfo 8.8.8.8)" },
    { command: "check", description: "Combined UPI + IP verification report (/check name@ybl 8.8.8.8)" },
    { command: "handles", description: "List all known UPI handles and their PSP/bank" },
  ],
  configExtras: { upiHandles: UPI_HANDLES },
  commandsCode: String.raw`import { isIP } from "node:net";
import config from "./config.js";
import { escapeHtml, getJson, sendLongHtml } from "./kit.js";

const HANDLE_MAP = ${JSON.stringify(UPI_HANDLE_MAP)};

export const commandList = [
  ["verifyupi", "Validate a UPI ID and show indicative PSP/bank (/verifyupi name@ybl)"],
  ["ipinfo", "Look up an IP address (/ipinfo 8.8.8.8)"],
  ["check", "Combined UPI + IP verification report (/check name@ybl 8.8.8.8)"],
  ["handles", "List all known UPI handles and their PSP/bank"],
];

function pspFor(handle) {
  return HANDLE_MAP[handle] || "";
}

function checkVpa(raw) {
  const vpa = String(raw || "").trim().toLowerCase();
  const flags = [];
  if (!vpa) return { valid: false, vpa: "", reason: "Send a UPI ID like name@ybl.", flags: [] };
  if (vpa.length > 80) return { valid: false, vpa, reason: "UPI ID is too long (maximum 80 characters).", flags: [] };
  if (!/^[a-z0-9][a-z0-9._-]{1,60}@[a-z][a-z0-9]{1,30}$/.test(vpa)) {
    return { valid: false, vpa, reason: "Not a valid UPI ID format. Expected something like name@ybl or 9876543210@okaxis.", flags: [] };
  }
  const at = vpa.indexOf("@");
  const local = vpa.slice(0, at);
  const handle = vpa.slice(at + 1);
  const psp = pspFor(handle);
  if (!psp) flags.push("Handle @" + handle + " is not in the 36-handle reference list — double-check the spelling or treat it as unverified.");
  if (/^[0-9]+$/.test(local)) flags.push("Local part is numeric only (common for auto-generated VPAs; not proof of fraud).");
  if (local.length < 3) flags.push("Very short local part.");
  if (/(.)\1{4,}/.test(local)) flags.push("Long run of repeated characters in the local part.");
  if (/test|fake|dummy|scam|fraud|demo/.test(local)) flags.push("Local part contains a test-like word.");
  if (local.includes("..") || local.includes("--") || local.includes("__")) flags.push("Repeated separators in the local part.");
  return { valid: true, vpa, local, handle, psp, known: Boolean(psp), flags };
}

function vpaReport(result) {
  const lines = ["🔎 <b>UPI verification</b>", "", "Input: <code>" + escapeHtml(result.vpa) + "</code>"];
  if (!result.valid) {
    lines.push("Format: ❌ invalid", "Reason: " + escapeHtml(result.reason));
  } else {
    lines.push("Format: ✅ valid", "Local part: <code>" + escapeHtml(result.local) + "</code>", "Handle: <code>@" + escapeHtml(result.handle) + "</code>", "Indicative PSP/bank: <b>" + escapeHtml(result.psp || "Unknown handle") + "</b>");
    lines.push("", "<b>Risk signals</b>");
    if (result.flags.length) result.flags.forEach((f) => lines.push("⚠️ " + escapeHtml(f)));
    else lines.push("None at format level.");
  }
  lines.push("", "<i>Format and routing hints only — no bank API is contacted and this does not prove merchant authorization.</i>");
  return lines.join("\n");
}

async function lookupIp(ip) {
  const type = isIP(ip);
  if (!type) throw new Error("That is not a valid IPv4 or IPv6 address.");
  const data = await getJson("https://ipwho.is/" + encodeURIComponent(ip), {}, 12000);
  if (!data || data.success === false) throw new Error((data && data.message) || "IP lookup returned no data.");
  return data;
}

function ipReport(data) {
  const conn = data.connection || {};
  const tz = data.timezone || {};
  const sec = data.security || {};
  const lines = ["🌍 <b>IP lookup</b>", "", "IP: <code>" + escapeHtml(data.ip || "") + "</code>" + (data.type ? " (" + escapeHtml(data.type) + ")" : ""), "Location: " + escapeHtml([data.city, data.region, data.country].filter(Boolean).join(", ") || "Unknown") + (data.country_code ? " (" + escapeHtml(data.country_code) + ")" : "")];
  if (data.postal) lines.push("Postal: " + escapeHtml(data.postal));
  if (data.latitude != null && data.longitude != null) lines.push("Coordinates: " + escapeHtml(data.latitude) + ", " + escapeHtml(data.longitude));
  lines.push("", "<b>Network</b>", "ISP: " + escapeHtml(conn.isp || "Unknown"), "Organisation: " + escapeHtml(conn.org || "Unknown"), "ASN: " + escapeHtml(conn.asn ? "AS" + conn.asn : "Unknown") + (conn.domain ? " · " + escapeHtml(conn.domain) : ""));
  if (tz.id) lines.push("", "<b>Timezone</b>", escapeHtml(tz.id) + (tz.utc ? " (UTC" + escapeHtml(tz.utc) + ")" : ""));
  const flags = [];
  if (sec.proxy) flags.push("Proxy");
  if (sec.vpn) flags.push("VPN");
  if (sec.tor) flags.push("Tor");
  if (sec.hosting) flags.push("Hosting/datacenter");
  if (sec.anonymous) flags.push("Anonymous network");
  if (flags.length) lines.push("", "<b>Security flags</b>", "⚠️ " + escapeHtml(flags.join(", ")));
  else if (data.security) lines.push("", "<b>Security flags</b>", "None reported.");
  lines.push("", "<i>Public IP geolocation from ipwho.is — city-level accuracy varies by ISP.</i>");
  return lines.join("\n");
}

export async function registerHandlers(bot) {
  bot.command("verifyupi", async (ctx) => {
    const raw = String(ctx.payload || "").trim().split(/\s+/)[0] || "";
    if (!raw) { await ctx.reply("Usage: /verifyupi name@ybl\nExamples: /verifyupi 9876543210@okaxis · /verifyupi shop@paytm"); return; }
    await ctx.reply(vpaReport(checkVpa(raw)), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("ipinfo", async (ctx) => {
    const ip = String(ctx.payload || "").trim().split(/\s+/)[0] || "";
    if (!ip) { await ctx.reply("Usage: /ipinfo 8.8.8.8\nAccepts IPv4 and IPv6 addresses."); return; }
    if (!isIP(ip)) { await ctx.reply("That is not a valid IPv4 or IPv6 address. Example: /ipinfo 8.8.8.8"); return; }
    await ctx.sendChatAction("typing").catch(() => {});
    try {
      const data = await lookupIp(ip);
      await ctx.reply(ipReport(data), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("IP lookup failed: " + escapeHtml(String(error.message || error).slice(0, 160)));
    }
  });

  bot.command("check", async (ctx) => {
    const parts = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2) { await ctx.reply("Usage: /check UPI_ID IP\nExample: /check 9876543210@ybl 8.8.8.8"); return; }
    const vpa = checkVpa(parts[0]);
    const ip = parts[1];
    const ipValid = isIP(ip) !== 0;
    const lines = ["🧾 <b>UPI + IP verification report</b>", "", "<b>1. UPI ID</b>"];
    if (!vpa.valid) {
      lines.push("Input: <code>" + escapeHtml(vpa.vpa) + "</code>", "Format: ❌ invalid — " + escapeHtml(vpa.reason));
    } else {
      lines.push("Input: <code>" + escapeHtml(vpa.vpa) + "</code>", "Format: ✅ valid", "Handle: <code>@" + escapeHtml(vpa.handle) + "</code> → " + escapeHtml(vpa.psp || "unknown PSP/bank"));
      if (vpa.flags.length) vpa.flags.forEach((f) => lines.push("⚠️ " + escapeHtml(f)));
    }
    lines.push("", "<b>2. IP address</b>");
    let ipData = null;
    if (!ipValid) {
      lines.push("Input: <code>" + escapeHtml(ip) + "</code>", "Status: ❌ not a valid IPv4/IPv6 address.");
    } else {
      try {
        ipData = await lookupIp(ip);
        const conn = ipData.connection || {};
        lines.push("Input: <code>" + escapeHtml(ip) + "</code>", "Location: " + escapeHtml([ipData.city, ipData.region, ipData.country].filter(Boolean).join(", ") || "Unknown") + (ipData.country_code ? " (" + escapeHtml(ipData.country_code) + ")" : ""), "ISP: " + escapeHtml(conn.isp || "Unknown") + (conn.asn ? " · AS" + escapeHtml(conn.asn) : ""));
      } catch (error) {
        lines.push("Input: <code>" + escapeHtml(ip) + "</code>", "Lookup failed: " + escapeHtml(String(error.message || error).slice(0, 140)));
      }
    }
    lines.push("", "<b>3. Cross-checks</b>");
    const notes = [];
    if (vpa.valid && !vpa.known) notes.push("⚠️ UPI handle is not in the known reference table.");
    if (ipData) {
      const sec = ipData.security || {};
      const code = String(ipData.country_code || "").toUpperCase();
      if (code && code !== "IN") notes.push("⚠️ IP is geolocated in " + escapeHtml(code) + ", outside India — UPI handles are India-market VPAs, so the IP and the UPI ID do not line up geographically.");
      else if (code === "IN") notes.push("✅ IP is geolocated in India, consistent with UPI's market.");
      if (sec.proxy || sec.vpn || sec.tor || sec.hosting) notes.push("⚠️ IP has proxy/VPN/Tor/hosting flags — treat with caution.");
    }
    if (!notes.length) notes.push("No cross-check findings.");
    notes.forEach((n) => lines.push(n));
    lines.push("", "<i>Format, routing hints and public IP intelligence only — no bank API is contacted and no merchant authorization is proven.</i>");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("handles", async (ctx) => {
    const handles = Object.keys(HANDLE_MAP).sort();
    const lines = ["<b>Known UPI handles (" + handles.length + ")</b>", "Indicative PSP/bank mapping — handles can be issued through partner banks, so treat the mapping as a routing hint.", ""];
    handles.forEach((h) => lines.push("@<code>" + escapeHtml(h) + "</code> — " + escapeHtml(HANDLE_MAP[h])));
    await sendLongHtml(ctx, lines.join("\n"));
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Script Seller Tbc Bot (3 Stars)                                            */
/* -------------------------------------------------------------------------- */

const scriptSeller: TemplateDef = {
  id: "script-seller",
  name: "Script Seller Tbc Bot",
  description: "Sell and deliver script files automatically to buyers.",
  price: 3,
  category: "Business",
  tags: ["stars", "digital-goods", "store", "scripts"],
  origin: "telebot",
  featured: true,
  howItWorks:
    "A real Telegram Stars digital-goods store. The owner replies to any document, video, audio or photo with /addscript Title | price | description; the bot stores the file_id, price and description. /scripts and /script ID show the catalog with Buy buttons. /buy ID or the Buy button sends a native Telegram Stars (XTR) invoice via sendInvoice — Telegram handles the payment, pre_checkout_query validates the script and price, and successful_payment records the sale, notifies the owner and immediately delivers the file back to the buyer. Buyers re-download purchases anytime with /get ID or /mypurchases. /sales, /delscript and /paysupport cover owner reporting, delisting and payment support. Stars are Telegram's in-app currency with no external provider token needed.",
  commands: [
    { command: "scripts", description: "Browse scripts for sale" },
    { command: "script", description: "View a script (/script ID)" },
    { command: "buy", description: "Buy a script with Telegram Stars (/buy ID)" },
    { command: "get", description: "Re-download a purchased script (/get ID)" },
    { command: "mypurchases", description: "List the scripts you bought" },
    { command: "addscript", description: "Owner: reply to a file with /addscript Title | price | description" },
    { command: "delscript", description: "Owner: remove a script from sale (/delscript ID)" },
    { command: "sales", description: "Owner: sales summary and recent orders" },
    { command: "paysupport", description: "Payment and refund support contact" },
  ],
  configExtras: {},
  commandsCode: String.raw`import { message } from "telegraf/filters";
import config from "./config.js";
import { displayName, escapeHtml, loadStore, ownerOnly } from "./kit.js";

const store = loadStore("scriptseller", { scripts: [], sales: [], users: {}, scriptCounter: 0, saleCounter: 0 });
store.scripts = store.scripts || [];
store.sales = store.sales || [];
store.users = store.users || {};
store.scriptCounter = Number(store.scriptCounter) || 0;
store.saleCounter = Number(store.saleCounter) || 0;

function isOwner(ctx) { return ownerOnly(ctx, config); }

function ensureUser(from) {
  const id = String(from.id);
  let user = store.users[id];
  if (!user) {
    user = { id, name: displayName(from), username: from.username || "", purchases: [], createdAt: new Date().toISOString() };
    store.users[id] = user;
  } else {
    user.name = displayName(from);
    user.username = from.username || user.username || "";
  }
  return user;
}

function extractFile(msg) {
  if (!msg) return null;
  if (msg.document) return { fileId: msg.document.file_id, fileType: "document", fileName: msg.document.file_name || "script-file" };
  if (msg.video) return { fileId: msg.video.file_id, fileType: "video", fileName: msg.video.file_name || "script-video.mp4" };
  if (msg.audio) return { fileId: msg.audio.file_id, fileType: "audio", fileName: msg.audio.file_name || "script-audio.mp3" };
  if (Array.isArray(msg.photo) && msg.photo.length) { const p = msg.photo[msg.photo.length - 1]; return { fileId: p.file_id, fileType: "photo", fileName: "script-image.jpg" }; }
  return null;
}

async function deliver(telegram, chatId, script, caption) {
  const extra = { caption: String(caption || "").slice(0, 1000), parse_mode: "HTML" };
  if (script.fileType === "video") return telegram.sendVideo(chatId, script.fileId, extra);
  if (script.fileType === "audio") return telegram.sendAudio(chatId, script.fileId, extra);
  if (script.fileType === "photo") return telegram.sendPhoto(chatId, script.fileId, extra);
  return telegram.sendDocument(chatId, script.fileId, Object.assign({}, extra, { caption: (String(caption || "").slice(0, 900) + "\n📄 " + script.fileName).trim() }));
}

async function sendInvoiceTo(telegram, chatId, script, buyerId) {
  const label = String(script.title).slice(0, 32);
  return telegram.sendInvoice(chatId, {
    title: label,
    description: String(script.description || "Script file delivered automatically after payment.").slice(0, 255),
    payload: "script:" + script.id + ":" + buyerId,
    provider_token: "",
    currency: "XTR",
    prices: [{ label: label, amount: Number(script.price) }],
  });
}

function scriptKeyboard(script) {
  return { inline_keyboard: [[{ text: "Buy for " + script.price + " ⭐", callback_data: "script:buy:" + script.id }, { text: "Details", callback_data: "script:info:" + script.id }]] };
}

function scriptText(script) {
  return "📦 <b>" + escapeHtml(script.title) + "</b>\nPrice: <b>" + script.price + " ⭐</b> via Telegram Stars\n\n" + escapeHtml(script.description || "No description.") + "\n\nScript ID: #" + script.id + " · " + (script.sales || 0) + " sold\nBuy with /buy " + script.id + " or the button below.";
}

export const commandList = [
  ["scripts", "Browse scripts for sale"],
  ["script", "View a script (/script ID)"],
  ["buy", "Buy a script with Telegram Stars (/buy ID)"],
  ["get", "Re-download a purchased script (/get ID)"],
  ["mypurchases", "List the scripts you bought"],
  ["addscript", "Owner: reply to a file with /addscript Title | price | description"],
  ["delscript", "Owner: remove a script from sale (/delscript ID)"],
  ["sales", "Owner: sales summary and recent orders"],
  ["paysupport", "Payment and refund support contact"],
];

export async function registerHandlers(bot) {
  bot.command("scripts", async (ctx) => {
    const active = store.scripts.filter((s) => s.active);
    if (!active.length) { await ctx.reply("No scripts are for sale yet. The owner can add one by replying to a file with /addscript Title | price | description."); return; }
    const lines = ["🛒 <b>Scripts for sale</b>", ""];
    active.forEach((s) => lines.push("#" + s.id + " — <b>" + escapeHtml(s.title) + "</b> · " + s.price + " ⭐ • " + (s.sales || 0) + " sold"));
    lines.push("", "Tap Buy to pay with Telegram Stars, or use /script ID for details.");
    const rows = active.slice(0, 50).map((s) => [{ text: "#" + s.id + " " + s.title.slice(0, 28) + " — " + s.price + " ⭐", callback_data: "script:info:" + s.id }]);
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", reply_markup: { inline_keyboard: rows } });
  });

  bot.command("script", async (ctx) => {
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const script = store.scripts.find((s) => s.id === id && s.active);
    if (!script) { await ctx.reply("Script not found. Send /scripts to browse."); return; }
    await ctx.reply(scriptText(script), { parse_mode: "HTML", reply_markup: scriptKeyboard(script) });
  });

  bot.command("buy", async (ctx) => {
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const script = store.scripts.find((s) => s.id === id && s.active);
    if (!script) { await ctx.reply("Script not found or no longer for sale. Send /scripts to browse."); return; }
    ensureUser(ctx.from);
    store.save();
    try {
      await sendInvoiceTo(ctx.telegram, ctx.chat.id, script, ctx.from.id);
    } catch (error) {
      await ctx.reply("Could not create the Stars invoice right now. Make sure you started a private chat with the bot and try /buy " + script.id + " again.");
    }
  });

  bot.action(/^script:(info|buy):(\d+)$/, async (ctx) => {
    const kind = ctx.match[1];
    const id = Number(ctx.match[2]);
    const script = store.scripts.find((s) => s.id === id && s.active);
    await ctx.answerCbQuery().catch(() => {});
    if (!script) { await ctx.reply("That script is no longer for sale. Send /scripts to browse."); return; }
    if (kind === "info") { await ctx.reply(scriptText(script), { parse_mode: "HTML", reply_markup: scriptKeyboard(script) }); return; }
    ensureUser(ctx.from);
    store.save();
    try {
      await sendInvoiceTo(ctx.telegram, ctx.from.id, script, ctx.from.id);
    } catch (error) {
      await ctx.reply("Could not send the Stars invoice in a private chat. Open a private chat with the bot and send /buy " + script.id + ".");
    }
  });

  bot.on("pre_checkout_query", async (ctx) => {
    try {
      const q = ctx.preCheckoutQuery;
      const match = /^script:(\d+):(\d+)$/.exec(String(q.invoice_payload || ""));
      const script = match ? store.scripts.find((s) => s.id === Number(match[1]) && s.active) : null;
      const ok = Boolean(script) && q.currency === "XTR" && Number(q.total_amount) === Number(script.price) && String(q.from.id) === match[2];
      if (!ok) { await ctx.answerPreCheckoutQuery(false, "This script is no longer available at that price. Please pick it again from /scripts.").catch(() => {}); return; }
      await ctx.answerPreCheckoutQuery(true).catch(() => {});
    } catch (error) {
      await ctx.answerPreCheckoutQuery(false, "Could not verify this order. Please try again.").catch(() => {});
    }
  });

  bot.on(message("successful_payment"), async (ctx) => {
    const sp = ctx.message.successful_payment;
    const match = /^script:(\d+):(\d+)$/.exec(String(sp.invoice_payload || ""));
    if (!match) return;
    const script = store.scripts.find((s) => s.id === Number(match[1]));
    if (!script) return;
    const chargeId = String(sp.telegram_payment_charge_id || "");
    if (chargeId && store.sales.some((s) => s.chargeId === chargeId)) return;
    const user = ensureUser(ctx.from);
    store.saleCounter += 1;
    const sale = { id: store.saleCounter, scriptId: script.id, title: script.title, userId: user.id, name: user.name, username: user.username, amount: Number(sp.total_amount) || script.price, currency: sp.currency || "XTR", chargeId, providerChargeId: sp.provider_payment_charge_id || "", createdAt: new Date().toISOString() };
    store.sales.push(sale);
    script.sales = (script.sales || 0) + 1;
    user.purchases = [...new Set([...(user.purchases || []), script.id])];
    store.save();
    const receipt = "🧾 Payment: " + sale.amount + " ⭐ (Telegram Stars)\nOrder: #" + sale.id + (chargeId ? "\nCharge ID: " + chargeId : "");
    try {
      await deliver(bot.telegram, ctx.chat.id, script, "📦 <b>" + escapeHtml(script.title) + "</b>\n" + receipt);
    } catch (error) {
      await ctx.reply("✅ Payment received, but the file could not be delivered right now. Send /get " + script.id + " to retry, or contact the owner with /paysupport.").catch(() => {});
    }
    await ctx.reply("✅ <b>Thank you!</b> " + escapeHtml(script.title) + " is yours.\n" + receipt + "\nRe-download anytime with /get " + script.id + ".", { parse_mode: "HTML" }).catch(() => {});
    bot.telegram.sendMessage(config.ownerId, "💰 <b>New script sale #" + sale.id + "</b>\n" + escapeHtml(script.title) + " — " + sale.amount + " ⭐\nBuyer: " + escapeHtml(user.name) + (user.username ? " (@" + escapeHtml(user.username) + ")" : "") + " · <code>" + user.id + "</code>\nCharge: <code>" + escapeHtml(chargeId) + "</code>", { parse_mode: "HTML" }).catch(() => {});
  });

  bot.command("get", async (ctx) => {
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const script = store.scripts.find((s) => s.id === id);
    if (!script) { await ctx.reply("Script not found. See /mypurchases."); return; }
    const user = ensureUser(ctx.from);
    const owned = isOwner(ctx) || (user.purchases || []).includes(script.id);
    if (!owned) { await ctx.reply("You have not purchased this script yet. Buy it with /buy " + script.id + "."); return; }
    store.save();
    try {
      await deliver(bot.telegram, ctx.chat.id, script, "📦 <b>" + escapeHtml(script.title) + "</b>\nRe-download from your purchases.");
    } catch (error) {
      await ctx.reply("Could not deliver the file right now. Please try again later or contact the owner with /paysupport.");
    }
  });

  bot.command("mypurchases", async (ctx) => {
    const user = ensureUser(ctx.from);
    store.save();
    const ids = user.purchases || [];
    if (!ids.length) { await ctx.reply("You have not purchased any scripts yet. Send /scripts to see what is for sale."); return; }
    const lines = ["🧾 <b>Your purchases</b>", ""];
    ids.forEach((id) => {
      const script = store.scripts.find((s) => s.id === id);
      if (script) lines.push("#" + script.id + " — " + escapeHtml(script.title) + " · re-download with /get " + script.id);
    });
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("addscript", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can add scripts."); return; }
    const target = ctx.message && ctx.message.reply_to_message;
    const file = extractFile(target);
    if (!file) { await ctx.reply("Reply to a document, video, audio file or photo with:\n/addscript Title | price | description\nExample: /addscript Auto Reply Pack | 25 | 12 ready-made auto-reply templates."); return; }
    const raw = String(ctx.payload || "").trim();
    const parts = raw.split("|").map((p) => p.trim());
    if (parts.length < 2 || !parts[0]) { await ctx.reply("Usage (as a reply to the file): /addscript Title | price | description"); return; }
    const price = Math.round(Number(String(parts[1]).replace(/[^0-9]/g, "")));
    if (!Number.isFinite(price) || price < 1 || price > 100000) { await ctx.reply("Price must be a whole number of Stars between 1 and 100000, for example 25."); return; }
    const title = parts[0].slice(0, 60);
    const description = (parts.slice(2).join(" | ") || "Delivered automatically after payment.").slice(0, 400);
    store.scriptCounter += 1;
    const script = { id: store.scriptCounter, title, price, description, fileId: file.fileId, fileType: file.fileType, fileName: file.fileName, ownerId: String(ctx.from.id), active: true, sales: 0, createdAt: new Date().toISOString() };
    store.scripts.push(script);
    store.save();
    await ctx.reply("✅ Script #" + script.id + " listed: <b>" + escapeHtml(title) + "</b> — " + price + " ⭐\nFile: " + escapeHtml(file.fileType) + " · " + escapeHtml(file.fileName) + "\n\nBuyers can now find it in /scripts.", { parse_mode: "HTML" });
  });

  bot.command("delscript", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can remove scripts."); return; }
    const id = Number(String(ctx.payload || "").trim().replace(/^#/, ""));
    const script = store.scripts.find((s) => s.id === id && s.active);
    if (!script) { await ctx.reply("No active script with that ID."); return; }
    script.active = false;
    script.removedAt = new Date().toISOString();
    store.save();
    await ctx.reply("🗑 Script #" + id + " (" + script.title + ") removed from sale. Buyers who already paid can still use /get " + id + ".");
  });

  bot.command("sales", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can view sales."); return; }
    const total = store.sales.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    const lines = ["💼 <b>Sales</b>", "", "Total sales: " + store.sales.length, "Total Stars earned: " + total + " ⭐", "Active scripts: " + store.scripts.filter((s) => s.active).length];
    if (store.sales.length) {
      lines.push("", "<b>Recent</b>");
      store.sales.slice(-10).reverse().forEach((s) => lines.push("#" + s.id + " · " + escapeHtml(s.title) + " · " + s.amount + " ⭐ · " + escapeHtml(s.name || "Buyer") + " · " + escapeHtml(String(s.createdAt).slice(0, 10))));
    }
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("paysupport", async (ctx) => {
    await ctx.reply("💳 <b>Payment support</b>\n\nAll purchases are digital goods paid with Telegram Stars (XTR) through Telegram's in-app payment system.\nIf a file failed to deliver, first try /get SCRIPT_ID or /mypurchases. For refunds or other payment problems, contact the bot owner: <code>" + escapeHtml(String(config.ownerId)) + "</code> and include your charge ID from the receipt.\n\nTelegram's Stars terms apply to every payment.", { parse_mode: "HTML" });
  });
}
`,
};

export const businessBTemplates: TemplateDef[] = [netflixRefer, youtubeRefer, upiVerificationIp, scriptSeller];
