import { randomUUID } from "crypto";
import { generateFiles, planBlueprint, verifyBotToken } from "./agent";
import { config } from "./config";
import { HttpError } from "./errors";
import { OWNER_ID_PATTERN, TOKEN_PATTERN } from "./runner";
import {
  addActivity,
  canAfford,
  chargeCredits,
  refundCredits,
  saveState,
  state,
  type ProjectRecord,
  type UserRecord,
} from "./store";

export type BuildSource = "web" | "official-bot";

export function validateBotName(value: unknown): string {
  const name = String(value ?? "").replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 60) throw new HttpError(400, "Bot name must be between 2 and 60 characters.");
  return name;
}

export function validateBotDescription(value: unknown): string {
  const description = String(value ?? "").trim();
  if (description.length < 10) throw new HttpError(400, "Describe your bot in at least 10 characters.");
  if (description.length > 3000) throw new HttpError(400, "Description must be 3000 characters or fewer.");
  return description;
}

export function validateBotToken(value: unknown): string {
  const token = String(value ?? "").trim();
  if (!TOKEN_PATTERN.test(token)) {
    throw new HttpError(400, "That does not look like a Telegram bot token. Copy the full token from @BotFather.");
  }
  return token;
}

export function validateBotOwnerId(value: unknown): string {
  const ownerId = String(value ?? "").trim();
  if (!OWNER_ID_PATTERN.test(ownerId)) {
    throw new HttpError(
      400,
      "Owner ID must be your numeric Telegram user ID (3–20 digits). Send /id to @Telebot_officialBot to get it."
    );
  }
  return ownerId;
}

export function validateEmojiOption(value: unknown, fallback = true): boolean {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["false", "0", "no", "off"].includes(normalized)) return false;
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
  }
  return Boolean(value);
}

export interface CreateBotInput {
  user: UserRecord;
  name: unknown;
  description: unknown;
  token: unknown;
  ownerId: unknown;
  emojis?: unknown;
  source?: BuildSource;
}

export interface CreateBotResult {
  project: ProjectRecord;
  username?: string;
  warning?: string;
  cost: number;
}

/**
 * Single generation pipeline shared by the website API and the official
 * Telegram bot: validation, credit handling, token verification, AI planning,
 * file generation and activity logging.
 */
export async function createBotProject(input: CreateBotInput): Promise<CreateBotResult> {
  const user = input.user;
  const source: BuildSource = input.source || "web";
  const name = validateBotName(input.name);
  const description = validateBotDescription(input.description);
  const token = validateBotToken(input.token);
  const ownerId = validateBotOwnerId(input.ownerId);
  const emojis = validateEmojiOption(input.emojis, true);
  const cost = state.settings.generationCost;
  if (!canAfford(user, cost)) {
    throw new HttpError(402, `Not enough credits. Generating a bot costs ${cost} credits and you have ${user.credits}.`);
  }
  const verification = await verifyBotToken(token);
  if (!verification.ok) throw new HttpError(400, verification.error || "Telegram rejected this bot token.");

  await chargeCredits(user, cost, `Generated bot "${name}"`);
  try {
    const blueprint = await planBlueprint({ name, description, token, emojis });
    const files = generateFiles({ name, description, blueprint, ownerId, websiteUrl: config.websiteUrl });
    const now = new Date().toISOString();
    const project: ProjectRecord = {
      id: randomUUID(),
      userId: user.id,
      name,
      username:
        verification.username ||
        name.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) ||
        "telegram_bot",
      description,
      features: blueprint.capabilities,
      token,
      ownerId,
      status: "stopped",
      blueprint,
      files,
      createdAt: now,
      updatedAt: now,
      installedAt: null,
      startedAt: null,
      lastError: null,
      generationCost: cost,
    };
    state.projects.push(project);
    const plannerLabel = blueprint.planner === "ai" ? "AI" : "built-in";
    const message =
      source === "official-bot"
        ? `Generated "${name}" via the official Telegram bot with the ${plannerLabel} planner`
        : `Generated "${name}" with the ${plannerLabel} planner`;
    await addActivity("generation", message, user.id, project.id);
    await saveState();
    return { project, username: verification.username, warning: verification.warning, cost };
  } catch (error) {
    await refundCredits(user, cost, `Generation failed for "${name}" — refund`).catch(() => {});
    throw error;
  }
}
