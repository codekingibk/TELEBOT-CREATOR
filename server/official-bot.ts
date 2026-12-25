import { randomInt } from "crypto";
import { Telegraf } from "telegraf";
import { message } from "telegraf/filters";
import { chatCompletion, TRANSPORT_ENCODING_NOTE } from "./ai";
import { CAPABILITIES, verifyBotToken } from "./agent";
import { createBotProject, validateBotName, validateBotOwnerId, validateBotToken } from "./builder";
import { config } from "./config";
import { HttpError } from "./errors";
import {
  MAX_RUNNING_PER_USER,
  MAX_RUNNING_TOTAL,
  installProject,
  runningCountForUser,
  runningStats,
  startProject,
} from "./runner";
import {
  addActivity,
  findProjectById,
  findUserById,
  getPersistenceMode,
  projectsForUser,
  publicUser,
  saveState,
  state,
  type UserRecord,
} from "./store";

interface OfficialStatus {
  enabled: boolean;
  running: boolean;
  username: string;
  startedAt: string | null;
  lastError: string | null;
  handled: number;
}

const status: OfficialStatus = {
  enabled: Boolean(config.telegramBotToken),
  running: false,
  username: config.officialBotUsername,
  startedAt: null,
  lastError: null,
  handled: 0,
};

let bot: Telegraf | null = null;
let retryTimer: NodeJS.Timeout | null = null;
let stopped = false;
let generation = 0;
let attempt = 0;
const RETRY_BASE_MS = 10_000;
const RETRY_MAX_MS = 60_000;
const lastTextAt = new Map<number, number>();

/* ------------------------------ account linking ------------------------------ */

const LINK_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const LINK_CODE_TTL_MS = 10 * 60_000;
const linkCodes = new Map<string, { userId: string; expiresAt: number }>();

function pruneLinkCodes(): void {
  const now = Date.now();
  for (const [code, entry] of linkCodes) {
    if (entry.expiresAt <= now) linkCodes.delete(code);
  }
}

function generateLinkCode(): string {
  let code = "";
  for (let i = 0; i < 6; i += 1) code += LINK_CODE_ALPHABET[randomInt(0, LINK_CODE_ALPHABET.length)];
  return code;
}

export function createTelegramLinkCode(userId: string): {
  code: string;
  expiresAt: string;
  expiresInSeconds: number;
  deepLink: string;
  botUsername: string;
  botUrl: string;
} {
  pruneLinkCodes();
  for (const [code, entry] of linkCodes) {
    if (entry.userId === userId) linkCodes.delete(code);
  }
  let code = generateLinkCode();
  while (linkCodes.has(code)) code = generateLinkCode();
  const expiresAt = Date.now() + LINK_CODE_TTL_MS;
  linkCodes.set(code, { userId, expiresAt });
  return {
    code,
    expiresAt: new Date(expiresAt).toISOString(),
    expiresInSeconds: Math.round(LINK_CODE_TTL_MS / 1000),
    deepLink: `https://t.me/${config.officialBotUsername}?start=link_${code}`,
    botUsername: config.officialBotUsername,
    botUrl: config.officialBotUrl,
  };
}

function normalizeLinkCode(raw: string): string {
  return String(raw || "")
    .trim()
    .replace(/^link[_\s-]*/i, "")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 12);
}

async function consumeLinkCode(rawCode: string, telegramId: number, telegramUsername?: string): Promise<UserRecord | null> {
  const code = normalizeLinkCode(rawCode);
  if (!code) return null;
  const entry = linkCodes.get(code);
  if (!entry) return null;
  linkCodes.delete(code);
  if (entry.expiresAt <= Date.now()) return null;
  const user = findUserById(entry.userId);
  if (!user) return null;
  const tgId = String(telegramId);
  for (const other of state.users) {
    if (other.id !== user.id && other.telegramId && String(other.telegramId) === tgId) other.telegramId = null;
  }
  user.telegramId = tgId;
  user.updatedAt = new Date().toISOString();
  await saveState();
  await addActivity("account", `Linked Telegram account${telegramUsername ? ` (@${telegramUsername})` : ""}`, user.id, null);
  return user;
}

function linkedUser(telegramId: number | undefined): UserRecord | undefined {
  if (!telegramId) return undefined;
  const id = String(telegramId);
  return state.users.find((u) => u.telegramId && String(u.telegramId) === id);
}

