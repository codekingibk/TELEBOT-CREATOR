import { config } from "./config";

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

type RetryableError = Error & { retryable?: boolean };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// QasimDev's AI endpoints strip double quotes, apostrophes and angle brackets from
// model output (even JSON-escaped ones), which corrupts generated code. Every prompt
// asks models to spell those characters as tokens; output from every provider is
// decoded here so the contract does not depend on which provider answered.
export const TRANSPORT_ENCODING_NOTE =
  "TRANSPORT ENCODING (mandatory): the output transport deletes double-quote, apostrophe, < and > " +
  "characters from your reply. Inside prose and code, never write those characters literally: " +
  "write __Q__ for a double quote, __A__ for an apostrophe or single quote, __L__ for < and __G__ for >. " +
  "For example write return __Q__Hello!__Q__; instead of return \"Hello!\"; and " +
  "description: __Q__Friendly greeting__Q__ instead of description: \"Friendly greeting\". " +
  "In JSON output, keep ordinary double quotes for JSON keys and delimiters and use the tokens only inside string values.";

export function decodeTransportTokens(text: string): string {
  return text
    .replace(/__Q__/g, '"')
    .replace(/__A__/g, "'")
    .replace(/__L__/g, "<")
    .replace(/__G__/g, ">");
}

function remainingMs(deadline: number): number {
  return deadline - Date.now();
}

// QasimDev endpoints accept a single `text` field rather than a message array.
function flattenMessages(messages: LlmMessage[]): string {
  return messages
    .map((message) => {
      const label = message.role === "system" ? "Instructions" : message.role === "assistant" ? "Assistant" : "User";
      return `### ${label}\n${String(message.content || "").trim()}`;
    })
    .join("\n\n");
}

// GET-based fallbacks carry the prompt in the query string, so keep both the
// opening instructions and the latest request when the prompt is very long.
function queryPrompt(prompt: string, limit = 4200): string {
  if (prompt.length <= limit) return prompt;
  const head = prompt.slice(0, 1600);
  const tail = prompt.slice(-(limit - 1600 - 20));
  return `${head}\n\n[...]\n\n${tail}`;
}

