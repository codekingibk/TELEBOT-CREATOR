import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { ArrowRight, Check, Clock, ExternalLink, RotateCcw, Send, ShieldCheck, Smile, Sparkles } from "lucide-react";
import { Logo } from "../components/Logo";
import { ErrorAlert, OfficialBotLine, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { ApiError, errorMessage, type TelegramRegistrationStart } from "../lib/api";

type Step = "form" | "verify" | "expired";
const PENDING_KEY = "tbc.reg.pending";

function clearStoredPending() {
  try {
    window.sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* storage blocked */
  }
}

function readStoredPending(): TelegramRegistrationStart | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TelegramRegistrationStart;
    if (!parsed || typeof parsed.token !== "string" || !parsed.token || typeof parsed.expiresAt !== "string") return null;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      window.sessionStorage.removeItem(PENDING_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function RegisterPage() {
  const { user, register, startRegistration, checkRegistration, settings, meta, loading } = useAuth();
  const [, navigate] = useLocation();
  const [step, setStep] = useState<Step>("form");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<TelegramRegistrationStart | null>(null);
  const [remaining, setRemaining] = useState(0);
  const signupCredits = settings?.signupCredits ?? 100;
  const requiresTelegram = Boolean(meta?.registration?.requiresTelegram);

  const finish = useCallback(
    (name: string) => {
      try {
        window.sessionStorage.setItem("nib.welcome", name);
      } catch {
        /* storage blocked */
      }
      clearStoredPending();
      navigate("/app");
    },
    [navigate]
  );

  // Restore a verification step if the tab was reloaded while waiting for Telegram.
  useEffect(() => {
    if (!requiresTelegram || step !== "form" || pending) return;
    const stored = readStoredPending();
    if (!stored) return;
    setPending(stored);
    setRemaining(Math.max(0, Math.ceil((new Date(stored.expiresAt).getTime() - Date.now()) / 1000)));
    setStep("verify");
  }, [requiresTelegram, step, pending]);

  // Countdown for the one-time verification link.
  useEffect(() => {
    if (step !== "verify" || !pending) return;
    const deadline = new Date(pending.expiresAt).getTime();
    const tick = () => setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [step, pending]);

  // Poll the server while the official bot waits for the Start press.
  useEffect(() => {
    if (step !== "verify" || !pending) return;
    let cancelled = false;
    let timer = 0;
    const poll = async () => {
      try {
        const result = await checkRegistration(pending.token);
        if (cancelled) return;
        if (result.status === "completed") {
          finish(result.user.username);
          return;
        }
        if (result.status === "expired") {
          clearStoredPending();
          setStep("expired");
          return;
        }
        timer = window.setTimeout(poll, 2000);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && [400, 404, 409, 410].includes(err.status)) {
          clearStoredPending();
          setPending(null);
          setStep("form");
          setError(errorMessage(err));
          return;
        }
        // Transient network error: keep waiting while the link is still valid.
        timer = window.setTimeout(poll, 3000);
      }
    };
    timer = window.setTimeout(poll, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [step, pending, checkRegistration, finish]);

  if (!loading && user) return <Redirect to="/app" />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      if (requiresTelegram) {
        const started = await startRegistration({ email, username, password, website });
        try {
          window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(started));
        } catch {
          /* storage blocked */
        }
        setPending(started);
        setRemaining(started.expiresInSeconds);
        setStep("verify");
        return;
      }
      const created = await register({ email, username, password });
      finish(created.username);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const cancelVerification = () => {
    clearStoredPending();
    setPending(null);
    setStep("form");
    setError("");
  };

  const minutes = Math.floor(remaining / 60);
  const seconds = String(remaining % 60).padStart(2, "0");

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="blueprint-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-6 sm:py-8">
        <div className="flex items-center lg:hidden">
          <Logo />
        </div>

        <div className="flex flex-1 items-center py-8">
          <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-[1.05fr_0.92fr] lg:gap-16">
            <div className="hidden lg:block">
              <div>
                <Logo />
              </div>
              <p className="eyebrow mt-10">
                <span className="h-1.5 w-1.5 rounded-full bg-signal-400" aria-hidden="true" />
                {signupCredits} free credits · no card required
              </p>
              <h2 className="mt-4 font-display text-[44px] font-extrabold leading-[1.04] tracking-[-0.035em] text-white">
                Describe a bot.
                <br />
                <span className="text-signal-300">Watch it come alive.</span>
              </h2>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-slate-400">
                Turn a plain-English idea into a real Telegram bot with generated Node.js files, a live runner, terminal,
                file manager and an AI assistant that can patch what breaks.
              </p>
              <ul className="mt-7 space-y-3 text-sm text-slate-300">
                {[
                  { icon: Sparkles, text: "Natural-language planning with a real AI planner" },
                  { icon: Smile, text: "Choose emoji replies on or off for every bot" },
                  { icon: Send, text: "Build from the website or the official Telegram bot" },
                ].map((row) => (
                  <li key={row.text} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
                      <row.icon size={12} aria-hidden="true" />
                    </span>
                    <span>{row.text}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex items-center gap-2 text-xs text-slate-500">
                <Check size={13} className="text-signal-400" aria-hidden="true" /> Your files stay yours — download or edit them any time
              </div>
              <div className="mt-8 border-t border-white/[0.06] pt-5">
                <OfficialBotLine url={meta?.officialBot.url} />
              </div>
            </div>

            <div className="w-full">
              <div className="panel p-6 md:p-7">
                {step === "verify" && pending ? (
                  <>
                    <div className="mb-6">
                      <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
                        <Send size={19} aria-hidden="true" />
                      </div>
                      <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-white">Verify with Telegram</h1>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                        One quick check in{" "}
                        <span className="font-semibold text-signal-300">@{pending.botUsername}</span> keeps automated bots out.
                        No account is created until Telegram confirms you.
                      </p>
                    </div>

                    <ol className="space-y-3 text-sm leading-relaxed text-slate-300">
                      <li className="flex items-start gap-2.5">
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border border-signal-400/25 bg-signal-400/[0.08] font-mono text-[11px] font-semibold text-signal-200">
                          1
                        </span>
                        <span>
                          Tap <span className="font-semibold text-white">Open @{pending.botUsername}</span> below.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border border-signal-400/25 bg-signal-400/[0.08] font-mono text-[11px] font-semibold text-signal-200">
                          2
                        </span>
                        <span>
                          Press <span className="font-semibold text-white">Start</span> in Telegram. If the chat is already
                          open, send:
                          <code className="mt-2 block break-all rounded-lg border border-white/[0.08] bg-ink-950/70 px-3 py-2 font-mono text-[12px] text-sand-200">
                            /start reg_{pending.token}
                          </code>
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border border-signal-400/25 bg-signal-400/[0.08] font-mono text-[11px] font-semibold text-signal-200">
                          3
                        </span>
                        <span>Keep this tab open. It finishes automatically once Telegram confirms.</span>
                      </li>
                    </ol>

                    <a
                      href={pending.deepLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="register-telegram-link"
                      className="btn-primary mt-5 w-full py-3"
                    >
                      <Send size={16} aria-hidden="true" /> Open @{pending.botUsername}
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>

                    <div
                      role="status"
                      aria-live="polite"
                      className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-signal-400/20 bg-signal-400/[0.05] px-3.5 py-2.5 text-xs text-slate-300"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Spinner size={14} className="text-signal-300" /> Waiting for Telegram verification…
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                        <Clock size={12} aria-hidden="true" /> {minutes}:{seconds} left
                      </span>
                    </div>

                    <button type="button" className="btn-ghost mt-3 w-full" onClick={cancelVerification}>
                      <RotateCcw size={14} aria-hidden="true" /> Use different details
                    </button>
                  </>
                ) : step === "expired" ? (
                  <>
                    <div className="mb-6">
                      <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-amber-400/25 bg-amber-400/[0.08] text-amber-200">
                        <Clock size={19} aria-hidden="true" />
                      </div>
                      <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-white">Verification link expired</h1>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                        Telegram did not confirm this sign-up in time, so no account was created. Start again to get a fresh
                        link — your details are still filled in.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-primary w-full py-3"
                      onClick={() => {
                        setStep("form");
                        setError("");
                      }}
                    >
                      <RotateCcw size={16} aria-hidden="true" /> Start again
                    </button>
                    <button type="button" className="btn-ghost mt-3 w-full" onClick={cancelVerification}>
                      Use different details
                    </button>
                  </>
                ) : (
                  <>
                    <div className="mb-6">
                      <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
                        <Sparkles size={19} />
                      </div>
                      <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-white">Create your account</h1>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                        Start with <span className="font-semibold text-signal-300">{signupCredits} free credits</span> — enough to generate and run your first bots.
                      </p>
                    </div>

                    <form onSubmit={submit} className="relative space-y-4">
                      {/* Honeypot: hidden from people and keyboard focus, tempting to form-filling bots. */}
                      <div className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-hidden opacity-0" aria-hidden="true">
                        <input
                          id="website"
                          name="website"
                          type="text"
                          className="h-px w-px border-0 p-0"
                          value={website}
                          onChange={(event) => setWebsite(event.target.value)}
                          tabIndex={-1}
                          autoComplete="off"
                          placeholder="https://example.com"
                        />
                      </div>
                      {error && <ErrorAlert message={error} />}
                      {requiresTelegram && (
                        <p className="flex items-start gap-2.5 rounded-xl border border-signal-400/20 bg-signal-400/[0.05] px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
                          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-signal-300" aria-hidden="true" />
                          <span>
                            New accounts are confirmed through{" "}
                            <span className="font-semibold text-signal-300">@{meta?.officialBot.username || "Telebot_officialBot"}</span>{" "}
                            so automated bots cannot sign up.
                          </span>
                        </p>
                      )}
                      <div>
                        <label htmlFor="email" className="label">Email</label>
                        <input
                          id="email"
                          type="email"
                          className="input"
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          placeholder="you@example.com"
                          autoComplete="email"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="username" className="label">Username</label>
                        <input
                          id="username"
                          className="input"
                          value={username}
                          onChange={(event) => setUsername(event.target.value)}
                          placeholder="botbuilder"
                          autoComplete="username"
                          minLength={3}
                          maxLength={24}
                          required
                        />
                        <p className="mt-1.5 text-xs text-slate-500">3–24 characters: letters, numbers, dots, dashes or underscores.</p>
                      </div>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="password" className="label">Password</label>
                          <input
                            id="password"
                            type="password"
                            className="input"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            placeholder="8+ characters"
                            autoComplete="new-password"
                            minLength={8}
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="confirm" className="label">Confirm password</label>
                          <input
                            id="confirm"
                            type="password"
                            className="input"
                            value={confirm}
                            onChange={(event) => setConfirm(event.target.value)}
                            placeholder="Repeat password"
                            autoComplete="new-password"
                            minLength={8}
                            required
                          />
                        </div>
                      </div>
                      <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
                        {busy ? <Spinner size={16} /> : <ArrowRight size={16} />}
                        {busy ? (requiresTelegram ? "Starting verification…" : "Creating account…") : "Create account"}
                      </button>
                      <p className="text-center text-xs leading-relaxed text-slate-500">
                        By creating an account you agree to the{" "}
                        <Link href="/privacy" className="text-signal-300 transition-colors hover:text-signal-200">privacy policy</Link>.
                      </p>
                    </form>
                  </>
                )}

                <p className="mt-5 text-center text-sm text-slate-400">
                  Already have an account?{" "}
                  <Link href="/login" className="font-semibold text-signal-300 transition-colors hover:text-signal-200">
                    Sign in
                  </Link>
                </p>
              </div>
              <div className="mt-5 text-center lg:hidden">
                <OfficialBotLine url={meta?.officialBot.url} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