/* ------------------------------- build sessions ------------------------------ */

type BuildStep = "description" | "name" | "token" | "ownerId" | "emojis" | "confirm";

interface BuildSession {
  step: BuildStep;
  userId: string;
  description?: string;
  name?: string;
  token?: string;
  tokenUsername?: string;
  tokenWarning?: string;
  ownerId?: string;
  emojis?: boolean;
  updatedAt: number;
}

const buildSessions = new Map<number, BuildSession>();
const SESSION_TTL_MS = 15 * 60_000;

function freshSession(key: number, userId: string): BuildSession {
  const session: BuildSession = { step: "description", userId, updatedAt: Date.now() };
  buildSessions.set(key, session);
  return session;
}

function getSession(key: number): BuildSession | null {
  const session = buildSessions.get(key);
  if (!session) return null;
  if (Date.now() - session.updatedAt > SESSION_TTL_MS) {
    buildSessions.delete(key);
    return null;
  }
  return session;
}

function clearRetryTimer(): void {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

// Telegram/Telegraf errors embed the bot token in the request URL
// (https://api.telegram.org/bot<token>/getMe). Never expose or log that raw.
function safeErrorMessage(error: unknown): string {
  let message = String((error as any)?.message ?? error ?? "Unknown error");
  const token = config.telegramBotToken;
  if (token) message = message.split(token).join("[redacted]");
  return message.replace(/\b\d{6,}:[A-Za-z0-9_-]{20,}\b/g, "[redacted]").replace(/\/bot[^/\s"']+/g, "/bot[redacted]");
}

function scheduleOfficialBotRetry(): void {
  if (stopped || retryTimer) return;
  const delay = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.min(attempt, 3));
  attempt += 1;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (stopped) return;
    launchOfficialBot();
  }, delay);
}

export function officialBotStatus(): OfficialStatus {
  return { ...status };
}

function websiteButton() {
  return {
    reply_markup: {
      inline_keyboard: [[{ text: "Open TeleBot Creator", url: config.websiteUrl }]],
    },
  };
}

function workspaceUrl(projectId: string): string {
  return `${config.websiteUrl}/app/projects/${projectId}`;
}

const HELP_TEXT = [
  "TeleBot Creator official bot",
  "",
  "Build and manage bots right here in Telegram:",
  "/build - create a new bot step by step (description, name, token, owner ID, emojis)",
  "/cancel - cancel a bot build in progress",
  "/link <code> - connect your website account with a one-time code from the dashboard",
  "/unlink - disconnect your website account",
  "/projects - list your bots and their status",
  "/credits - check your credit balance",
  "",
  "Other commands:",
  "/start - welcome and quick links",
  "/help - list commands",
  "/id - get your Telegram user ID and chat ID",
  "/tools - what TeleBot Creator can build",
  "/status - service status and pricing",
  "/ask <question> - ask the AI assistant anything",
  "/website - open the website",
  "",
  "Or just send me a message and I will answer with AI.",
  "you can also use our services on telegram via @Telebot_officialBot",
].join("\n");

const LINK_INTRO = [
  "To build bots here, link your TeleBot Creator account first:",
  "",
  `1. Open ${config.websiteUrl}/app (or /app/new) and press "Link Telegram".`,
  "2. Copy the one-time code shown on the website.",
  "3. Send it here as: /link CODE",
  "",
  "Codes expire after 10 minutes and work once.",
].join("\n");

async function askOfficialAi(prompt: string): Promise<string> {
  const settings = state.settings;
  const reply = await chatCompletion(
    [
      {
        role: "system",
        content:
          "You are the official assistant for TeleBot Creator, a website that turns natural-language ideas into running Telegram bots. " +
          `Website: ${config.websiteUrl}. Features: dashboard, project generation (package.json, config.js, index.js, commands.js), file manager, live terminal, AI assistant with applyable patches, credits and admin controls. ` +
          "Users can also build bots directly inside this Telegram bot after linking their website account: send /link CODE with a one-time code from the website dashboard, then /build to create a bot step by step (description, name, BotFather token, owner ID, emojis on/off). /projects lists their bots and /credits shows their balance. " +
          `Pricing: generation ${settings.generationCost} credits, chat ${settings.chatCost}, debug ${settings.debugCost}; new accounts get ${settings.signupCredits} credits. ` +
          "Supported bot capabilities: " + CAPABILITIES.map((c) => c.label).join(", ") + ". " +
          "Answer helpfully and concisely in plain text (max 900 characters). If asked for your Telegram ID or user ID, tell them to use /id. " +
          "Do not claim to perform actions on the website. You cannot start or edit bots yourself in chat - direct users to /build, /projects or the website. " +
          TRANSPORT_ENCODING_NOTE,
      },
      { role: "user", content: prompt.slice(0, 1200) },
    ],
    { timeoutMs: 24000, temperature: 0.6, maxTokens: 500 }
  );
  return reply.slice(0, 3500);
}

