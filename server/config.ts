import "dotenv/config";
import { randomBytes } from "crypto";
import path from "path";

const isProd = process.env.NODE_ENV === "production";

function qasimBase(value: string | undefined): string {
  const raw = (value ?? "https://api.qasimdev.dpdns.org").trim().replace(/\/+$/, "");
  return /^(off|none|disabled|false)$/i.test(raw) ? "" : raw;
}

// New accounts can be confirmed through the official Telegram bot. On in production by default;
// local dev/tests stay off unless REGISTER_VERIFICATION=telegram is set explicitly.
function registerVerificationEnabled(): boolean {
  const raw = (process.env.REGISTER_VERIFICATION || "").trim().toLowerCase();
  if (/^(off|none|disabled|false|0|no)$/.test(raw)) return false;
  if (/^(on|telegram|true|1|yes|required)$/.test(raw)) return true;
  return isProd;
}

function registerVerifyTtlMs(): number {
  const raw = Number(process.env.REGISTER_VERIFY_TTL_MS || "");
  if (Number.isFinite(raw) && raw >= 1000) return Math.min(Math.round(raw), 60 * 60_000);
  return 10 * 60_000;
}

if (!process.env.SESSION_SECRET) {
  console.warn("SESSION_SECRET is not set — using a random per-process secret.");
}

export const config = {
  isProd,
  port: Number(process.env.PORT || 5000),
  sessionSecret: process.env.SESSION_SECRET || randomBytes(32).toString("hex"),
  adminEmail: (process.env.ADMIN_EMAIL || "gboyegaibk@gmail.com").trim().toLowerCase(),
  adminUsername: (process.env.ADMIN_USERNAME || "gboyega").trim(),
  adminPassword: process.env.ADMIN_PASSWORD || "",
  websiteUrl: (process.env.WEBSITE_URL || "https://telebot-creator.vercel.app").replace(/\/+$/, ""),
  telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN || "").trim(),
  telegramApiBase: (process.env.TELEGRAM_API_BASE || "https://api.telegram.org").replace(/\/+$/, ""),
  officialBotUsername: "Telebot_officialBot",
  officialBotUrl: "https://t.me/Telebot_officialBot",
  workspaceDir: path.resolve(process.env.BOT_WORKSPACE || path.join(process.cwd(), "generated-bots")),
  dataDir: path.resolve(process.env.DATA_DIR || path.join(process.cwd(), ".data")),
  qasimApiBase: qasimBase(process.env.QASIM_API_BASE),
  qasimApiKey: (process.env.QASIM_API_KEY || "qasim-dev").trim(),
  aiBaseUrl: (process.env.AI_BASE_URL || "https://text.pollinations.ai/openai").trim(),
  aiBaseUrlExplicit: Boolean((process.env.AI_BASE_URL || "").trim()),
  aiModel: (process.env.AI_MODEL || "openai").trim(),
  aiApiKey: (process.env.AI_API_KEY || "").trim(),
  aiPlanner: (process.env.AI_PLANNER || "on").trim().toLowerCase() !== "off",
  // Paystack (server-only secret). Naira template prices are Stars × nairaPerStar, floored at paystackMinNgn
  // because Paystack rejects bank transfers under ₦100. 1 Star = $0.0141 on Telegram Web/Fragment;
  // $0.0141 × ₦1,396.69/$ (29 Dec 2026) = ₦19.69, rounded up to ₦20.
  paystackSecretKey: (process.env.PAYSTACK_SECRET_KEY || "").trim(),
  paystackApiBase: (process.env.PAYSTACK_API_BASE || "https://api.paystack.co").trim().replace(/\/+$/, ""),
  paystackNairaPerStar: Math.max(1, Math.round(Number(process.env.PAYSTACK_NAIRA_PER_STAR || 20))),
  paystackMinNgn: Math.max(100, Math.round(Number(process.env.PAYSTACK_MIN_NGN || 100))),
  // Anti-bot registration: require confirming a pending sign-up through @Telebot_officialBot.
  registerVerification: registerVerificationEnabled(),
  registerVerifyTtlMs: registerVerifyTtlMs(),
};

export const DEFAULT_SETTINGS = {
  generationCost: 10,
  chatCost: 1,
  debugCost: 2,
  signupCredits: 100,
  maintenanceEnabled: false,
  maintenanceMessage: "TeleBot Creator is getting an upgrade. Please check back in a few minutes.",
};

export const FEATURE_OPTIONS = [
  { id: "logging", label: "Message logging" },
  { id: "admin-commands", label: "Owner / admin commands" },
  { id: "error-handling", label: "Global error handling" },
  { id: "sessions", label: "Persistent user data" },
];
