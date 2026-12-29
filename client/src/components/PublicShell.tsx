import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Send } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Logo } from "./Logo";

function navClass(active: boolean): string {
  return `rounded-lg px-3 py-2 text-sm transition-colors ${
    active ? "bg-white/[0.06] font-semibold text-white" : "text-slate-400 hover:text-white"
  }`;
}

export function PublicShell({ children }: { children: ReactNode }) {
  const { user, meta } = useAuth();
  const [location] = useLocation();
  const officialUrl = meta?.officialBot.url || "https://t.me/Telebot_officialBot";

  const links = [
    { href: "/templates", label: "Templates" },
    { href: "/showcases", label: "Showcases" },
  ];

  return (
    <div className="relative min-h-screen">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 h-16 border-b border-white/[0.06] bg-ink-950/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-5">
          <Logo />
          <nav className="ml-3 hidden items-center gap-1 md:flex" aria-label="Public pages">
            {links.map((item) => (
              <Link key={item.href} href={item.href} className={navClass(location === item.href)} aria-current={location === item.href ? "page" : undefined}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {user ? (
              <Link href="/app" className="btn-primary btn-sm">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn-ghost btn-sm">
                  Sign in
                </Link>
                <Link href="/register" className="btn-primary btn-sm">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="border-b border-white/[0.06] bg-ink-950/70 md:hidden">
        <nav className="mx-auto flex max-w-6xl items-center gap-1.5 px-5 py-2" aria-label="Public pages mobile">
          {links.map((item) => (
            <Link key={item.href} href={item.href} className={navClass(location === item.href)} aria-current={location === item.href ? "page" : undefined}>
              {item.label}
            </Link>
          ))}
          <a
            href={officialUrl}
            target="_blank"
            rel="noreferrer"
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium text-signal-300 transition-colors hover:text-signal-200"
          >
            <Send size={12} aria-hidden="true" /> Official bot
          </a>
        </nav>
      </div>

      <main id="main" className="relative mx-auto w-full max-w-6xl px-5 py-10 md:py-14">
        {children}
      </main>

      <footer className="mt-10 border-t border-white/[0.06] bg-ink-950 px-5 py-10">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Logo />
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
                Working Telegram bot templates and community showcases, built on TeleBot Creator&apos;s Node.js runner.
              </p>
            </div>
            <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-400" aria-label="Footer">
              {links.map((item) => (
                <Link key={item.href} href={item.href} className="transition-colors hover:text-white">
                  {item.label}
                </Link>
              ))}
              <a href={officialUrl} target="_blank" rel="noreferrer" className="transition-colors hover:text-white">
                Official bot
              </a>
              <Link href="/privacy" className="transition-colors hover:text-white">
                Privacy policy
              </Link>
              {user ? (
                <Link href="/app" className="font-medium text-signal-300 transition-colors hover:text-signal-200">
                  Dashboard
                </Link>
              ) : (
                <Link href="/login" className="font-medium text-signal-300 transition-colors hover:text-signal-200">
                  Sign in
                </Link>
              )}
            </nav>
          </div>
          <div className="mt-8 border-t border-white/[0.06] pt-6 text-xs leading-relaxed text-slate-500">
            © 2026 TeleBot Creator. Template files are written to your own workspace and run as ordinary Node.js bots.
          </div>
        </div>
      </footer>
    </div>
  );
}
