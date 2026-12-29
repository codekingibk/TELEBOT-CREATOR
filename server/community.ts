import { randomBytes, randomUUID } from "crypto";
import { config } from "./config";
import { TEMPLATES, findTemplate, type PublicTemplate, publicTemplate } from "./templates/index";
import {
  state,
  type EntitlementRecord,
  type PurchaseMethod,
  type PurchaseRecord,
  type ShowcaseRecord,
  type UserRecord,
} from "./store";

/** How long a checkout stays payable before the client and bot treat it as expired. */
export const PURCHASE_TTL_MS = 30 * 60_000;

export function purchaseMethod(purchase: PurchaseRecord): PurchaseMethod {
  return purchase.method === "paystack" ? "paystack" : "stars";
}

/* ------------------------------ Stars purchases ------------------------------ */

export function expiresAtFor(purchase: PurchaseRecord): string {
  return new Date(Date.parse(purchase.createdAt) + PURCHASE_TTL_MS).toISOString();
}

export function isPurchaseExpired(purchase: PurchaseRecord, now = Date.now()): boolean {
  return Date.parse(purchase.createdAt) + PURCHASE_TTL_MS <= now;
}

/** Flip stale pending checkouts to expired so clients and the bot agree. Returns true when anything changed. */
export function expirePurchases(now = Date.now()): boolean {
  let changed = false;
  for (const purchase of state.purchases) {
    if (purchase.status === "pending" && isPurchaseExpired(purchase, now)) {
      purchase.status = "expired";
      changed = true;
    }
  }
  return changed;
}

export function findPurchase(token: string | null | undefined): PurchaseRecord | undefined {
  const value = String(token || "").trim();
  if (!value) return undefined;
  return state.purchases.find((p) => p.token === value);
}

export function createPurchase(
  userId: string,
  templateId: string,
  priceStars: number,
  opts: { method?: PurchaseMethod; amountNgn?: number | null } = {}
): PurchaseRecord {
  expirePurchases();
  let token = randomBytes(12).toString("hex");
  while (state.purchases.some((p) => p.token === token)) token = randomBytes(12).toString("hex");
  const method: PurchaseMethod = opts.method === "paystack" ? "paystack" : "stars";
  const purchase: PurchaseRecord = {
    token,
    userId,
    templateId,
    priceStars,
    method,
    status: "pending",
    createdAt: new Date().toISOString(),
    paidAt: null,
    paymentChargeId: null,
    telegramId: null,
    amountNgn: method === "paystack" ? Math.max(0, Math.round(Number(opts.amountNgn) || 0)) : null,
    paystackReference: null,
    paystackAuthorizationUrl: null,
  };
  state.purchases.push(purchase);
  if (state.purchases.length > 2000) state.purchases.splice(0, state.purchases.length - 2000);
  return purchase;
}

export interface PublicPurchase {
  token: string;
  templateId: string;
  priceStars: number;
  method: PurchaseMethod;
  amountNgn: number | null;
  status: PurchaseRecord["status"];
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
  telegramId: string | null;
}

export function publicPurchase(purchase: PurchaseRecord): PublicPurchase {
  return {
    token: purchase.token,
    templateId: purchase.templateId,
    priceStars: purchase.priceStars,
    method: purchaseMethod(purchase),
    amountNgn: purchase.method === "paystack" ? purchase.amountNgn ?? null : null,
    status: purchase.status,
    createdAt: purchase.createdAt,
    expiresAt: expiresAtFor(purchase),
    paidAt: purchase.paidAt || null,
    telegramId: purchase.telegramId || null,
  };
}

export function purchaseDeepLink(token: string): string {
  return `https://t.me/${config.officialBotUsername}?start=buy_${token}`;
}

export function templateLink(templateId: string): string {
  return `${config.websiteUrl}/templates?t=${encodeURIComponent(templateId)}`;
}

export function latestPurchaseFor(userId: string, templateId: string, method?: PurchaseMethod): PurchaseRecord | undefined {
  for (let i = state.purchases.length - 1; i >= 0; i -= 1) {
    const p = state.purchases[i];
    if (p.userId !== userId || p.templateId !== templateId) continue;
    if (method && purchaseMethod(p) !== method) continue;
    return p;
  }
  return undefined;
}

