import type { BuiltTemplateFiles, TemplateCommand, TemplateDef } from "./types.js";
import { buildTemplateFiles } from "./types.js";
import { businessATemplates } from "./batch-business-a.js";
import { businessBTemplates } from "./batch-business-b.js";
import { businessCTemplates } from "./batch-business-c.js";
import { businessDTemplates } from "./batch-business-d.js";
import { communityATemplates } from "./batch-community-a.js";
import { communityBTemplates } from "./batch-community-b.js";
import { communityCTemplates } from "./batch-community-c.js";
import { communityDTemplates } from "./batch-community-d.js";
import { extraATemplates } from "./batch-extra-a.js";
import { extraBTemplates } from "./batch-extra-b.js";
import { gameTemplates } from "./batch-games.js";
import { mediaTemplates } from "./batch-media.js";
import { utilityTemplates } from "./batch-utility.js";
import { nairaPriceFor } from "../paystack";

export type { BuiltTemplateFiles, TemplateCommand, TemplateDef };
export { buildTemplateFiles };

/** The 48 titles from the original TeleBot Creator template catalogue, in catalogue order. */
const CATALOG_ORDER = [
  "tic-tac-toe",
  "meme-audio",
  "multiple-file-share",
  "gif-search",
  "imposter-game",
  "tempmail-bot",
  "calculator-bot",
  "auto-reaction",
  "word-chain",
  "forward-tag-remover",
  "weather-bot",
  "all-ai-premium",
  "device-verification",
  "channel-auto-approve",
  "tiktok-reel-downloader",
  "message-whisper-inline",
  "telegram-star-refer",
  "anonymous-chat",
  "website-ui-cloner",
  "ai-image-generator",
  "text-to-speech",
  "advanced-file-manager",
  "shazam-song-finder",
  "nasa-satellite",
  "dictionary-word",
  "trivia-quiz",
  "github-to-zip",
  "translator-bot",
  "upi-refer-earn",
  "hangman",
  "netflix-refer-earn",
  "youtube-refer-earn",
  "upi-verification-ip",
  "livegram-bot",
  "premium-emoji",
  "poll-maker-advanced",
  "video-pome-pome",
  "font-changer-tbc",
  "script-seller",
  "apk-downloader",
  "temp-gmail-bot",
  "dating-bot",
  "free-otp-bot",
  "imei-info",
  "upi-refer-earn-nxcreate",
  "channel-post-bot",
  "advanced-shortener",
  "emoji-to-json",
];

const ALL_AUTHORED: TemplateDef[] = [
  ...gameTemplates,
  ...utilityTemplates,
  ...mediaTemplates,
  ...communityATemplates,
  ...communityBTemplates,
  ...communityCTemplates,
  ...communityDTemplates,
  ...businessATemplates,
  ...businessBTemplates,
  ...businessCTemplates,
  ...businessDTemplates,
  ...extraATemplates,
  ...extraBTemplates,
];

function orderTemplates(all: TemplateDef[]): TemplateDef[] {
  const byId = new Map(all.map((def) => [def.id, def]));
  const ordered: TemplateDef[] = [];
  const seen = new Set<string>();
  for (const id of CATALOG_ORDER) {
    const def = byId.get(id);
    if (def && !seen.has(id)) {
      ordered.push(def);
      seen.add(id);
    }
  }
  // Extras: featured first, then the rest in authored order.
  const extras = all.filter((def) => !seen.has(def.id) && !CATALOG_ORDER.includes(def.id));
  extras.filter((def) => def.featured).forEach((def) => { ordered.push(def); seen.add(def.id); });
  extras.filter((def) => !seen.has(def.id)).forEach((def) => { ordered.push(def); seen.add(def.id); });
  // Anything duplicated or authored with a non-catalogue id keeps a stable place at the end.
  all.forEach((def) => { if (!seen.has(def.id)) { ordered.push(def); seen.add(def.id); } });
  return ordered;
}

export const TEMPLATES: TemplateDef[] = orderTemplates(ALL_AUTHORED);

