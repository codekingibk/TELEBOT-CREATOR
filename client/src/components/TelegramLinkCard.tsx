import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Clock3, Copy, ExternalLink, Link2, Send, Terminal, Unlink } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, errorMessage, type TelegramLinkCode, type User } from "../lib/api";
import { Spinner } from "./ui";

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

export function TelegramLinkCard({ compact = false }: { compact?: boolean }) {
  const { user, meta, applyUser } = useAuth();
  const { push } = useToast();
  const [link, setLink] = useState<TelegramLinkCode | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const linkedNotified = useRef(false);

  const linked = Boolean(user?.telegramId);
  const botUrl = link?.botUrl || link?.deepLink?.split("?")[0] || meta?.officialBot.url || "https://t.me/Telebot_officialBot";
  const botUsername = link?.botUsername || meta?.officialBot.username || "Telebot_officialBot";

  const requestCode = async () => {
    if (requesting) return;
    setRequesting(true);
    setError("");
    setCopied(false);
    try {
      const data = await api<TelegramLinkCode>("/official-bot/link-code", { method: "POST" });
      setLink(data);
      setSecondsLeft(data.expiresInSeconds || 600);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRequesting(false);
    }
  };

  const copyCode = async () => {
    if (!link) return;
    const ok = await copyText(link.code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      push(`Copy failed — send /link ${link.code} to @${botUsername} manually.`, "error");
    }
  };

  const active = Boolean(link && secondsLeft > 0 && !linked);

  // Countdown timer for the active link code.
  useEffect(() => {
    if (!link || linked) return;
    const tick = () => {
      const remaining = Math.ceil((new Date(link.expiresAt).getTime() - Date.now()) / 1000);
      setSecondsLeft(Number.isFinite(remaining) ? Math.max(0, remaining) : 0);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [link, linked]);

  // While a code is showing, poll the session so the card flips to "linked" as soon as the bot confirms it.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const data = await api<{ user: User | null }>("/auth/me");
        if (cancelled || !data.user?.telegramId) return;
        applyUser(data.user);
        setLink(null);
        if (!linkedNotified.current) {
          linkedNotified.current = true;
          push("Telegram account linked. You can now use /build in the official bot.", "success");
        }
      } catch {
        /* non-fatal — keep polling */
      }
    };
    const timer = window.setInterval(() => void poll(), 3000);
    void poll();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [active, applyUser, push]);

  useEffect(() => {
    if (!user?.telegramId) linkedNotified.current = false;
  }, [user?.telegramId]);

  const resetLink = useCallback(() => {
    setLink(null);
    setCopied(false);
    setError("");
  }, []);

  if (linked) {
    return (
      <div className={`panel relative overflow-hidden ${compact ? "p-4" : "p-5"}`}>
        <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-mint-400/10 blur-3xl" />
        <div className="relative flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-mint-400/25 bg-mint-400/10 text-mint-300 shadow-[0_0_26px_-10px_rgba(69,230,174,0.6)]">
            <Send size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold text-white">Telegram linked</h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-mint-400/25 bg-mint-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-mint-300">
                <Check size={10} /> @{botUsername}
              </span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">
              Linked Telegram ID <span className="font-mono text-[12.5px] text-mint-200">{user?.telegramId}</span>. Build bots
              straight from chat — they show up here instantly.
            </p>
          </div>
        </div>
        <div className="relative mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[
            { cmd: "/build", note: "Create a bot step by step" },
            { cmd: "/projects", note: "List your bots and status" },
            { cmd: "/credits", note: "Check your credit balance" },
            { cmd: "/unlink", note: "Disconnect this account" },
          ].map((row) => (
            <div key={row.cmd} className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2">
              <Terminal size={13} className="shrink-0 text-mint-300" />
              <span className="font-mono text-[12px] font-semibold text-mint-200">{row.cmd}</span>
              <span className="ml-auto hidden truncate text-[11px] text-slate-500 sm:block">{row.note}</span>
            </div>
          ))}
        </div>
        <div className="relative mt-4 flex flex-wrap items-center gap-2">
          <a href={botUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
            <ExternalLink size={13} /> Open @{botUsername}
          </a>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <Unlink size={11} /> Send /unlink in Telegram to disconnect
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`panel relative overflow-hidden ${compact ? "p-4" : "p-5"}`}>
      <div className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full bg-sky-500/10 blur-3xl" />
      <div className="relative flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-sky-400/25 bg-sky-400/10 text-sky-400">
          <Link2 size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base font-semibold text-white">Build from Telegram too</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">
            Link your account with a one-time code, then send <span className="font-mono text-[12.5px] text-mint-200">/build</span>{" "}
            to{" "}
            <a href={botUrl} target="_blank" rel="noreferrer" className="font-medium text-mint-300 hover:text-mint-200">
              @{botUsername}
            </a>{" "}
            to generate bots from chat.
          </p>
        </div>
      </div>

      {error && (
        <p className="relative mt-3 rounded-xl border border-rose-500/25 bg-rose-500/[0.07] px-3 py-2 text-xs text-rose-200">{error}</p>
      )}

      {!link ? (
        <div className="relative mt-4">
          <button type="button" className="btn-primary btn-sm w-full py-2.5" onClick={() => void requestCode()} disabled={requesting}>
            {requesting ? <Spinner size={14} /> : <Link2 size={14} />}
            {requesting ? "Creating link code…" : "Link Telegram"}
          </button>
          {!compact && (
            <p className="mt-2 text-center text-[11px] leading-relaxed text-slate-500">
              No password sharing — the code is single-use and expires in 10 minutes. You can also send{" "}
              <span className="font-mono text-slate-400">/id</span> to the bot to get your owner ID.
            </p>
          )}
        </div>
      ) : (
        <div className="relative mt-4 rounded-xl border border-mint-400/20 bg-ink-950/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Your link code</span>
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${
                secondsLeft > 0 ? "text-amber-300" : "text-rose-300"
              }`}
            >
              <Clock3 size={11} />
              {secondsLeft > 0 ? `expires in ${formatCountdown(secondsLeft)}` : "code expired"}
            </span>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <div className="flex-1 rounded-lg border border-mint-400/25 bg-mint-400/[0.06] px-3 py-2.5 text-center font-mono text-2xl font-bold tracking-[0.35em] text-mint-200">
              {link.code}
            </div>
            <button
              type="button"
              className="btn-ghost btn-sm h-[46px] shrink-0"
              onClick={() => void copyCode()}
              disabled={secondsLeft <= 0}
              title="Copy code"
            >
              {copied ? <Check size={14} className="text-mint-300" /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          {secondsLeft > 0 ? (
            <>
              <ol className="mt-3 space-y-1.5 text-xs leading-relaxed text-slate-400">
                <li>
                  <span className="mr-1.5 inline-grid h-4 w-4 place-items-center rounded-full bg-white/[0.07] text-[10px] font-semibold text-slate-300">1</span>
                  Open{" "}
                  <a href={link.deepLink} target="_blank" rel="noreferrer" className="mx-1 inline-flex items-center gap-1 font-medium text-mint-300 hover:text-mint-200">
                    @{link.botUsername} <ExternalLink size={10} />
                  </a>{" "}
                  — it pre-fills the code.
                </li>
                <li>
                  <span className="mr-1.5 inline-grid h-4 w-4 place-items-center rounded-full bg-white/[0.07] text-[10px] font-semibold text-slate-300">2</span>
                  Or send{" "}
                  <button
                    type="button"
                    onClick={() => void copyCode()}
                    className="mx-1 inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[11px] text-mint-200 hover:border-mint-400/30"
                    title="Copy /link command"
                  >
                    /link {link.code}
                  </button>{" "}
                  to the bot.
                </li>
                <li>
                  <span className="mr-1.5 inline-grid h-4 w-4 place-items-center rounded-full bg-white/[0.07] text-[10px] font-semibold text-slate-300">3</span>
                  This card flips to <span className="text-mint-300">Telegram linked</span> automatically.
                </li>
              </ol>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a href={link.deepLink} target="_blank" rel="noreferrer" className="btn-primary btn-sm">
                  <Send size={13} /> Open @{link.botUsername}
                </a>
                <button type="button" className="btn-ghost btn-sm" onClick={resetLink}>
                  Hide code
                </button>
              </div>
              <p className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                <Spinner size={11} className="text-mint-300" /> Waiting for Telegram confirmation…
              </p>
            </>
          ) : (
            <div className="mt-3">
              <p className="text-xs text-slate-400">That code expired. Request a fresh one — codes are valid for 10 minutes.</p>
              <button type="button" className="btn-primary btn-sm mt-2.5" onClick={() => void requestCode()} disabled={requesting}>
                {requesting ? <Spinner size={13} /> : <Link2 size={13} />} Get a new code
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
