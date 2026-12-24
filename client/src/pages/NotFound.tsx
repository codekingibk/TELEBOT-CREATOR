import { Link } from "wouter";
import { Compass } from "lucide-react";
import { Logo } from "../components/Logo";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Logo />
      <div className="mt-8 grid h-14 w-14 place-items-center rounded-2xl border border-mint-400/20 bg-mint-400/[0.08] text-mint-300">
        <Compass size={26} />
      </div>
      <p className="mt-5 font-mono text-xs uppercase tracking-[0.2em] text-slate-500">404 — page not found</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-white">This page took a different route</h1>
      <p className="mt-2 max-w-md text-sm text-slate-400">
        The link may be old or mistyped. Head back to the landing page or jump into your dashboard.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="btn-ghost">Home</Link>
        <Link href="/app" className="btn-primary">Open dashboard</Link>
      </div>
    </div>
  );
}