function maintenanceActive(): boolean {
  return state.settings.maintenanceEnabled;
}

async function startBuildFlow(ctx: any, user: UserRecord): Promise<void> {
  if (maintenanceActive() && !user.isAdmin) {
    await ctx.reply(state.settings.maintenanceMessage || "TeleBot Creator is under maintenance. Please try again shortly.");
    return;
  }
  freshSession(ctx.from.id, user.id);
  const settings = state.settings;
  const costText = user.isAdmin ? "free (admin)" : `${settings.generationCost} credits`;
  await ctx.reply(
    [
      "🛠 Build a new Telegram bot",
      "",
      "I will ask 5 quick questions. Send /cancel anytime to stop.",
      "",
      "1/5 — Describe your bot in plain English: what should it do, which features does it need? (at least 10 characters)",
      "",
      `Generating costs ${costText}. Your balance: ${user.isAdmin ? "unlimited" : `${user.credits} credits`}.`,
    ].join("\n")
  );
}

function buildSummary(session: BuildSession, user: UserRecord): string {
  const cost = state.settings.generationCost;
  const balance = user.isAdmin ? "unlimited" : `${user.credits} credits`;
  const after = user.isAdmin ? "unlimited" : `${Math.max(0, user.credits - cost)} credits`;
  const tokenLine = session.tokenUsername ? `verified ✓ (@${session.tokenUsername})` : "verified";
  const lines = [
    "Ready to generate your bot 🚀",
    "",
    `Name: ${session.name}`,
    `Description: ${session.description}`,
    `Token: ${tokenLine} — stored server-side, never written to generated files`,
    `Owner ID: ${session.ownerId}`,
    `Emojis in replies: ${session.emojis ? "yes ✨" : "no"}`,
    "",
    `Cost: ${user.isAdmin ? "0 (admin)" : `${cost} credits`} · Balance after: ${after} (now ${balance})`,
  ];
  if (!user.isAdmin && user.credits < cost) {
    lines.push("", `⚠️ You need ${cost - user.credits} more credits. Ask an admin to top up your account, or use the website.`);
  }
  lines.push("", 'Send "yes" to generate the bot, or /cancel to abort.');
  return lines.join("\n");
}

