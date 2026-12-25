import { Telegraf } from "telegraf";
import { message } from "telegraf/filters";
import { chatCompletion, TRANSPORT_ENCODING_NOTE } from "./ai";
import { config } from "./config";
import { state, getPersistenceMode } from "./store";
import { CAPABILITIES } from "./agent";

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
const lastTextAt = new Map<number, number>();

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

const HELP_TEXT = [
  "TeleBot Creator official bot",
  "",
  "Commands:",
  "/start — welcome and quick links",
  "/help — list commands",
  "/id — get your Telegram user ID and chat ID",
  "/tools — what TeleBot Creator can build",
  "/status — service status and pricing",
  "/ask <question> — ask the AI assistant anything",
  "/website — open the website",
  "",
  "Or just send me a message and I will answer with AI.",
  `you can also use our services on telegram via @Telebot_officialBot`,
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
          `Pricing: generation ${settings.generationCost} credits, chat ${settings.chatCost}, debug ${settings.debugCost}; new accounts get ${settings.signupCredits} credits. ` +
          "Supported bot capabilities: " + CAPABILITIES.map((c) => c.label).join(", ") + ". " +
          "Answer helpfully and concisely in plain text (max 900 characters). If asked for your Telegram ID or user ID, tell them to use /id. " +
          "Do not claim to perform actions on the website. " +
          TRANSPORT_ENCODING_NOTE,
      },
      { role: "user", content: prompt.slice(0, 1200) },
    ],
    { timeoutMs: 24000, temperature: 0.6, maxTokens: 500 }
  );
  return reply.slice(0, 3500);
}

export function startOfficialBot(): void {
  if (!config.telegramBotToken) {
    console.log("[official-bot] TELEGRAM_BOT_TOKEN is not set — official bot disabled.");
    return;
  }
  try {
    const options: any = { handlerTimeout: 30000 };
    if (config.telegramApiBase !== "https://api.telegram.org") {
      options.telegram = { apiRoot: config.telegramApiBase };
    }
    bot = new Telegraf(config.telegramBotToken, options);

    bot.use(async (_ctx, next) => {
      status.handled += 1;
      await next();
    });

    bot.start(async (ctx) => {
      const name = ctx.from?.first_name || "there";
      const text = [
        `Hi ${name}! Welcome to the official TeleBot Creator bot.`,
        "",
        `Describe a bot idea on the website and TeleBot Creator generates working files, installs dependencies, runs it and lets you edit everything live: ${config.websiteUrl}`,
        "",
        "Use /help to see what I can do here.",
        "you can also use our services on telegram via @Telebot_officialBot",
      ].join("\n");
      await ctx.reply(text, websiteButton());
    });

    bot.help(async (ctx) => {
      await ctx.reply(HELP_TEXT, websiteButton());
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
      await ctx.reply(`TeleBot Creator bots can include:\n${list}\n\nDescribe the mix you want on the website and the agent wires it together.\n${config.websiteUrl}`, websiteButton());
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

    bot.on(message("text"), async (ctx) => {
      const text = (ctx.message.text || "").trim();
      if (!text) return;
      if (text.startsWith("/")) {
        await ctx.reply("I don't know that command. Use /help to see what I can do.");
        return;
      }
      const userId = ctx.from?.id ?? 0;
      const now = Date.now();
      const last = lastTextAt.get(userId) || 0;
      if (now - last < 2000) {
        await ctx.reply("One question at a time — give me a couple of seconds to answer the last one.");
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
      status.lastError = error?.message || String(error);
      console.error("[official-bot] error:", status.lastError);
    });

    const commands = [
      { command: "start", description: "Welcome and quick links" },
      { command: "help", description: "List every command" },
      { command: "id", description: "Get your Telegram user ID" },
      { command: "tools", description: "What TeleBot Creator can build" },
      { command: "status", description: "Service status and pricing" },
      { command: "ask", description: "Ask the AI assistant a question" },
      { command: "website", description: "Open the TeleBot Creator website" },
    ];
    bot.telegram.setMyCommands(commands).catch((error) => console.warn("[official-bot] setMyCommands failed:", error.message));

    bot
      .launch(() => {
        status.running = true;
        status.startedAt = new Date().toISOString();
        status.lastError = null;
        console.log("[official-bot] polling started");
      })
      .then(() => {
        status.running = false;
      })
      .catch((error: any) => {
        status.running = false;
        status.lastError = error?.message || String(error);
        console.error("[official-bot] launch failed:", status.lastError);
      });
  } catch (error: any) {
    status.lastError = error?.message || String(error);
    console.error("[official-bot] failed to initialise:", status.lastError);
  }
}

export function stopOfficialBot(): void {
  if (bot) {
    try {
      bot.stop("SIGTERM");
    } catch {
      /* ignore */
    }
  }
}
