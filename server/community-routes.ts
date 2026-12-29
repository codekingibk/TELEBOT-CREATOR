import { randomUUID } from "crypto";
import { Router, type NextFunction, type Request, type Response } from "express";
import { verifyBotToken } from "./agent";
import { maintenanceGate, requireAdmin, requireAuth, type AuthedRequest } from "./auth";
import { validateBotName, validateBotOwnerId, validateBotToken } from "./builder";
import {
  PURCHASE_TTL_MS,
  adminShowcaseView,
  approvedCommunityShowcases,
  communityShowcaseView,
  completePurchase,
  createPurchase,
  entitlementFor,
  expirePurchases,
  findPaystackPurchaseByReference,
  findPurchase,
  latestPurchaseFor,
  officialPicks,
  publicPurchase,
  purchaseDeepLink,
  purchaseMethod,
  removeShowcaseVote,
  showcaseCounts,
  showcaseTargetExists,
  toggleShowcaseVote,
} from "./community";
import { config } from "./config";
import { HttpError } from "./errors";
import { listProjectFiles } from "./files";
import {
  initializePaystackTransaction,
  koboFor,
  nairaPriceFor,
  paymentsInfo,
  paystackEnabled,
  safePaystackError,
  verifyPaystackSignature,
  verifyPaystackTransaction,
} from "./paystack";
import {
  addActivity,
  findUserById,
  publicProject,
  publicUser,
  saveState,
  state,
  type Blueprint,
  type ProjectRecord,
  type PurchaseRecord,
  type ShowcaseRecord,
} from "./store";
import {
  TEMPLATE_COUNT,
  TEMPLATES,
  buildTemplate,
  findTemplate,
  isTemplateUnlocked,
  publicTemplate,
  publicTemplates,
  templateCategories,
  templateCountsByCategory,
  unlockedTemplateIds,
} from "./templates/index";

type Handler = (req: AuthedRequest, res: Response, next: NextFunction) => Promise<unknown> | unknown;

function ah(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthedRequest, res, next)).catch(next);
  };
}

const buckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(bucket: string, limit: number, windowMs: number) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const key = `${bucket}:${(req as AuthedRequest).user?.id || req.ip || "unknown"}`;
    const now = Date.now();
    const entry = buckets.get(key);
    if (!entry || entry.resetAt < now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > limit) return next(new HttpError(429, "Too many requests. Please slow down and try again shortly."));
    next();
  };
}
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of buckets) if (entry.resetAt < now) buckets.delete(key);
}, 60_000).unref?.();

/* ------------------------------ showcase validation ------------------------------ */

function showcaseCategories(): string[] {
  return Array.from(new Set([...templateCategories(), "Other"])).sort((a, b) => a.localeCompare(b));
}

function canonicalCategory(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "Other";
  const match = showcaseCategories().find((c) => c.toLowerCase() === raw.toLowerCase());
  if (!match) throw new HttpError(400, "Choose a showcase category from the list.");
  return match;
}

function parseTags(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : String(value ?? "").split(",");
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const tag = String(item ?? "").trim().replace(/^#+/, "").replace(/\s+/g, " ");
    if (!tag) continue;
    if (tag.length > 24) throw new HttpError(400, "Each tag must be 24 characters or fewer.");
    if (!/^[A-Za-z0-9][A-Za-z0-9 _+-]*$/.test(tag)) throw new HttpError(400, "Tags can use letters, numbers, spaces, dashes, plus signs and underscores.");
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length > 6) throw new HttpError(400, "Add at most 6 tags.");
  }
  return out;
}

function optionalUrl(value: unknown, label: string): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (raw.length > 300) throw new HttpError(400, `${label} must be 300 characters or fewer.`);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError(400, `${label} must be a full http:// or https:// link.`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new HttpError(400, `${label} must start with http:// or https://.`);
  if (url.username || url.password) throw new HttpError(400, `${label} cannot include a username or password.`);
  return url.toString();
}

function normalizeBotUsername(value: unknown): string | null {
  let raw = String(value ?? "").trim();
  if (!raw) return null;
  raw = raw.replace(/^https?:\/\/(t\.me|telegram\.me)\//i, "").replace(/^@/, "").replace(/\/+$/, "").split(/[/?#]/)[0];
  if (!raw) return null;
  if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(raw)) {
    throw new HttpError(400, "Bot username must look like @my_bot: 5–32 letters, numbers or underscores, starting with a letter.");
  }
  return raw;
}

