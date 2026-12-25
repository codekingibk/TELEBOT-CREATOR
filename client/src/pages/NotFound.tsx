import { Link } from "wouter";
import { ArrowLeft, Compass, LayoutDashboard } from "lucide-react";
import { Logo } from "../components/Logo";
import { Aurora, GradientText, Particles } from "../components/reactbits";

export function NotFoundPage() {
  return (
    <div className="relative isolate flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 text-center">
      <Aurora className="-z-10" opacity={0.8} />
      <Particles className="-z-10" count={18} />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-grid-fade opacity-60" />
      <Logo />
      <div className="mt-8 grid h-14 w-14 place-items-center rounded-2xl border border-mint-400/25 bg-mint-400/[0.08] text-mint-300 shadow-[0_0_36px_-12px_rgba(69,230,174,0.6)]">
        <Compass size={26} />
      </div>
      <p className="mt-5 font-mono text-xs uppercase tracking-[0.2em] text-slate-500">404 — page not found</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white md:text-4xl">
        This page took a different route
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
        The link may be old or mistyped. Head back to the landing page or jump into your dashboard to keep building with{" "}
        <GradientText className="font-semibold" speed={5}>TeleBot Creator</GradientText>.
      </p>
      <div className="mt-6 flex gap-3">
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