export function findPaystackPurchaseByReference(reference: string | null | undefined): PurchaseRecord | undefined {
  const value = String(reference || "").trim();
  if (!value) return undefined;
  return state.purchases.find((p) => purchaseMethod(p) === "paystack" && p.paystackReference === value);
}

export function entitlementFor(userId: string, templateId: string): EntitlementRecord | undefined {
  return state.entitlements.find((e) => e.userId === userId && e.templateId === templateId);
}

/**
 * Mark a purchase paid and grant the template entitlement. Idempotent: a repeated
 * Telegram successful_payment delivery or Paystack webhook/verify never grants the template twice.
 */
export function completePurchase(
  purchase: PurchaseRecord,
  opts: {
    method?: PurchaseMethod;
    telegramId?: string | null;
    chargeId: string;
    amountNgn?: number | null;
    paystackReference?: string | null;
  }
): { entitlement: EntitlementRecord; created: boolean; alreadyPaid: boolean } {
  const now = new Date().toISOString();
  const explicitMethod = purchase.method ?? opts.method;
  const method: PurchaseMethod = explicitMethod === "paystack" ? "paystack" : "stars";
  const alreadyPaid = purchase.status === "paid";
  purchase.status = "paid";
  purchase.method = method;
  purchase.paidAt = purchase.paidAt || now;
  purchase.paymentChargeId = purchase.paymentChargeId || opts.chargeId;
  if (method === "paystack") {
    purchase.amountNgn = purchase.amountNgn ?? opts.amountNgn ?? null;
    purchase.paystackReference = purchase.paystackReference || opts.paystackReference || null;
  } else {
    purchase.telegramId = purchase.telegramId || opts.telegramId || null;
  }
  let entitlement = entitlementFor(purchase.userId, purchase.templateId);
  let created = false;
  if (!entitlement) {
    entitlement = {
      id: randomUUID(),
      userId: purchase.userId,
      templateId: purchase.templateId,
      pricePaid: purchase.priceStars,
      method,
      paymentChargeId: purchase.paymentChargeId,
      telegramId: method === "stars" ? purchase.telegramId || opts.telegramId || null : null,
      amountNgn: method === "paystack" ? purchase.amountNgn ?? opts.amountNgn ?? null : null,
      paystackReference: method === "paystack" ? purchase.paystackReference ?? opts.paystackReference ?? null : null,
      createdAt: now,
    };
    state.entitlements.push(entitlement);
    created = true;
  }
  return { entitlement, created, alreadyPaid };
}

/* --------------------------------- Showcases --------------------------------- */

export interface PublicShowcase {
  id: string;
  kind: "bot" | "template";
  official: boolean;
  name: string;
  description: string;
  category: string;
  tags: string[];
  authorName: string;
  authorId: string | null;
  botUsername: string | null;
  templateId: string | null;
  templateName: string | null;
  repoUrl: string | null;
  websiteUrl: string | null;
  sourceNote: string | null;
  price: number | null;
  featured: boolean;
  votes: number;
  voted: boolean;
  createdAt: string | null;
  approvedAt: string | null;
}

function votesFor(targetId: string): string[] {
  return state.showcaseVotes[targetId] || [];
}

export function showcaseVoteCount(targetId: string): number {
  return votesFor(targetId).length;
}

export function hasVotedShowcase(targetId: string, userId: string | null | undefined): boolean {
  return Boolean(userId && votesFor(targetId).includes(userId));
}

export function showcaseTargetExists(targetId: string): boolean {
  if (targetId.startsWith("template:")) {
    const def = findTemplate(targetId.slice("template:".length));
    return Boolean(def && def.featured);
  }
  return state.showcases.some((s) => s.id === targetId && s.status === "approved");
}

export function toggleShowcaseVote(targetId: string, userId: string): { votes: number; voted: boolean } {
  const current = votesFor(targetId).slice();
  const idx = current.indexOf(userId);
  let voted: boolean;
  if (idx === -1) {
    current.push(userId);
    voted = true;
  } else {
    current.splice(idx, 1);
    voted = false;
  }
  if (current.length) state.showcaseVotes[targetId] = current;
  else delete state.showcaseVotes[targetId];
  return { votes: current.length, voted };
}