async function handleBuildStep(ctx: any, session: BuildSession, text: string): Promise<void> {
  const key = ctx.from.id as number;
  const user = linkedUser(key);
  if (!user || user.id !== session.userId) {
    buildSessions.delete(key);
    await ctx.reply("Your linked account changed. Send /link CODE to reconnect, then /build again.");
    return;
  }

  if (session.step === "description") {
    if (text.length < 10) {
      await ctx.reply("Please describe your bot in at least 10 characters. Example: A study group helper that saves notes, runs polls, sets reminders and tells jokes.");
      return;
    }
    if (text.length > 3000) {
      await ctx.reply("That description is too long. Keep it under 3000 characters.");
      return;
    }
    session.description = text;
    session.step = "name";
    session.updatedAt = Date.now();
    await ctx.reply('Got it. 2/5 — What should your bot be called? Send a name between 2 and 60 characters (for example "StudyMate").');
    return;
  }

  if (session.step === "name") {
    try {
      session.name = validateBotName(text);
    } catch (error: any) {
      await ctx.reply(error?.message || "Bot name must be between 2 and 60 characters.");
      return;
    }
    session.step = "token";
    session.updatedAt = Date.now();
    await ctx.reply(
      [
        "3/5 — Now send your bot token from @BotFather.",
        "",
        "Open @BotFather → /newbot → copy the full token (it looks like 123456789:AAF...).",
        "I will delete your token message here right after reading it. It is stored server-side and never written into the generated files.",
        "Send /cancel to stop.",
      ].join("\n")
    );
    return;
  }

  if (session.step === "token") {
    let token: string;
    try {
      token = validateBotToken(text);
    } catch (error: any) {
      await ctx.reply(error?.message || "That does not look like a Telegram bot token. Copy the full token from @BotFather and send it again.");
      return;
    }
    await ctx.deleteMessage().catch(() => {});
    await ctx.sendChatAction("typing").catch(() => {});
    const verification = await verifyBotToken(token);
    if (!verification.ok) {
      await ctx.reply(`❌ ${verification.error || "Telegram rejected this bot token."}\n\nCheck the token with @BotFather and send it again, or /cancel.`);
      return;
    }
    session.token = token;
    session.tokenUsername = verification.username;
    session.tokenWarning = verification.warning;
    session.step = "ownerId";
    session.updatedAt = Date.now();
    const verified = verification.username ? `Verified: @${verification.username}` : "Token format accepted (Telegram could not be reached to verify right now).";
    await ctx.reply(
      [
        `✅ ${verified}`,
        "",
        `4/5 — Send the numeric Telegram user ID that should own the bot (for owner-only commands like /admin and /broadcast).`,
        `Send "me" to use your own ID: ${ctx.from.id}`,
      ].join("\n")
    );
    return;
  }

  if (session.step === "ownerId") {
    let ownerId: string;
    if (/^(me|my|self|default|mine)$/i.test(text.trim())) {
      ownerId = String(ctx.from.id);
    } else {
      try {
        ownerId = validateBotOwnerId(text);
      } catch (error: any) {
        await ctx.reply(error?.message || "Owner ID must be a numeric Telegram user ID. Send \"me\" to use your own ID.");
        return;
      }
    }
    session.ownerId = ownerId;
    session.step = "emojis";
    session.updatedAt = Date.now();
    await ctx.reply("5/5 — Should the generated bot use emojis in its replies (start, help, notes, reminders, polls and more)?\n\nReply yes or no.");
    return;
  }

  if (session.step === "emojis") {
    const answer = text.trim().toLowerCase();
    let emojis: boolean | null = null;
    if (/^(y|yes|yeah|yep|on|true|1|emoji|emojis|👍|✅)$/i.test(answer)) emojis = true;
    else if (/^(n|no|nope|off|false|0|plain|👎|❌)$/i.test(answer)) emojis = false;
    if (emojis === null) {
      await ctx.reply("Please reply yes or no — should the bot use emojis in its replies?");
      return;
    }
    session.emojis = emojis;
    session.step = "confirm";
    session.updatedAt = Date.now();
    await ctx.reply(buildSummary(session, user));
    return;
  }

  // confirm
  const answer = text.trim().toLowerCase();
  if (/^(no|n|nope|abort)$/i.test(answer)) {
    buildSessions.delete(key);
    await ctx.reply("No problem — build cancelled. Send /build whenever you want to try again.");
    return;
  }
  if (!/^(y|yes|yeah|yep|confirm|build|go|✅)$/i.test(answer)) {
    await ctx.reply('Send "yes" to generate the bot, or /cancel to abort.');
    return;
  }
  if (!session.description || !session.name || !session.token || !session.ownerId || session.emojis === undefined) {
    buildSessions.delete(key);
    await ctx.reply("Something was missing from this build. Send /build to start again.");
    return;
  }
  if (maintenanceActive() && !user.isAdmin) {
    buildSessions.delete(key);
    await ctx.reply(state.settings.maintenanceMessage || "TeleBot Creator is under maintenance. Please try again shortly.");
    return;
  }
  // Consume the session before the slow generation so a double "yes" cannot double-charge.
  buildSessions.delete(key);
  await ctx.sendChatAction("typing").catch(() => {});
  await ctx.reply(`⏳ Planning and generating "${session.name}" — this usually takes 5–20 seconds.`);
  try {
    const result = await createBotProject({
      user,
      name: session.name,
      description: session.description,
      token: session.token,
      ownerId: session.ownerId,
      emojis: session.emojis,
      source: "official-bot",
    });
    const freshUser = findUserById(user.id) || user;
    const project = result.project;
    const lines = [
      `✅ Your bot "${project.name}" is ready!`,
      "",
      `Telegram bot: @${project.username}`,
      `Owner ID: ${project.ownerId}`,
      `Emojis in replies: ${project.blueprint.emojis ? "enabled ✨" : "disabled"}`,
      `Planner: ${project.blueprint.planner === "ai" ? "AI" : "built-in"}`,
      `Files generated: ${Object.keys(project.files).length}`,
      freshUser.isAdmin
        ? "Credits: unlimited (admin)"
        : `Credits left: ${freshUser.credits}`,
      "",
      "Next: install dependencies and launch it right here, open it in Telegram, then send /start to your bot. You can edit every file on the website.",
    ];
    const markup = {
      inline_keyboard: [
        [{ text: "▶️ Install & start bot", callback_data: `buildstart:${project.id}` }],
        [{ text: "Open in TeleBot Creator", url: workspaceUrl(project.id) }],
      ],
    };
    await ctx.reply(lines.join("\n"), { reply_markup: markup } as any);
  } catch (error: any) {
    const messageText = error instanceof HttpError ? error.message : error?.message || "Could not generate the bot.";
    await ctx.reply(`❌ ${messageText}\n\nNothing was charged if generation failed. Send /build to try again.`);
  }
}

