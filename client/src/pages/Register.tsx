import { useState, type FormEvent } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { ArrowRight, Sparkles } from "lucide-react";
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
      navigate("/app");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="panel p-6 md:p-7">
          <div className="mb-6">
            <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl border border-mint-400/20 bg-mint-400/[0.08] text-mint-300">
              <Sparkles size={18} />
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
            <div className="grid gap-4 sm:grid-cols-2">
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
        <div className="mt-5 text-center">
          <OfficialBotLine url={meta?.officialBot.url} />
        </div>
      </div>
    </div>
  );
}
