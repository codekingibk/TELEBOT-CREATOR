import { useState, type FormEvent } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Logo } from "../components/Logo";
import { ErrorAlert, OfficialBotLine, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/api";

export function LoginPage() {
  const { user, login, meta, loading } = useAuth();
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
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="panel p-6 md:p-7">
          <div className="mb-6">
            <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl border border-mint-400/20 bg-mint-400/[0.08] text-mint-300">
              <LockKeyhole size={18} />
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
        <div className="mt-5 text-center">
          <OfficialBotLine url={meta?.officialBot.url} />
        </div>
      </div>
    </div>
  );
}
