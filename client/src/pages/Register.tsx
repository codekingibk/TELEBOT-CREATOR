import { useState, type FormEvent } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { ArrowRight, CheckCircle2, Send, Smile, Sparkles } from "lucide-react";
import { Logo } from "../components/Logo";
import { ErrorAlert, OfficialBotLine, Spinner } from "../components/ui";
import { Aurora, GradientText, Particles, ShinyText } from "../components/reactbits";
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
                {signupCredits} free credits · no card required
              </ShinyText>
            </span>
            <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white">
              Describe a bot.
              <br />
              <GradientText className="font-display text-4xl font-extrabold tracking-tight" speed={5}>
                Watch it come alive.
              </GradientText>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              Turn a plain-English idea into a real Telegram bot with generated Node.js files, a live runner, terminal,
              file manager and an AI assistant that can patch what breaks.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-400">
              {[
                { icon: Sparkles, text: "Natural-language planning with a real AI planner" },
                { icon: Smile, text: "Choose emoji replies on or off for every bot" },
                { icon: Send, text: "Build from the website or the official Telegram bot" },
              ].map((row) => (
                <li key={row.text} className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border border-mint-400/25 bg-mint-400/10 text-mint-300">
                    <row.icon size={12} />
                  </span>
                  <span>{row.text}</span>
                </li>
              ))}
            </ul>
            <div className="mt-7 flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2 size={13} className="text-mint-400" /> Your files stay yours — download or edit them any time
            </div>
            <OfficialBotLine url={meta?.officialBot.url} className="mt-4" />
          </div>

          <div className="w-full animate-fade-up">
            <div className="gradient-border relative overflow-hidden rounded-2xl p-6 shadow-card md:p-7">
              <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-sky-500/10 blur-3xl" />
              <div className="relative">
                <div className="mb-6">
                  <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-mint-400/25 bg-mint-400/10 text-mint-300 shadow-[0_0_28px_-10px_rgba(69,230,174,0.6)]">
                    <Sparkles size={19} />
                  </div>
                  <h1 className="font-display text-2xl font-bold text-white">Create your account</h1>
                  <p className="mt-1.5 text-sm text-slate-400">
                    Start with <span className="font-semibold text-mint-300">{signupCredits} free credits</span> — enough to generate and run your first bots.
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
                    <Link href="/privacy" className="text-mint-300 hover:text-mint-200">privacy policy</Link>.
                  </p>
                </form>

                <p className="mt-5 text-center text-sm text-slate-400">
                  Already have an account?{" "}
                  <Link href="/login" className="font-semibold text-mint-300 transition hover:text-mint-200">
                    Sign in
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