async function handleBuildStartAction(ctx: any, projectId: string): Promise<void> {
  const key = ctx.from?.id;
  const user = linkedUser(key);
  const project = findProjectById(projectId);
  if (!user || !project || project.userId !== user.id) {
    await ctx.answerCbQuery("This bot is not linked to your Telegram account.").catch(() => {});
    return;
  }
  if (maintenanceActive() && !user.isAdmin) {
    await ctx.answerCbQuery(state.settings.maintenanceMessage || "Maintenance mode is on.").catch(() => {});
    return;
  }
  await ctx.answerCbQuery("Installing and starting your bot...").catch(() => {});
  const chatId = ctx.chat?.id ?? key;
  if (project.status === "running") {
    await ctx.telegram.sendMessage(chatId, `@${project.username} is already running. Open Telegram and send /start to it.`).catch(() => {});
    return;
  }
  if (runningCountForUser(project.userId) >= MAX_RUNNING_PER_USER) {
    await ctx.telegram.sendMessage(chatId, `You can run at most ${MAX_RUNNING_PER_USER} bots at the same time. Stop one on the website first.`).catch(() => {});
    return;
  }
  if (runningStats().total >= MAX_RUNNING_TOTAL) {
    await ctx.telegram.sendMessage(chatId, "The server is at its running-bot limit right now. Please try again in a moment.").catch(() => {});
    return;
  }
  try {
    const installed = await installProject(project);
    if (!installed.ok) {
      await ctx.telegram.sendMessage(chatId, `❌ Could not install dependencies: ${installed.error || "npm install failed."}`).catch(() => {});
      return;
    }
    await startProject(project);
    if (project.status === "error") {
      await ctx.telegram.sendMessage(chatId, `❌ The bot failed to start: ${project.lastError || "unknown error"}\n\nOpen the website workspace to check the logs.`).catch(() => {});
      return;
    }
    await ctx.telegram
      .sendMessage(
        chatId,
        [
          `🚀 @${project.username} is starting now!`,
          "",
          `Open https://t.me/${project.username} and send /start.`,
          `Watch logs and edit files: ${workspaceUrl(project.id)}`,
        ].join("\n")
      )
      .catch(() => {});
  } catch (error: any) {
    await ctx.telegram.sendMessage(chatId, `❌ ${error?.message || "Could not start the bot right now."}`).catch(() => {});
  }
}

async function projectsReply(ctx: any): Promise<void> {
  const user = linkedUser(ctx.from?.id);
  if (!user) {
    await ctx.reply(LINK_INTRO, websiteButton());
    return;
  }
  const list = projectsForUser(user.id);
  if (list.length === 0) {
    await ctx.reply(`You have no bots yet, ${user.username}. Send /build to create your first one right here.`);
    return;
  }
  const lines = [`🤖 Your bots (${list.length}) — balance: ${user.isAdmin ? "unlimited" : `${user.credits} credits`}`, ""];
  for (const project of list.slice(0, 12)) {
    const icon = project.status === "running" ? "🟢" : project.status === "error" ? "🔴" : "⚪";
    lines.push(`${icon} ${project.name} — @${project.username} · ${project.status}${project.blueprint?.emojis ? " · emojis on" : ""}`);
  }
  lines.push("", `Manage, edit and view logs on the website: ${config.websiteUrl}/app/projects`);
  const buttons = list.slice(0, 6).map((p) => [{ text: `Open ${p.name}`, url: workspaceUrl(p.id) }]);
  await ctx.reply(lines.join("\n"), { reply_markup: { inline_keyboard: buttons } } as any);
}