export function removeShowcaseVote(targetId: string, userId: string): { votes: number; voted: boolean } {
  const current = votesFor(targetId).filter((id) => id !== userId);
  if (current.length) state.showcaseVotes[targetId] = current;
  else delete state.showcaseVotes[targetId];
  return { votes: current.length, voted: false };
}

export function officialTemplateTargetId(templateId: string): string {
  return `template:${templateId}`;
}

export function officialPickView(def: PublicTemplate, userId?: string | null): PublicShowcase {
  const id = officialTemplateTargetId(def.id);
  return {
    id,
    kind: "template",
    official: true,
    name: def.name,
    description: def.description,
    category: def.category,
    tags: def.tags,
    authorName: "TeleBot Creator",
    authorId: null,
    botUsername: null,
    templateId: def.id,
    templateName: def.name,
    repoUrl: def.sourceUrl,
    websiteUrl: null,
    sourceNote: def.sourceNote || null,
    price: def.price,
    featured: true,
    votes: showcaseVoteCount(id),
    voted: hasVotedShowcase(id, userId),
    createdAt: null,
    approvedAt: null,
  };
}

export function communityShowcaseView(record: ShowcaseRecord, userId?: string | null): PublicShowcase {
  const template = record.templateId ? findTemplate(record.templateId) : undefined;
  return {
    id: record.id,
    kind: record.kind,
    official: false,
    name: record.name,
    description: record.description,
    category: record.category,
    tags: record.tags || [],
    authorName: record.authorName,
    authorId: record.authorId,
    botUsername: record.botUsername || null,
    templateId: record.templateId || null,
    templateName: template?.name || null,
    repoUrl: record.repoUrl || null,
    websiteUrl: record.websiteUrl || null,
    sourceNote: null,
    price: null,
    featured: Boolean(record.featured),
    votes: showcaseVoteCount(record.id),
    voted: hasVotedShowcase(record.id, userId),
    createdAt: record.createdAt,
    approvedAt: record.approvedAt || null,
  };
}

export function officialPicks(userId?: string | null): PublicShowcase[] {
  return TEMPLATES.filter((def) => def.featured).map((def) => officialPickView(publicTemplate(def), userId));
}

export function approvedCommunityShowcases(userId?: string | null): PublicShowcase[] {
  return state.showcases
    .filter((s) => s.status === "approved")
    .map((s) => communityShowcaseView(s, userId))
    .sort((a, b) => {
      if (Number(b.featured) !== Number(a.featured)) return Number(b.featured) - Number(a.featured);
      if (b.votes !== a.votes) return b.votes - a.votes;
      return String(b.approvedAt || b.createdAt || "").localeCompare(String(a.approvedAt || a.createdAt || ""));
    });
}

export function showcaseCounts() {
  const pending = state.showcases.filter((s) => s.status === "pending").length;
  const approved = state.showcases.filter((s) => s.status === "approved").length;
  const rejected = state.showcases.filter((s) => s.status === "rejected").length;
  return {
    pending,
    approved,
    rejected,
    total: state.showcases.length,
    officialPicks: TEMPLATES.filter((def) => def.featured).length,
    totalVotes: Object.values(state.showcaseVotes).reduce((sum, list) => sum + list.length, 0),
  };
}

export function adminShowcaseView(record: ShowcaseRecord) {
  const author = state.users.find((u) => u.id === record.authorId);
  const template = record.templateId ? findTemplate(record.templateId) : undefined;
  return {
    ...record,
    authorUsername: author?.username || null,
    authorEmail: author?.email || null,
    templateName: template?.name || null,
    votes: showcaseVoteCount(record.id),
  };
}

export function unlockSummary(user: UserRecord): { unlockedTemplateIds: string[] } {
  // Small helper kept here so routes and the official bot share one answer.
  const owned = new Set(state.entitlements.filter((e) => e.userId === user.id).map((e) => e.templateId));
  return {
    unlockedTemplateIds: TEMPLATES.filter((def) => def.price <= 0 || user.isAdmin || owned.has(def.id)).map((def) => def.id),
  };
}
