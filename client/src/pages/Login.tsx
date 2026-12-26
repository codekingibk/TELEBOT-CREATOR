import { useState, type FormEvent } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { ArrowRight, CheckCircle2, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "../components/Logo";
import { ErrorAlert, OfficialBotLine, Spinner } from "../components/ui";
import { Aurora, GradientText, Particles, ShinyText } from "../components/reactbits";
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
    <div className="auth-shell relative isolate flex min-h-screen items-center justify-center px-4 py-10">
      <Aurora className="-z-10" opacity={0.9} />
      <Particles className="-z-10" count={18} />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-grid-fade opacity-60" />

      <div className="w-full max-w-5xl">
        <div className="mb-6 flex justify-center lg:hidden">
          <Logo />
        </div>
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.05fr_0.92fr]">
          <div className="hidden lg:block">
            <Logo />
            <span className="eyebrow mt-8">
              <Sparkles size={13} />
              <ShinyText speed={3} baseColor="rgba(127, 242, 205, 0.9)" shineColor="#ffffff">
                Your bot factory is waiting
              </ShinyText>
            </span>
            <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white">
              Welcome back to
              <br />
              <GradientText className="font-display text-4xl font-extrabold tracking-tight" speed={5}>
                TeleBot Creator
              </GradientText>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              Pick up where you left off — edit generated files, run commands in the live terminal, stream logs and debug
              with an AI assistant that knows your bot.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-400">
              {[
                "Real Node.js runner with live logs",
                "File manager, terminal and AI patches",
                "Build from the official Telegram bot too",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-mint-400" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <div className="mt-7 flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck size={13} className="text-mint-400" /> {settings?.signupCredits ?? 100} free credits for new accounts
            </div>
            <OfficialBotLine url={meta?.officialBot.url} className="mt-4" />
          </div>

          <div className="w-full animate-fade-up">
            <div className="gradient-border relative overflow-hidden rounded-2xl p-6 shadow-card md:p-7">
              <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-mint-400/10 blur-3xl" />
              <div className="relative">
                <div className="mb-6">
                  <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-mint-400/25 bg-mint-400/10 text-mint-300 shadow-[0_0_28px_-10px_rgba(69,230,174,0.6)]">
                    <LockKeyhole size={19} />
                  </div>
                  <h1 className="font-display text-2xl font-bold text-white">Welcome back</h1>
                  <p className="mt-1.5 text-sm text-slate-400">Sign in to manage your bots, files and credits.</p>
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
                  <Link href="/register" className="font-semibold text-mint-300 transition hover:text-mint-200">
                    Create an account
                  </Link>
                </p>
              </div>
            </div>
            <div className="mt-5 text-center lg:hidden">
              <OfficialBotLine url={meta?.officialBot.url} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