/* ------------------------------- Paystack settlement ----------------------------- */

interface SettleResult {
  verified: boolean;
  unlocked: boolean;
  message: string;
}

/**
 * Confirm a Paystack checkout with Paystack's verify API and grant the template entitlement.
 * Idempotent: an already-paid purchase returns verified without granting again. Throws HttpError
 * only when Paystack cannot be reached or rejects the verification call, so webhooks can retry.
 */
async function settlePaystackPurchase(purchase: PurchaseRecord): Promise<SettleResult> {
  const def = findTemplate(purchase.templateId);
  const owner = findUserById(purchase.userId);
  if (purchase.status === "paid") {
    return {
      verified: true,
      unlocked: Boolean(owner && def && isTemplateUnlocked(owner, def, state.entitlements)),
      message: "Payment already verified.",
    };
  }
  if (!def) return { verified: false, unlocked: false, message: "This template is no longer available." };
  const expectedNgn = purchase.amountNgn ?? nairaPriceFor(purchase.priceStars);
  const reference = purchase.paystackReference || `tbc-${purchase.token}`;
  const tx = await verifyPaystackTransaction(reference);
  const status = String(tx.status || "").toLowerCase();
  if (status !== "success") {
    const message =
      purchase.status === "expired"
        ? "This checkout expired. Start a new Paystack checkout."
        : status === "failed" || status === "reversed"
          ? `Paystack reported this payment as ${status}. Start a new checkout to try again.`
          : "Payment has not completed yet.";
    return { verified: false, unlocked: false, message };
  }
  if (String(tx.currency || "").toUpperCase() !== "NGN") {
    console.warn(`[paystack] currency mismatch for purchase ${purchase.token}`);
    return { verified: false, unlocked: false, message: "Payment currency did not match NGN. Nothing was unlocked." };
  }
  if (Number(tx.amount) !== koboFor(expectedNgn)) {
    console.warn(`[paystack] amount mismatch for purchase ${purchase.token}`);
    return { verified: false, unlocked: false, message: "Payment amount did not match the template price. Nothing was unlocked." };
  }
  if (tx.reference && String(tx.reference) !== reference) {
    console.warn(`[paystack] reference mismatch for purchase ${purchase.token}`);
    return { verified: false, unlocked: false, message: "Payment reference did not match this checkout. Nothing was unlocked." };
  }
  const meta = tx.metadata && typeof tx.metadata === "object" ? (tx.metadata as Record<string, unknown>) : null;
  if (meta && meta.purchaseToken !== undefined && String(meta.purchaseToken) !== purchase.token) {
    console.warn(`[paystack] metadata mismatch for purchase ${purchase.token}`);
    return { verified: false, unlocked: false, message: "Payment metadata did not match this checkout. Nothing was unlocked." };
  }
  const result = completePurchase(purchase, {
    method: "paystack",
    chargeId: `paystack:${tx.id ?? reference}`,
    amountNgn: expectedNgn,
    paystackReference: reference,
  });
  if (result.created) {
    await addActivity(
      "account",
      `Unlocked template "${def.name}" via Paystack (₦${expectedNgn.toLocaleString("en-US")})`,
      purchase.userId
    );
  } else {
    await saveState();
  }
  return {
    verified: true,
    unlocked: Boolean(owner && isTemplateUnlocked(owner, def, state.entitlements)),
    message: result.created ? "Payment verified." : "Payment already verified.",
  };
}

/* ------------------------------------ routes ----------------------------------- */