export function startOfficialBot(): void {
  if (!config.telegramBotToken) {
    console.log("[official-bot] TELEGRAM_BOT_TOKEN is not set - official bot disabled.");
    return;
  }
  stopped = false;
  clearRetryTimer();
  launchOfficialBot();
}

function launchOfficialBot(): void {
  if (stopped) return;
  const myGen = ++generation;
  try {
    const options: any = { handlerTimeout: 90000 };
    if (config.telegramApiBase !== "https://api.telegram.org") {
      options.telegram = { apiRoot: config.telegramApiBase };
    }
    const instance = new Telegraf(config.telegramBotToken, options);
    bot = instance;

    bot.use(async (_ctx, next) => {
      status.handled += 1;
      await next();
    });

    bot.start(async (ctx) => {
      const name = ctx.from?.first_name || "there";
      const payload = String((ctx as any).startPayload || (ctx as any).payload || "").trim();
      if (/^link[_\s-]/i.test(payload)) {
        const linked = await consumeLinkCode(payload, ctx.from!.id, ctx.from?.username);
        if (linked) {
          await ctx.reply(
            [
              `✅ Linked to TeleBot Creator account "${linked.username}".`,
              linked.isAdmin ? "Credits: unlimited (admin)" : `Credits: ${linked.credits}`,
              "",
              "Send /build to create a bot right here, or /projects to see your bots.",
            ].join("\n")
          );
          return;
        }
        await ctx.reply("That link code is invalid or expired. Generate a fresh code on the website dashboard and send /link CODE here.\n\n" + LINK_INTRO, websiteButton());
        return;
      }
      const text = [
        `Hi ${name}! Welcome to the official TeleBot Creator bot.`,
        "",
        "You can create and manage Telegram bots right here:",
        "🛠 /build — create a bot step by step (name, description, BotFather token, owner ID, emojis on/off)",
        "🔗 /link CODE — connect your TeleBot Creator website account (one-time code from the dashboard)",
        "📋 /projects — list your bots and their status",
        "⚡ /credits — check your balance",
        "",
        `Prefer the website? Describe a bot idea there and TeleBot Creator generates working files, installs dependencies, runs it and lets you edit everything live: ${config.websiteUrl}`,
        "",
        "Use /help to see what I can do here.",
        "you can also use our services on telegram via @Telebot_officialBot",
      ].join("\n");
      await ctx.reply(text, websiteButton());
    });

    bot.help(async (ctx) => {
      await ctx.reply(HELP_TEXT, websiteButton());
    });

    bot.command("link", async (ctx) => {
      const payload = String((ctx as any).payload || "").trim();
      const tgId = ctx.from?.id;
      if (!tgId) return;
      if (!payload) {
        const existing = linkedUser(tgId);
        if (existing) {
          await ctx.reply(
            `This Telegram account is already linked to "${existing.username}"${existing.isAdmin ? " (admin)" : ` — ${existing.credits} credits`}.\n\nSend /build to create a bot or /projects to see your bots. To switch accounts, generate a new code on the website and send /link CODE.`
          );
          return;
        }
        await ctx.reply(LINK_INTRO, websiteButton());
        return;
      }
      await ctx.deleteMessage().catch(() => {});
      const user = await consumeLinkCode(payload, tgId, ctx.from?.username);
      if (!user) {
        await ctx.reply("❌ That link code is invalid or has expired.\n\nOpen the website dashboard, press \"Link Telegram\" for a fresh code, then send /link CODE here.", websiteButton());
        return;
      }
      await ctx.reply(
        [
          `✅ Linked to TeleBot Creator account "${user.username}".`,
          user.isAdmin ? "Credits: unlimited (admin)" : `Credits: ${user.credits}`,
          "",
          "You can now create bots right here with /build, see them with /projects, or check your balance with /credits.",
        ].join("\n")
      );
    });

    bot.command("unlink", async (ctx) => {
      const user = linkedUser(ctx.from?.id);
      if (!user) {
        await ctx.reply("This Telegram account is not linked to any TeleBot Creator account.");
        return;
      }
      user.telegramId = null;
      user.updatedAt = new Date().toISOString();
      if (ctx.from?.id) buildSessions.delete(ctx.from.id);
      await saveState();
      await addActivity("account", `Unlinked Telegram account${ctx.from?.username ? ` (@${ctx.from.username})` : ""}`, user.id, null);
      await ctx.reply(`✅ Unlinked from "${user.username}". Your bots and credits stay on the website. Send /link CODE to connect again.`);
    });

    bot.command("build", async (ctx) => {
      const tgId = ctx.from?.id;
      if (!tgId) return;
      if ((ctx.chat as any)?.type && (ctx.chat as any).type !== "private") {
        await ctx.reply(`Open a private chat with me to build a bot: https://t.me/${config.officialBotUsername}?start=build`);
        return;
      }
      const user = linkedUser(tgId);
      if (!user) {
        await ctx.reply("🔗 " + LINK_INTRO, websiteButton());
        return;
      }
      await startBuildFlow(ctx, user);
    });

    bot.command("cancel", async (ctx) => {
      const tgId = ctx.from?.id;
      if (!tgId) return;
      if (buildSessions.delete(tgId)) {
        await ctx.reply("Build cancelled. Send /build whenever you want to start again.");
      } else {
        await ctx.reply("Nothing to cancel. Send /build to create a bot.");
      }
    });

    bot.command("projects", async (ctx) => {
      await projectsReply(ctx);
    });

    bot.command("credits", async (ctx) => {
      const user = linkedUser(ctx.from?.id);
      if (!user) {
        await ctx.reply(LINK_INTRO, websiteButton());
        return;
      }
      const fresh = publicUser(user);
      const settings = state.settings;
      await ctx.reply(
        [
          `⚡ Credits for "${fresh.username}": ${fresh.isAdmin ? "unlimited (admin)" : `${fresh.credits} credits`}`,
          "",
          `Generating a bot costs ${settings.generationCost} credits (on the website or here via /build). AI assistant replies cost ${settings.chatCost}, debug replies ${settings.debugCost}.`,
        ].join("\n"),
        websiteButton()
      );
    });

    bot.command("id", async (ctx) => {
      const lines = [
        `Your Telegram user ID: ${ctx.from?.id ?? "unknown"}`,
        `Chat ID: ${ctx.chat?.id ?? "unknown"}`,
      ];
      if (ctx.from?.username) lines.push(`Username: @${ctx.from.username}`);
      lines.push("", "Use your user ID as the Owner ID when creating a bot.");
      await ctx.reply(lines.join("\n"));
    });

    bot.command("website", async (ctx) => {
      await ctx.reply(`Open TeleBot Creator: ${config.websiteUrl}\nPrivacy policy: ${config.websiteUrl}/privacy`, websiteButton());
    });

    bot.command("tools", async (ctx) => {
      const list = CAPABILITIES.map((c) => `- ${c.label}: ${c.description}`).join("\n");
      await ctx.reply(
        `TeleBot Creator bots can include:\n${list}\n\nDescribe the mix you want on the website — or right here with /build — and the agent wires it together.\n${config.websiteUrl}`,
        websiteButton()
      );
    });

    bot.command("status", async (ctx) => {
      const settings = state.settings;
      const lines = [
        "TeleBot Creator status",
        "",
        "Service: online",
        `Website: ${config.websiteUrl}`,
        `Storage: ${getPersistenceMode() === "postgres" ? "PostgreSQL" : "local file store"}`,
        settings.maintenanceEnabled ? `Maintenance mode is ON: ${settings.maintenanceMessage}` : "Maintenance mode: off",
        "",
        `Pricing: generate ${settings.generationCost}, chat ${settings.chatCost}, debug ${settings.debugCost} credits. New accounts get ${settings.signupCredits}.`,
        "Build right here: /link CODE from the website dashboard, then /build.",
      ];
      await ctx.reply(lines.join("\n"), websiteButton());
    });

    bot.command("privacy", async (ctx) => {
      await ctx.reply(`Read the privacy policy here: ${config.websiteUrl}/privacy`);
    });

    bot.command("ask", async (ctx) => {
      const prompt = String((ctx as any).payload || "").trim();
      if (!prompt) {
        await ctx.reply("Ask me anything: /ask How do I create a weather bot?");
        return;
      }
      await ctx.sendChatAction("typing").catch(() => {});
      try {
        const reply = await askOfficialAi(prompt);
        await ctx.reply(reply);
      } catch (error: any) {
        console.error("[official-bot] AI request failed:", error.message);
        await ctx.reply("The AI service is busy right now. Please try again in a moment.");
      }
    });

    bot.action(/^buildstart:([0-9a-f-]{36})$/, async (ctx) => {
      const match = String((ctx.callbackQuery as any)?.data || "").match(/^buildstart:([0-9a-f-]{36})$/);
      if (!match) return;
      await handleBuildStartAction(ctx, match[1]);
    });

    bot.on(message("text"), async (ctx) => {
      const text = (ctx.message.text || "").trim();
      if (!text) return;
      if (text.startsWith("/")) {
        await ctx.reply("I don't know that command. Use /help to see what I can do.");
        return;
      }
      const userId = ctx.from?.id ?? 0;
      const session = getSession(userId);
      if (session) {
        if ((ctx.chat as any)?.type && (ctx.chat as any).type !== "private") {
          await ctx.reply(`Please continue building in a private chat with me: https://t.me/${config.officialBotUsername}`);
          return;
        }
        await handleBuildStep(ctx, session, text);
        return;
      }
      const now = Date.now();
      const last = lastTextAt.get(userId) || 0;
      if (now - last < 2000) {
        await ctx.reply("One question at a time - give me a couple of seconds to answer the last one.");
        return;
      }
      lastTextAt.set(userId, now);
      if (text.length > 900) {
        await ctx.reply("That message is too long. Please keep questions under 900 characters.");
        return;
      }
      await ctx.sendChatAction("typing").catch(() => {});
      try {
        const reply = await askOfficialAi(text);
        await ctx.reply(reply);
      } catch (error: any) {
        console.error("[official-bot] AI request failed:", error.message);
        await ctx.reply(`The AI service is busy right now. Please try again shortly, or use the website: ${config.websiteUrl}`);
      }
    });

    bot.catch((error: any) => {
      status.lastError = safeErrorMessage(error);
      console.error("[official-bot] error:", status.lastError);
    });

    const commands = [
      { command: "start", description: "Welcome and quick links" },
      { command: "help", description: "List every command" },
      { command: "build", description: "Create a new Telegram bot right here" },
      { command: "link", description: "Link your website account with a code" },
      { command: "projects", description: "List your bots and status" },
      { command: "credits", description: "Check your credit balance" },
      { command: "id", description: "Get your Telegram user ID" },
      { command: "tools", description: "What TeleBot Creator can build" },
      { command: "status", description: "Service status and pricing" },
      { command: "ask", description: "Ask the AI assistant a question" },
      { command: "website", description: "Open the TeleBot Creator website" },
    ];
    bot.telegram.setMyCommands(commands).catch((error) => console.warn("[official-bot] setMyCommands failed:", safeErrorMessage(error)));

    instance
      .launch(() => {
        if (myGen !== generation) return;
        attempt = 0;
        status.running = true;
        status.startedAt = new Date().toISOString();
        status.lastError = null;
        console.log("[official-bot] polling started");
      })
      .then(() => {
        if (myGen !== generation) return;
        status.running = false;
        if (!stopped) {
          console.warn("[official-bot] polling stopped unexpectedly - scheduling retry");
          scheduleOfficialBotRetry();
        }
      })
      .catch((error: any) => {
        if (myGen !== generation) return;
        status.running = false;
        status.lastError = safeErrorMessage(error);
        console.error("[official-bot] launch failed:", status.lastError);
        if (!stopped) {
          const delay = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.min(attempt, 3));
          console.warn(`[official-bot] retrying launch in ${Math.round(delay / 1000)}s`);
          scheduleOfficialBotRetry();
        }
      });
  } catch (error: any) {
    if (myGen !== generation) return;
    status.running = false;
    status.lastError = safeErrorMessage(error);
    console.error("[official-bot] failed to initialise:", status.lastError);
    if (!stopped) scheduleOfficialBotRetry();
  }
}

export function stopOfficialBot(): void {
  stopped = true;
  generation += 1;
  clearRetryTimer();
  status.running = false;
  if (bot) {
    try {
      bot.stop("SIGTERM");
    } catch {
      /* ignore */
    }
    bot = null;
  }
}
