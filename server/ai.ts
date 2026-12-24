import { config } from "./config";

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

type RetryableError = Error & { retryable?: boolean };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function chatCompletion(
  messages: LlmMessage[],
  opts: { timeoutMs?: number; temperature?: number; maxTokens?: number } = {}
): Promise<string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.aiApiKey) headers.Authorization = `Bearer ${config.aiApiKey}`;
  const body = JSON.stringify({
    model: config.aiModel,
    messages,
    temperature: opts.temperature ?? 0.6,
    max_tokens: opts.maxTokens ?? 900,
    private: true,
    referrer: "telebot-creator",
  });

  let lastError: unknown = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 30000);
    try {
      const response = await fetch(config.aiBaseUrl, {
        method: "POST",
        headers,
        signal: controller.signal,
        body,
      });
      if (!response.ok) {
        const error = new Error(`AI provider returned HTTP ${response.status}`) as RetryableError;
        error.retryable = response.status >= 500 || response.status === 429;
        throw error;
      }
      const text = await response.text();
      try {
        const data = JSON.parse(text) as any;
        const content = data?.choices?.[0]?.message?.content ?? data?.text ?? data?.content;
        if (typeof content === "string" && content.trim()) return content.trim();
      } catch {
        if (text.trim()) return text.trim();
      }
      const empty = new Error("AI provider returned an empty response") as RetryableError;
      empty.retryable = true;
      throw empty;
    } catch (error: any) {
      if (error?.name === "AbortError") throw new Error("AI provider timed out");
      lastError = error;
      // Network failures (fetch TypeError, ECONNRESET, socket resets) and transient upstream
      // errors are retried once — the request is idempotent and this smooths over flaky links.
      const isNetworkError = error instanceof TypeError || Boolean(error?.cause) || error?.retryable === true;
      if (!isNetworkError || attempt === 2) throw error;
      await sleep(350);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("AI provider request failed");
}

export function extractJsonObject(text: string): any | null {
  if (!text) return null;
  let cleaned = text.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) cleaned = fenced[1].trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

export function redactSecrets(text: string, tokens: string[] = []): string {
  let out = String(text || "");
  for (const token of tokens) {
    if (token && token.length > 8) out = out.split(token).join("[redacted-bot-token]");
  }
  return out.replace(/\b\d{6,}:[A-Za-z0-9_-]{25,}\b/g, "[redacted-bot-token]");
}
