import { createHmac, timingSafeEqual } from "crypto";
import { config } from "./config";
import { HttpError } from "./errors";

/** Telegram's client-config web Star price: stars_usd_sell_rate_x1000 = 1410 ($0.0141 per Star). */
export const STAR_WEB_USD = 0.0141;
/** USD → NGN reference rate (open.er-api.com, 29 Dec 2026). Recorded so Naira prices can be explained. */
export const USD_NGN_REFERENCE = 1396.69;

/**
 * Naira price for a template that costs `stars` Telegram Stars.
 * Free templates stay ₦0. Paid templates are priced at config.paystackNairaPerStar per Star
 * (default ₦20, i.e. $0.0141 × ₦1,396.69 = ₦19.69 rounded up), with a floor of ₦100 so
 * Paystack bank transfers (which need ≥ ₦100) work for the cheapest 2–3 Star templates.
 */
export function nairaPriceFor(stars: number): number {
  if (!Number.isFinite(stars) || stars <= 0) return 0;
  return Math.max(config.paystackMinNgn, Math.round(stars * config.paystackNairaPerStar));
}

export function koboFor(amountNgn: number): number {
  return Math.round(amountNgn * 100);
}

export interface PaymentsInfo {
  paystackEnabled: boolean;
  currency: "NGN";
  nairaPerStar: number;
  minimumNgn: number;
  starUsd: number;
  usdNgn: number;
}

export function paymentsInfo(): PaymentsInfo {
  return {
    paystackEnabled: paystackEnabled(),
    currency: "NGN",
    nairaPerStar: config.paystackNairaPerStar,
    minimumNgn: config.paystackMinNgn,
    starUsd: STAR_WEB_USD,
    usdNgn: USD_NGN_REFERENCE,
  };
}

export function paystackEnabled(): boolean {
  return Boolean(config.paystackSecretKey);
}

/** Strip the secret key (and anything token-shaped) from Paystack error text before it reaches logs or clients. */
export function safePaystackError(message: unknown): string {
  let text = String(message ?? "").replace(/\s+/g, " ").trim();
  const secret = config.paystackSecretKey;
  if (secret) text = text.split(secret).join("[redacted]");
  text = text.replace(/\b(sk|pk)_(live|test)_[A-Za-z0-9]+\b/g, "[redacted]");
  return text.slice(0, 240);
}

interface PaystackEnvelope<T> {
  status?: boolean;
  message?: string;
  data?: T;
}

async function paystackRequest<T>(path: string, init: { method: string; body?: unknown }): Promise<T> {
  if (!paystackEnabled()) {
    throw new HttpError(503, "Card and bank payments are not configured yet. Unlock with Telegram Stars instead.");
  }
  let response: Response;
  try {
    response = await fetch(`${config.paystackApiBase}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${config.paystackSecretKey}`,
        "Content-Type": "application/json",
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error: any) {
    throw new HttpError(502, `Could not reach Paystack. ${safePaystackError(error?.message || error)}`);
  }
  let payload: PaystackEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as PaystackEnvelope<T>;
  } catch {
    payload = null;
  }
  if (!response.ok || !payload?.status) {
    const reason = payload?.message || `HTTP ${response.status}`;
    throw new HttpError(502, `Paystack rejected the request: ${safePaystackError(reason)}`);
  }
  return payload.data as T;
}

export interface InitializedTransaction {
  authorization_url: string;
  access_code?: string;
  reference: string;
}

export async function initializePaystackTransaction(input: {
  email: string;
  amountNgn: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}): Promise<InitializedTransaction> {
  const data = await paystackRequest<InitializedTransaction>("/transaction/initialize", {
    method: "POST",
    body: {
      email: input.email,
      amount: String(koboFor(input.amountNgn)),
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    },
  });
  if (!data || typeof data.authorization_url !== "string" || !/^https:\/\//.test(data.authorization_url)) {
    throw new HttpError(502, "Paystack did not return a checkout link.");
  }
  return { ...data, reference: String(data.reference || input.reference) };
}

export interface VerifiedTransaction {
  id?: number | string;
  status?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  channel?: string | null;
  paid_at?: string | null;
  metadata?: unknown;
}

export async function verifyPaystackTransaction(reference: string): Promise<VerifiedTransaction> {
  const data = await paystackRequest<VerifiedTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`, {
    method: "GET",
  });
  if (!data || typeof data !== "object") throw new HttpError(502, "Paystack returned an empty verification response.");
  return data;
}

export function paystackWebhookSignature(rawBody: Buffer | string, secret = config.paystackSecretKey): string {
  return createHmac("sha512", secret).update(rawBody).digest("hex");
}

/** Paystack signs webhook bodies with HMAC-SHA512 using the secret key, sent as x-paystack-signature. */
export function verifyPaystackSignature(rawBody: Buffer | string | undefined, signature: string | undefined, secret = config.paystackSecretKey): boolean {
  if (!rawBody || !signature || !secret) return false;
  const expected = Buffer.from(paystackWebhookSignature(rawBody, secret), "utf8");
  const given = Buffer.from(String(signature).trim().toLowerCase(), "utf8");
  if (expected.length !== given.length) return false;
  try {
    return timingSafeEqual(expected, given);
  } catch {
    return false;
  }
}
