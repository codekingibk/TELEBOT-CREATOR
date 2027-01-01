import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { config } from "./config";
import { HttpError } from "./errors";
import {
  addActivity,
  createUser,
  findUserByEmail,
  findUserByTelegramId,
  findUserById,
  findUserByUsername,
  type UserRecord,
} from "./store";

/**
 * Anti-bot sign-up gate.
 *
 * When config.registerVerification is on, POST /auth/register is closed. A sign-up starts as a pending
 * record in server memory and only becomes an account after the person opens the one-time deep link in
 * @Telebot_officialBot and presses Start from their own Telegram account. Telegram Bot API start
 * payloads are limited to 64 characters; the token is 24 base64url characters and single-use.
 */

interface PendingRegistration {
  token: string;
  email: string;
  username: string;
  passwordHash: string;
  createdAt: number;
  expiresAt: number;
  verifiedAt?: number;
  telegramId?: string;
  telegramUsername?: string;
}

const pending = new Map<string, PendingRegistration>();
// Short tombstone so duplicate polls right after completion return the same account instead of a second one.
const completed = new Map<string, { userId: string; expiresAt: number }>();
const MAX_PENDING = 500;
const COMPLETED_TTL_MS = 2 * 60_000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

function prune(now = Date.now()): void {
  for (const [token, entry] of pending) {
    if (entry.expiresAt <= now) pending.delete(token);
  }
  for (const [token, entry] of completed) {
    if (entry.expiresAt <= now) completed.delete(token);
  }
}

export interface TelegramRegistrationChallenge {
  token: string;
  deepLink: string;
  botUsername: string;
  botUrl: string;
  expiresAt: string;
  expiresInSeconds: number;
}

function registrationDeepLink(token: string): string {
  return `https://t.me/${config.officialBotUsername}?start=reg_${token}`;
}

export async function startTelegramRegistration(input: {
  email: string;
  username: string;
  password: string;
}): Promise<TelegramRegistrationChallenge> {
  prune();
  const email = input.email.trim().toLowerCase();
  const username = input.username.trim();
  if (findUserByEmail(email)) throw new HttpError(409, "An account with this email already exists.");
  if (findUserByUsername(username)) throw new HttpError(409, "That username is already taken.");

  // A fresh start replaces older pending sign-ups with the same email or username.
  for (const [key, entry] of pending) {
    if (entry.email === email || entry.username.toLowerCase() === username.toLowerCase()) pending.delete(key);
  }
  if (pending.size >= MAX_PENDING) {
    throw new HttpError(503, "Too many sign-ups are waiting for verification right now. Please try again in a few minutes.");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  // Re-check after the async hash; another request may have finished meanwhile.
  if (findUserByEmail(email)) throw new HttpError(409, "An account with this email already exists.");
  if (findUserByUsername(username)) throw new HttpError(409, "That username is already taken.");

  const token = randomBytes(18).toString("base64url");
  const now = Date.now();
  const expiresAt = now + config.registerVerifyTtlMs;
  pending.set(token, {
    token,
    email,
    username,
    passwordHash,
    createdAt: now,
    expiresAt,
  });
  return {
    token,
    deepLink: registrationDeepLink(token),
    botUsername: config.officialBotUsername,
    botUrl: config.officialBotUrl,
    expiresAt: new Date(expiresAt).toISOString(),
    expiresInSeconds: Math.round(config.registerVerifyTtlMs / 1000),
  };
}

export type VerifyTelegramRegistrationResult =
  | { ok: true; username: string; alreadyVerified: boolean }
  | { ok: false; reason: "invalid" | "expired" | "already_linked" | "in_progress"; username?: string };

export function verifyTelegramRegistration(
  rawToken: string,
  telegramId: number,
  telegramUsername?: string
): VerifyTelegramRegistrationResult {
  prune();
  const token = String(rawToken || "").trim();
  if (!TOKEN_PATTERN.test(token)) return { ok: false, reason: "invalid" };
  const entry = pending.get(token);
  if (!entry) return { ok: false, reason: "invalid" };
  if (entry.expiresAt <= Date.now()) {
    pending.delete(token);
    return { ok: false, reason: "expired" };
  }

  const tgId = String(telegramId);
  const existing = findUserByTelegramId(tgId);
  if (existing) {
    pending.delete(token);
    return { ok: false, reason: "already_linked", username: existing.username };
  }

  if (entry.verifiedAt) {
    if (entry.telegramId === tgId) return { ok: true, username: entry.username, alreadyVerified: true };
    return { ok: false, reason: "invalid" };
  }

  // One Telegram account can only verify one pending sign-up at a time.
  for (const other of pending.values()) {
    if (other.token !== token && other.telegramId === tgId && other.verifiedAt) {
      return { ok: false, reason: "in_progress", username: other.username };
    }
  }

  entry.verifiedAt = Date.now();
  entry.telegramId = tgId;
  entry.telegramUsername = telegramUsername ? String(telegramUsername).slice(0, 64) : undefined;
  return { ok: true, username: entry.username, alreadyVerified: false };
}

export type CompleteRegistrationResult =
  | { status: "pending" }
  | { status: "expired" }
  | { status: "conflict"; message: string }
  | { status: "completed"; user: UserRecord; fresh: boolean };

export async function completeRegistration(rawToken: string): Promise<CompleteRegistrationResult> {
  prune();
  const token = String(rawToken || "").trim();

  const replay = completed.get(token);
  if (replay) {
    const existing = findUserById(replay.userId);
    if (existing) return { status: "completed", user: existing, fresh: false };
    if (!replay.userId) return { status: "pending" };
    completed.delete(token);
  }

  const entry = pending.get(token);
  if (!entry) return { status: "expired" };
  if (entry.expiresAt <= Date.now()) {
    pending.delete(token);
    return { status: "expired" };
  }
  if (!entry.verifiedAt || !entry.telegramId) return { status: "pending" };

  // Re-check uniqueness right before creating the account (another sign-up may have claimed them meanwhile).
  if (findUserByEmail(entry.email)) {
    pending.delete(token);
    return { status: "conflict", message: "An account with this email already exists. Sign in instead." };
  }
  if (findUserByUsername(entry.username)) {
    pending.delete(token);
    return { status: "conflict", message: "That username was just taken. Go back and pick another one." };
  }
  const owner = findUserByTelegramId(entry.telegramId);
  if (owner) {
    pending.delete(token);
    return {
      status: "conflict",
      message: "This Telegram account is already linked to another TeleBot Creator account. Sign in with that account instead.",
    };
  }

  // Consume the pending record before awaiting saveState so concurrent polls cannot create two accounts.
  pending.delete(token);
  completed.set(token, { userId: "", expiresAt: Date.now() + COMPLETED_TTL_MS });
  try {
    const user = await createUser({
      email: entry.email,
      username: entry.username,
      passwordHash: entry.passwordHash,
      telegramId: entry.telegramId,
    });
    completed.set(token, { userId: user.id, expiresAt: Date.now() + COMPLETED_TTL_MS });
    await addActivity(
      "account",
      `Account created: ${user.username} (verified via Telegram${entry.telegramUsername ? ` @${entry.telegramUsername}` : ""})`,
      user.id
    );
    return { status: "completed", user, fresh: true };
  } catch (error) {
    completed.delete(token);
    throw error;
  }
}
