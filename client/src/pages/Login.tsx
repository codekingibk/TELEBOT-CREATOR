import { useState, type FormEvent } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { ArrowRight, Check, LockKeyhole, ShieldCheck } from "lucide-react";
import { Logo } from "../components/Logo";
import { ErrorAlert, OfficialBotLine, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/api";

export function LoginPage() {
  const { user, login, meta, loading, settings } = useAuth();
  const [, navigate] = useLocation();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Redirect to="/app" />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(identifier, password);
      navigate("/app");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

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
                Your bot factory is waiting
              </p>
              <h2 className="mt-4 font-display text-[44px] font-extrabold leading-[1.04] tracking-[-0.035em] text-white">
                Welcome back to
                <br />
                <span className="text-signal-300">TeleBot Creator.</span>
              </h2>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-slate-400">
                Pick up where you left off — edit generated files, run commands in the live terminal, stream logs and debug
                with an AI assistant that knows your bot.
              </p>
              <ul className="mt-7 space-y-2.5 text-sm text-slate-300">
                {[
                  "Real Node.js runner with live logs",
                  "File manager, terminal and AI patches",
                  "Build from the official Telegram bot too",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check size={15} className="mt-0.5 shrink-0 text-signal-300" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck size={13} className="text-signal-400" aria-hidden="true" /> {settings?.signupCredits ?? 100} free credits for new accounts
              </div>
              <div className="mt-8 border-t border-white/[0.06] pt-5">
                <OfficialBotLine url={meta?.officialBot.url} />
              </div>
            </div>

            <div className="w-full">
              <div className="panel p-6 md:p-7">
                <div className="mb-6">
                  <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
                    <LockKeyhole size={19} />
                  </div>
                  <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-white">Welcome back</h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">Sign in to manage your bots, files and credits.</p>
                </div>

                <form onSubmit={submit} className="space-y-4">
                  {error && <ErrorAlert message={error} />}
                  <div>
                    <label htmlFor="identifier" className="label">Email or username</label>
                    <input
                      id="identifier"
                      className="input"
                      value={identifier}
                      onChange={(event) => setIdentifier(event.target.value)}
                      placeholder="you@example.com"
                      autoComplete="username"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="password" className="label">Password</label>
                    <input
                      id="password"
                      type="password"
                      className="input"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      required
                    />
                  </div>
                  <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
                    {busy ? <Spinner size={16} /> : <ArrowRight size={16} />}
                    {busy ? "Signing in…" : "Sign in"}
                  </button>
                </form>

                <p className="mt-5 text-center text-sm text-slate-400">
                  New to TeleBot Creator?{" "}
                  <Link href="/register" className="font-semibold text-signal-300 transition-colors hover:text-signal-200">
                    Create an account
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