if (TEMPLATES.length !== new Set(TEMPLATES.map((def) => def.id)).size) {
  throw new Error("Duplicate template id detected in server/templates registry.");
}

export const TEMPLATE_COUNT = TEMPLATES.length;

const TEMPLATE_INDEX = new Map(TEMPLATES.map((def) => [def.id, def]));

export function findTemplate(id: string | null | undefined): TemplateDef | undefined {
  if (!id) return undefined;
  return TEMPLATE_INDEX.get(String(id).trim().toLowerCase());
}

export function requireTemplate(id: string | null | undefined): TemplateDef {
  const def = findTemplate(id);
  if (!def) throw new Error("Template not found: " + String(id || "(none)"));
  return def;
}

export function templateCategories(): string[] {
  const set = new Set<string>();
  TEMPLATES.forEach((def) => set.add(def.category));
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function templateCountsByCategory(): Record<string, number> {
  const counts: Record<string, number> = {};
  TEMPLATES.forEach((def) => { counts[def.category] = (counts[def.category] || 0) + 1; });
  return counts;
}

export interface PublicTemplate {
  id: string;
  name: string;
  description: string;
  /** Price in Telegram Stars. 0 means Free. */
  price: number;
  /** Naira equivalent charged through Paystack (integer naira, ₦100 minimum). 0 means Free. */
  priceNgn: number;
  category: string;
  tags: string[];
  origin: "telebot" | "github-inspired";
  sourceUrl: string | null;
  sourceNote: string;
  howItWorks: string;
  featured: boolean;
  commands: TemplateCommand[];
  dependencies: string[];
  needs: string[];
  originBadge: string;
}

export function publicTemplate(def: TemplateDef): PublicTemplate {
  const deps = Object.keys(def.dependencies || {});
  const needs: string[] = ["Bot token from @BotFather", "Your numeric Telegram ID (send /id to any bot)"];
  if (deps.includes("ffmpeg")) needs.push("ffmpeg on the host (bundled in the TeleBot Creator Docker image)");
  if (def.id === "shazam-song-finder") needs.push("npm package shazamio-api (installed automatically by npm install on first run)");
  return {
    id: def.id,
    name: def.name,
    description: def.description,
    price: def.price,
    priceNgn: nairaPriceFor(def.price),
    category: def.category,
    tags: def.tags,
    origin: def.origin,
    sourceUrl: def.sourceUrl || null,
    sourceNote: def.sourceNote || "",
    howItWorks: def.howItWorks || def.description,
    featured: Boolean(def.featured),
    commands: def.commands,
    dependencies: deps,
    needs,
    originBadge: def.origin === "github-inspired" ? "GitHub-inspired" : "TeleBot original",
  };
}

export function publicTemplates(): PublicTemplate[] {
  return TEMPLATES.map(publicTemplate);
}

export interface EntitlementLike {
  userId: string;
  templateId: string;
}

export function ownsTemplate(userId: string, templateId: string, entitlements: EntitlementLike[]): boolean {
  return entitlements.some((entry) => entry.userId === userId && entry.templateId === templateId);
}

export function isTemplateUnlocked(user: { id: string; isAdmin?: boolean }, def: TemplateDef, entitlements: EntitlementLike[]): boolean {
  if (def.price <= 0) return true;
  if (user.isAdmin) return true;
  return ownsTemplate(user.id, def.id, entitlements);
}

export function unlockedTemplateIds(user: { id: string; isAdmin?: boolean }, entitlements: EntitlementLike[]): string[] {
  const owned = new Set(entitlements.filter((entry) => entry.userId === user.id).map((entry) => entry.templateId));
  return TEMPLATES.filter((def) => def.price <= 0 || user.isAdmin || owned.has(def.id)).map((def) => def.id);
}

/** Official showcase picks: original TeleBot templates flagged as featured. */
export function featuredTemplateIds(): string[] {
  return TEMPLATES.filter((def) => def.featured).map((def) => def.id);
}

export function buildTemplate(def: TemplateDef, input: { ownerId: string; websiteUrl: string; botName?: string }): BuiltTemplateFiles {
  return buildTemplateFiles(def, input);
}
