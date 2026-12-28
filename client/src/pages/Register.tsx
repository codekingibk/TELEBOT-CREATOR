import { useState, type FormEvent } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { ArrowRight, Check, Send, Smile, Sparkles } from "lucide-react";
import { Logo } from "../components/Logo";
import { ErrorAlert, OfficialBotLine, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/api";

export function RegisterPage() {
  const { user, register, settings, meta, loading } = useAuth();
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const signupCredits = settings?.signupCredits ?? 100;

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
      await register({ email, username, password });
      try {
        window.sessionStorage.setItem("nib.welcome", username);
      } catch {
        /* storage blocked */
      }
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
                <div className="mb-6">
                  <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
                    <Sparkles size={19} />
                  </div>
                  <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-white">Create your account</h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                    Start with <span className="font-semibold text-signal-300">{signupCredits} free credits</span> — enough to generate and run your first bots.
                  </p>
                </div>

                <form onSubmit={submit} className="space-y-4">
                  {error && <ErrorAlert message={error} />}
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
                    {busy ? "Creating account…" : "Create account"}
                  </button>
                  <p className="text-center text-xs leading-relaxed text-slate-500">
                    By creating an account you agree to the{" "}
                    <Link href="/privacy" className="text-signal-300 transition-colors hover:text-signal-200">privacy policy</Link>.
                  </p>
                </form>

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
