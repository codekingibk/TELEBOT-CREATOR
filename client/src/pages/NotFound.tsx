import { Link } from "wouter";
import { ArrowLeft, Compass, LayoutDashboard } from "lucide-react";
import { Logo } from "../components/Logo";

export function NotFoundPage() {
  return (
    <div className="relative isolate flex min-h-screen flex-col items-center justify-center overflow-hidden px-5 text-center">
      <div className="blueprint-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
      <Logo />
      <div className="mt-8 grid h-14 w-14 place-items-center rounded-2xl border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
        <Compass size={26} />
      </div>
      <p className="mt-5 font-mono text-[13px] text-signal-300">404 — page not found</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-white md:text-4xl">
        This page took a different route
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
        The link may be old or mistyped. Head back to the landing page or jump into your dashboard to keep building with{" "}
        <span className="font-semibold text-signal-300">TeleBot Creator</span>.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-ghost">
          <ArrowLeft size={15} /> Home
        </Link>
        <Link href="/app" className="btn-primary">
          <LayoutDashboard size={15} /> Open dashboard
        </Link>
      </div>
    </div>
  );
}