export function createCommunityRouter(): Router {
  const router = Router();

  /* --------------------------------- templates --------------------------------- */

  router.get(
    "/templates",
    ah(async (req: AuthedRequest, res) => {
      const user = req.user;
      const unlocked = user
        ? unlockedTemplateIds(user, state.entitlements)
        : TEMPLATES.filter((def) => def.price <= 0).map((def) => def.id);
      const categories = templateCategories();
      const categoryRaw = String(req.query.category ?? "").trim();
      const priceRaw = String(req.query.price ?? "").trim().toLowerCase();
      const query = String(req.query.search ?? req.query.q ?? "").trim().toLowerCase();
      const category = categoryRaw && categoryRaw.toLowerCase() !== "all"
        ? categories.find((c) => c.toLowerCase() === categoryRaw.toLowerCase()) || null
        : "";
      let list = publicTemplates();
      if (categoryRaw && categoryRaw.toLowerCase() !== "all" && !category) list = [];
      else if (category) list = list.filter((t) => t.category === category);
      if (priceRaw === "free") list = list.filter((t) => t.price <= 0);
      else if (priceRaw === "paid") list = list.filter((t) => t.price > 0);
      if (query) {
        const terms = query.split(/\s+/).filter(Boolean);
        list = list.filter((t) => {
          const haystack = [t.id, t.name, t.description, t.category, t.howItWorks, t.sourceNote, ...t.tags].join(" ").toLowerCase();
          return terms.every((term) => haystack.includes(term));
        });
      }
      res.json({
        templates: list,
        unlocked,
        categories,
        payments: paymentsInfo(),
        counts: {
          total: TEMPLATE_COUNT,
          free: TEMPLATES.filter((def) => def.price <= 0).length,
          paid: TEMPLATES.filter((def) => def.price > 0).length,
          featured: TEMPLATES.filter((def) => def.featured).length,
          shown: list.length,
          byCategory: templateCountsByCategory(),
        },
      });
    })
  );

  router.get(
    "/templates/:id",
    ah(async (req: AuthedRequest, res) => {
      const def = findTemplate(String(req.params.id || ""));
      if (!def) throw new HttpError(404, "Template not found.");
      const user = req.user;
      const unlocked = user ? isTemplateUnlocked(user, def, state.entitlements) : def.price <= 0;
      const changed = expirePurchases();
      const latest = user ? latestPurchaseFor(user.id, def.id) : undefined;
      if (changed) await saveState();
      res.json({
        template: publicTemplate(def),
        unlocked,
        entitlement: user ? entitlementFor(user.id, def.id) || null : null,
        purchase: latest ? publicPurchase(latest) : null,
        payments: paymentsInfo(),
        expiresInSeconds: Math.round(PURCHASE_TTL_MS / 1000),
      });
    })
  );

  router.post(
    "/templates/:id/deploy",
    requireAuth,
    maintenanceGate,
    rateLimit("template-deploy", 60, 10 * 60_000),
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const def = findTemplate(String(req.params.id || ""));
      if (!def) throw new HttpError(404, "Template not found.");
      if (!isTemplateUnlocked(user, def, state.entitlements)) {
        const via = paystackEnabled() ? "Telegram Stars or Paystack" : "Telegram Stars";
        throw new HttpError(402, `This template costs ${def.price} Stars. Unlock it with ${via} before deploying.`);
      }
      const body = req.body || {};
      const defaultName = def.name.length <= 60 ? def.name : def.name.slice(0, 60).trim();
      const name = validateBotName(body.name === undefined || String(body.name).trim() === "" ? defaultName : body.name);
      const token = validateBotToken(body.token);
      const ownerId = validateBotOwnerId(body.ownerId);
      const verification = await verifyBotToken(token);
      if (!verification.ok) throw new HttpError(400, verification.error || "Telegram rejected this bot token.");
      const built = buildTemplate(def, { ownerId, websiteUrl: config.websiteUrl, botName: name });
      const blueprint: Blueprint = {
        tagline: def.description,
        greeting: `Welcome to ${name}.`,
        capabilities: built.commands.map((c) => `/${c.command} — ${c.description}`),
        customCommands: [],
        faq: [],
        planner: "builtin",
        emojis: true,
      };
      const now = new Date().toISOString();
      const project: ProjectRecord = {
        id: randomUUID(),
        userId: user.id,
        name,
        username:
          verification.username ||
          name.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) ||
          "telegram_bot",
        description: def.description,
        features: built.commands.map((c) => `/${c.command} — ${c.description}`),
        token,
        ownerId,
        status: "stopped",
        blueprint,
        files: built.files,
        createdAt: now,
        updatedAt: now,
        installedAt: null,
        startedAt: null,
        lastError: null,
        generationCost: 0,
        templateId: def.id,
        templateName: def.name,
      };
      state.projects.push(project);
      await addActivity(
        "generation",
        `Deployed template "${def.name}" as "${name}" (${def.price > 0 ? `${def.price} Stars, unlocked` : "Free"}, no credits charged)`,
        user.id,
        project.id
      );
      res.status(201).json({
        project: { ...publicProject(project), files: listProjectFiles(project) },
        template: publicTemplate(def),
        warning: verification.warning || null,
        user: publicUser(findUserById(user.id) || user),
      });
    })
  );

  router.post(
    "/templates/:id/checkout",
    requireAuth,
    maintenanceGate,
    rateLimit("template-checkout", 60, 10 * 60_000),
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const def = findTemplate(String(req.params.id || ""));
      if (!def) throw new HttpError(404, "Template not found.");
      if (def.price <= 0) throw new HttpError(400, "This template is free. Deploy it directly without paying.");
      if (isTemplateUnlocked(user, def, state.entitlements)) throw new HttpError(409, "You already have access to this template.");
      expirePurchases();
      const existing = latestPurchaseFor(user.id, def.id, "stars");
      let purchase = existing && existing.status === "pending" ? existing : null;
      let created = false;
      if (!purchase) {
        purchase = createPurchase(user.id, def.id, def.price);
        created = true;
      }
      if (created) {
        await addActivity("info", `Started Telegram Stars checkout for template "${def.name}" (${def.price} Stars)`, user.id);
      }
      res.status(created ? 201 : 200).json({
        purchase: publicPurchase(purchase),
        deepLink: purchaseDeepLink(purchase.token),
        botUsername: config.officialBotUsername,
        botUrl: config.officialBotUrl,
        template: publicTemplate(def),
      });
    })
  );

  router.post(
    "/templates/:id/paystack/checkout",
    requireAuth,
    maintenanceGate,
    rateLimit("template-paystack-checkout", 30, 10 * 60_000),
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const def = findTemplate(String(req.params.id || ""));
      if (!def) throw new HttpError(404, "Template not found.");
      if (def.price <= 0) throw new HttpError(400, "This template is free. Deploy it directly without paying.");
      if (isTemplateUnlocked(user, def, state.entitlements)) throw new HttpError(409, "You already have access to this template.");
      if (!paystackEnabled()) {
        throw new HttpError(503, "Card and bank payments are not configured yet. Unlock with Telegram Stars instead.");
      }
      const amountNgn = nairaPriceFor(def.price);
      const changed = expirePurchases();
      const existing = latestPurchaseFor(user.id, def.id, "paystack");
      if (
        existing &&
        existing.status === "pending" &&
        existing.amountNgn === amountNgn &&
        existing.paystackAuthorizationUrl &&
        existing.paystackReference
      ) {
        if (changed) await saveState();
        res.json({
          purchase: publicPurchase(existing),
          authorizationUrl: existing.paystackAuthorizationUrl,
          reference: existing.paystackReference,
          template: publicTemplate(def),
          payments: paymentsInfo(),
        });
        return;
      }
      const purchase = createPurchase(user.id, def.id, def.price, { method: "paystack", amountNgn });
      const reference = `tbc-${purchase.token}`;
      const callbackUrl = `${config.websiteUrl}/templates?t=${encodeURIComponent(def.id)}&purchase=${purchase.token}`;
      try {
        const initialized = await initializePaystackTransaction({
          email: user.email,
          amountNgn,
          reference,
          callbackUrl,
          metadata: {
            purchaseToken: purchase.token,
            templateId: def.id,
            templateName: def.name,
            userId: user.id,
            priceStars: def.price,
            amountNgn,
          },
        });
        purchase.paystackReference = initialized.reference || reference;
        purchase.paystackAuthorizationUrl = initialized.authorization_url;
      } catch (error) {
        const idx = state.purchases.indexOf(purchase);
        if (idx !== -1) state.purchases.splice(idx, 1);
        if (error instanceof HttpError) throw error;
        throw new HttpError(502, `Could not start Paystack checkout. ${safePaystackError((error as any)?.message || error)}`);
      }
      await addActivity(
        "info",
        `Started Paystack checkout for template "${def.name}" (₦${amountNgn.toLocaleString("en-US")} / ${def.price} Stars)`,
        user.id
      );
      res.status(201).json({
        purchase: publicPurchase(purchase),
        authorizationUrl: purchase.paystackAuthorizationUrl,
        reference: purchase.paystackReference,
        template: publicTemplate(def),
        payments: paymentsInfo(),
      });
    })
  );

  router.post(
    "/purchases/:token/verify",
    requireAuth,
    rateLimit("purchase-verify", 40, 5 * 60_000),
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const purchase = findPurchase(String(req.params.token || ""));
      if (!purchase || (purchase.userId !== user.id && !user.isAdmin)) throw new HttpError(404, "Purchase not found.");
      if (purchaseMethod(purchase) !== "paystack") {
        throw new HttpError(400, "This purchase is not a Paystack checkout. Telegram Stars purchases are confirmed by the official bot.");
      }
      const changed = expirePurchases();
      const result = await settlePaystackPurchase(purchase);
      if (changed) await saveState();
      const owner = findUserById(purchase.userId) || user;
      const def = findTemplate(purchase.templateId);
      res.json({
        purchase: publicPurchase(purchase),
        template: def ? publicTemplate(def) : null,
        unlocked: def ? isTemplateUnlocked(owner, def, state.entitlements) : false,
        verified: result.verified,
        message: result.message,
        payments: paymentsInfo(),
      });
    })
  );

  router.post(
    "/paystack/webhook",
    ah(async (req: AuthedRequest, res) => {
      if (!paystackEnabled()) throw new HttpError(503, "Paystack is not configured.");
      const rawBody: Buffer | undefined = (req as any).rawBody;
      const signature = String(req.headers["x-paystack-signature"] || "");
      if (!verifyPaystackSignature(rawBody, signature)) {
        throw new HttpError(401, "Invalid Paystack webhook signature.");
      }
      const body = req.body && typeof req.body === "object" ? (req.body as any) : {};
      const event = String(body.event || "");
      const data = body.data && typeof body.data === "object" ? (body.data as any) : null;
      if (event !== "charge.success" || !data) {
        res.json({ received: true, ignored: true });
        return;
      }
      const reference = String(data.reference || "").trim();
      const purchase = findPaystackPurchaseByReference(reference);
      if (!purchase) {
        res.json({ received: true, ignored: true });
        return;
      }
      if (purchase.status === "paid") {
        res.json({ received: true, alreadyPaid: true });
        return;
      }
      const result = await settlePaystackPurchase(purchase);
      res.json({ received: true, verified: result.verified, unlocked: result.unlocked });
    })
  );

  router.get(
    "/purchases/:token",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const purchase = findPurchase(String(req.params.token || ""));
      if (!purchase || (purchase.userId !== user.id && !user.isAdmin)) throw new HttpError(404, "Purchase not found.");
      const changed = expirePurchases();
      if (changed) await saveState();
      const owner = findUserById(purchase.userId) || user;
      const def = findTemplate(purchase.templateId);
      res.json({
        purchase: publicPurchase(purchase),
        template: def ? publicTemplate(def) : null,
        unlocked: def ? isTemplateUnlocked(owner, def, state.entitlements) : false,
      });
    })
  );

  /* --------------------------------- showcases --------------------------------- */

  router.get(
    "/showcases",
    ah(async (req: AuthedRequest, res) => {
      const userId = req.user?.id;
      const categoryRaw = String(req.query.category ?? "").trim().toLowerCase();
      const query = String(req.query.q ?? req.query.search ?? "").trim().toLowerCase();
      const kindRaw = String(req.query.kind ?? "").trim().toLowerCase();
      const matches = (item: { name: string; description: string; category: string; tags: string[]; authorName: string; botUsername: string | null }) => {
        if (categoryRaw && categoryRaw !== "all" && item.category.toLowerCase() !== categoryRaw) return false;
        if (!query) return true;
        const haystack = [item.name, item.description, item.category, item.authorName, item.botUsername || "", ...item.tags].join(" ").toLowerCase();
        return query.split(/\s+/).filter(Boolean).every((term) => haystack.includes(term));
      };
      let official = officialPicks(userId);
      let community = approvedCommunityShowcases(userId);
      if (categoryRaw && categoryRaw !== "all") {
        official = official.filter((item) => item.category.toLowerCase() === categoryRaw);
        community = community.filter((item) => item.category.toLowerCase() === categoryRaw);
      }
      if (query) {
        official = official.filter(matches);
        community = community.filter(matches);
      }
      if (kindRaw === "bot") {
        official = [];
        community = community.filter((item) => item.kind === "bot");
      } else if (kindRaw === "template") {
        community = community.filter((item) => item.kind === "template");
      }
      const categories = Array.from(
        new Set([...templateCategories(), "Other", ...state.showcases.filter((s) => s.status === "approved").map((s) => s.category)])
      ).sort((a, b) => a.localeCompare(b));
      res.json({ official, community, categories, counts: showcaseCounts() });
    })
  );

  router.get(
    "/showcases/mine",
    requireAuth,
    ah(async (req: AuthedRequest, res) => {
      const userId = req.user!.id;
      const list = state.showcases
        .filter((s) => s.authorId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((s) => ({
          ...communityShowcaseView(s, userId),
          status: s.status,
          moderationNote: s.moderationNote || null,
          updatedAt: s.updatedAt,
        }));
      res.json({
        showcases: list,
        counts: {
          pending: list.filter((s) => s.status === "pending").length,
          approved: list.filter((s) => s.status === "approved").length,
          rejected: list.filter((s) => s.status === "rejected").length,
        },
      });
    })
  );

  router.post(
    "/showcases",
    requireAuth,
    maintenanceGate,
    rateLimit("showcase-submit", 30, 60 * 60_000),
    ah(async (req: AuthedRequest, res) => {
      const user = req.user!;
      const body = req.body || {};
      if (body.kind !== undefined && body.kind !== "bot" && body.kind !== "template") {
        throw new HttpError(400, "Showcase kind must be bot or template.");
      }
      const kind: ShowcaseRecord["kind"] = body.kind === "template" ? "template" : "bot";
      const name = String(body.name ?? "").replace(/\s+/g, " ").trim();
      if (name.length < 2 || name.length > 60) throw new HttpError(400, "Showcase name must be between 2 and 60 characters.");
      const description = String(body.description ?? "").trim();
      if (description.length < 20) throw new HttpError(400, "Describe your showcase in at least 20 characters.");
      if (description.length > 800) throw new HttpError(400, "Description must be 800 characters or fewer.");
      const category = canonicalCategory(body.category);
      const tags = parseTags(body.tags);
      const botUsername = normalizeBotUsername(body.botUsername);
      const repoUrl = optionalUrl(body.repoUrl, "Repository URL");
      const websiteUrl = optionalUrl(body.websiteUrl, "Website URL");
      let templateId: string | null = null;
      if (body.templateId !== undefined && String(body.templateId).trim() !== "") {
        const def = findTemplate(String(body.templateId));
        if (!def) throw new HttpError(400, "That template id does not exist.");
        templateId = def.id;
      }
      if (kind === "bot" && !botUsername) {
        throw new HttpError(400, "Add your bot's Telegram username (like @my_bot) so people can open it.");
      }
      if (kind === "template" && !repoUrl) {
        throw new HttpError(400, "Add a repository or source URL for your reusable template.");
      }
      const lowerName = name.toLowerCase();
      const duplicate = state.showcases.some(
        (s) =>
          s.authorId === user.id &&
          (s.status === "pending" || s.status === "approved") &&
          (s.name.toLowerCase() === lowerName ||
            (botUsername && s.botUsername && s.botUsername.toLowerCase() === botUsername.toLowerCase()) ||
            (repoUrl && s.repoUrl && s.repoUrl.toLowerCase() === repoUrl.toLowerCase()))
      );
      if (duplicate) throw new HttpError(409, "You already submitted this showcase. Wait for moderation or edit it after review.");

      const now = new Date().toISOString();
      const record: ShowcaseRecord = {
        id: randomUUID(),
        kind,
        name,
        description,
        category,
        tags,
        authorId: user.id,
        authorName: user.username,
        botUsername,
        templateId,
        projectId: null,
        repoUrl,
        websiteUrl,
        status: "pending",
        featured: false,
        createdAt: now,
        updatedAt: now,
        approvedAt: null,
        moderationNote: null,
      };
      state.showcases.push(record);
      await addActivity("info", `Submitted showcase "${name}" for review`, user.id);
      res.status(201).json({
        showcase: {
          ...communityShowcaseView(record, user.id),
          status: record.status,
          moderationNote: null,
          updatedAt: record.updatedAt,
        },
      });
    })
  );

  router.post(
    "/showcases/:id/vote",
    requireAuth,
    maintenanceGate,
    rateLimit("showcase-vote", 240, 60_000),
    ah(async (req: AuthedRequest, res) => {
      const targetId = String(req.params.id || "");
      if (!showcaseTargetExists(targetId)) throw new HttpError(404, "That showcase is not open for voting.");
      const result = toggleShowcaseVote(targetId, req.user!.id);
      await saveState();
      res.json({ id: targetId, ...result });
    })
  );

  router.delete(
    "/showcases/:id/vote",
    requireAuth,
    maintenanceGate,
    ah(async (req: AuthedRequest, res) => {
      const targetId = String(req.params.id || "");
      if (!showcaseTargetExists(targetId)) throw new HttpError(404, "That showcase is not open for voting.");
      const result = removeShowcaseVote(targetId, req.user!.id);
      await saveState();
      res.json({ id: targetId, ...result });
    })
  );

  /* ------------------------------ admin moderation ----------------------------- */

  router.get(
    "/admin/showcases",
    requireAdmin,
    ah(async (req: AuthedRequest, res) => {
      const status = String(req.query.status ?? "all").trim().toLowerCase();
      const order: Record<string, number> = { pending: 0, approved: 1, rejected: 2 };
      let list = state.showcases.slice();
      if (status === "pending" || status === "approved" || status === "rejected") list = list.filter((s) => s.status === status);
      list.sort((a, b) => {
        if (status === "all" && order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
        return b.createdAt.localeCompare(a.createdAt);
      });
      res.json({ showcases: list.map(adminShowcaseView), counts: showcaseCounts() });
    })
  );

  router.patch(
    "/admin/showcases/:id",
    requireAdmin,
    ah(async (req: AuthedRequest, res) => {
      const record = state.showcases.find((s) => s.id === String(req.params.id || ""));
      if (!record) throw new HttpError(404, "Showcase not found.");
      const body = req.body || {};
      const statuses = ["pending", "approved", "rejected"];
      let nextStatus = record.status;
      if (body.status !== undefined) {
        if (typeof body.status !== "string" || !statuses.includes(body.status)) {
          throw new HttpError(400, "Status must be pending, approved or rejected.");
        }
        nextStatus = body.status as ShowcaseRecord["status"];
      }
      const nextFeatured = body.featured !== undefined ? Boolean(body.featured) : record.featured;
      if (nextFeatured && nextStatus !== "approved") {
        throw new HttpError(400, "Approve this showcase before featuring it.");
      }
      let nextNote = record.moderationNote || null;
      if (body.moderationNote !== undefined) {
        const note = String(body.moderationNote ?? "").trim();
        if (note.length > 300) throw new HttpError(400, "Moderation note must be 300 characters or fewer.");
        nextNote = note || null;
      }
      const nextCategory = body.category !== undefined ? canonicalCategory(body.category) : record.category;

      const notes: string[] = [];
      const now = new Date().toISOString();
      if (nextStatus !== record.status) {
        record.status = nextStatus;
        if (nextStatus === "approved") record.approvedAt = record.approvedAt || now;
        else record.approvedAt = null;
        notes.push(`status → ${nextStatus}`);
      }
      if (nextStatus !== "approved") record.featured = false;
      else if (nextFeatured !== record.featured) {
        record.featured = nextFeatured;
        notes.push(nextFeatured ? "featured" : "unfeatured");
      }
      if (nextNote !== (record.moderationNote || null)) {
        record.moderationNote = nextNote;
        notes.push(nextNote ? "moderation note updated" : "moderation note cleared");
      }
      if (nextCategory !== record.category) {
        record.category = nextCategory;
        notes.push(`category → ${nextCategory}`);
      }
      record.updatedAt = now;
      await addActivity(
        "admin",
        `Admin moderated showcase "${record.name}": ${notes.join(", ") || "no changes"}`,
        req.user!.id,
        null,
        false
      );
      await saveState();
      res.json({ showcase: adminShowcaseView(record), counts: showcaseCounts() });
    })
  );

  router.delete(
    "/admin/showcases/:id",
    requireAdmin,
    ah(async (req: AuthedRequest, res) => {
      const idx = state.showcases.findIndex((s) => s.id === String(req.params.id || ""));
      if (idx === -1) throw new HttpError(404, "Showcase not found.");
      const [removed] = state.showcases.splice(idx, 1);
      delete state.showcaseVotes[removed.id];
      await addActivity("admin", `Admin deleted showcase "${removed.name}"`, req.user!.id, null, false);
      await saveState();
      res.json({ ok: true, counts: showcaseCounts() });
    })
  );

  return router;
}