async function fetchJson(url: string, init: RequestInit, timeoutMs: number): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1000, timeoutMs));
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const text = await response.text();
    if (!response.ok) {
      let detail = "";
      try {
        const parsed = JSON.parse(text) as any;
        if (typeof parsed?.error === "string") detail = ` (${parsed.error.slice(0, 120)})`;
      } catch {}
      const error = new Error(`HTTP ${response.status}${detail}`) as RetryableError;
      error.retryable = response.status >= 500 || response.status === 429;
      throw error;
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new Error("invalid JSON response");
    }
  } catch (error: any) {
    if (error?.name === "AbortError") throw new Error("timed out");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function qasimProvider(
  name: string,
  url: string,
  body: Record<string, unknown> | null,
  pick: (data: any) => unknown,
  deadline: number
): Promise<string> {
  const budget = Math.min(15000, remainingMs(deadline));
  if (budget < 1500) throw new Error("no time budget left");
  const init: RequestInit = body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : { method: "GET" };
  const data = await fetchJson(url, init, budget);
  if (data?.success === false) {
    throw new Error(String(data?.error || "provider error").slice(0, 140));
  }
  const content = pick(data);
  if (typeof content !== "string" || !content.trim()) throw new Error("empty response");
  return decodeTransportTokens(content.trim());
}

export async function chatCompletion(
  messages: LlmMessage[],
  opts: { timeoutMs?: number; temperature?: number; maxTokens?: number } = {}
): Promise<string> {
  const deadline = Date.now() + (opts.timeoutMs ?? 30000);
  const prompt = flattenMessages(messages);
  let lastError: unknown = null;

  /* ------------------------------------ QasimDev ------------------------------------ */
  if (config.qasimApiBase) {
    const key = encodeURIComponent(config.qasimApiKey);
    const url = (path: string, query = "") => `${config.qasimApiBase}${path}?apiKey=${key}${query}`;
    const providers: Array<{ name: string; run: () => Promise<string> }> = [
      {
        name: "qasim-groq",
        run: () =>
          qasimProvider("qasim-groq", url("/api/groq/ai"), { text: prompt }, (d) => d?.data?.result ?? d?.result, deadline),
      },
      {
        // Separate model (and separate token bucket) when gpt-oss-120b is rate limited.
        name: "qasim-qwen",
        run: () =>
          qasimProvider(
            "qasim-qwen",
            url("/api/groq/advanced", "&model=qwen%2Fqwen3.8-27b"),
            { text: prompt },
            (d) => d?.data?.result ?? d?.result,
            deadline
          ),
      },
      {
        name: "qasim-openrouter",
        run: () =>
          qasimProvider(
            "qasim-openrouter",
            url("/api/openrouter/qwen", `&text=${encodeURIComponent(queryPrompt(prompt))}`),
            null,
            (d) => d?.data?.result ?? d?.result ?? d?.data?.response ?? d?.response,
            deadline
          ),
      },
      {
        name: "qasim-gemini",
        run: () =>
          qasimProvider(
            "qasim-gemini",
            url("/api/gemini/flash", `&text=${encodeURIComponent(queryPrompt(prompt))}`),
            null,
            (d) => d?.data?.response ?? d?.response,
            deadline
          ),
      },
      {
        name: "qasim-kimi",
        run: () =>
          qasimProvider("qasim-kimi", url("/api/kimi/ai"), { text: prompt }, (d) => d?.data?.result ?? d?.result, deadline),
      },
    ];
    for (const provider of providers) {
      if (remainingMs(deadline) < 1500) break;
      try {
        return await provider.run();
      } catch (error: any) {
        lastError = error;
        console.warn(`[ai] ${provider.name} unavailable: ${error?.message || error}`);
      }
    }
  }

  /* -------------------------- OpenAI-compatible fallback --------------------------- */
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

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const budget = remainingMs(deadline);
    if (budget < 1500) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), attempt === 1 ? Math.min(20000, budget) : budget);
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
        if (typeof content === "string" && content.trim()) return decodeTransportTokens(content.trim());
      } catch {
        if (text.trim()) return decodeTransportTokens(text.trim());
      }
      const empty = new Error("AI provider returned an empty response") as RetryableError;
      empty.retryable = true;
      throw empty;
    } catch (error: any) {
      if (error?.name === "AbortError") {
        lastError = new Error("AI provider timed out");
        break;
      }
      lastError = error;
      // Network failures (fetch TypeError, ECONNRESET, socket resets) and transient upstream
      // errors are retried once — the request is idempotent and this smooths over flaky links.
      const isNetworkError = error instanceof TypeError || Boolean(error?.cause) || error?.retryable === true;
      if (!isNetworkError || attempt === 2) break;
      await sleep(350);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("AI provider request failed");
}

// Models occasionally emit raw newlines or tabs inside JSON strings. Walk the
// text and escape control characters only while inside a string literal.
function escapeControlCharsInStrings(src: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  for (const ch of src) {
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = false;
        out += ch;
        continue;
      }
      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\r") {
        out += "\\r";
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code < 0x20) {
        out += `\\u${code.toString(16).padStart(4, "0")}`;
        continue;
      }
      out += ch;
    } else {
      if (ch === '"') inString = true;
      out += ch;
    }
  }
  return out;
}

export function extractJsonObject(text: string): any | null {
  if (!text) return null;
  let cleaned = text.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) cleaned = fenced[1].trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  // If a model mixed token-encoded quotes with real quotes around a key we can end
  // up with doubled quotes; collapse the harmless ""key"": form before parsing.
  const candidate = cleaned
    .slice(start, end + 1)
    .replace(/""([A-Za-z_][A-Za-z0-9_]*)""\s*:/g, '"$1":');
  try {
    return JSON.parse(candidate);
  } catch {}
  const repaired = escapeControlCharsInStrings(candidate);
  try {
    return JSON.parse(repaired);
  } catch {}
  try {
    return JSON.parse(repaired.replace(/,\s*([}\]])/g, "$1"));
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
