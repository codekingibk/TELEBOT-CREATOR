import { useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  Activity,
  Bot,
  Compass,
  FolderCode,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquareText,
  PlusCircle,
  Send,
  ShieldCheck,
  Trophy,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTour } from "../context/TourContext";
import { Logo } from "./Logo";
import { CreditPill, OfficialBotLine } from "./ui";

const NAV = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/app/new", label: "New Bot", icon: PlusCircle, exact: false },
  { href: "/app/projects", label: "Projects", icon: FolderCode, exact: false },
  { href: "/app/assistant", label: "AI Assistant", icon: MessageSquareText, exact: false },
  { href: "/templates", label: "Templates", icon: LayoutGrid, exact: false },
  { href: "/showcases", label: "Showcases", icon: Trophy, exact: false },
];

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const [location] = useLocation();
  const { user } = useAuth();

  const items = [...NAV];
  if (user?.isAdmin) items.push({ href: "/app/admin", label: "Admin", icon: ShieldCheck, exact: false });

  return (
    <nav className="flex flex-col gap-1" aria-label="Workspace">
      {items.map((item) => {
        const active = item.exact ? location === item.href : location.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`nav-link ${active ? "nav-link-active" : ""}`}
          >
            <Icon size={17} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function TelegramPromo({ url }: { url?: string }) {
  return (
    <a
      href={url || "https://t.me/Telebot_officialBot"}
      target="_blank"
      rel="noreferrer"
      className="group block rounded-xl border border-white/[0.08] bg-ink-950/60 p-3.5 transition-colors hover:border-signal-400/35"
    >
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Send size={12} className="text-signal-300" /> Official bot
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
        Build bots from chat with <span className="font-mono text-slate-300">/build</span>.
      </p>
      <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-signal-300">
        @Telebot_officialBot
        <span className="transition-transform group-hover:translate-x-0.5">→</span>
      </p>
    </a>
  );
}

function TourButton({ onStart, className = "" }: { onStart: () => void; className?: string }) {
  const { isDone } = useTour();
  return (
    <button type="button" onClick={onStart} className={`nav-link w-full text-left ${className}`}>
      <Compass size={17} />
      {isDone("app") ? "Replay the tour" : "Take the tour"}
    </button>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { user, settings, logout, meta } = useAuth();
  const { startTour } = useTour();
  const [mobileOpen, setMobileOpen] = useState(false);
  const officialUrl = meta?.officialBot.url;

  const startAppTour = () => {
    setMobileOpen(false);
    startTour("app");
  };

  if (settings?.maintenanceEnabled && user && !user.isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
        <div className="panel w-full max-w-lg p-8 text-center">
          <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl border border-amber-400/25 bg-amber-400/[0.08] text-amber-200">
            <Wrench size={26} />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-white">Under maintenance</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">{settings.maintenanceMessage}</p>
          <div className="mt-6 flex justify-center gap-3">
            <button type="button" className="btn-ghost btn-sm" onClick={() => logout()}>
              <LogOut size={14} /> Sign out
            </button>
          </div>
          <OfficialBotLine url={officialUrl} className="mt-6" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-white/[0.06] bg-ink-950/90 px-3 backdrop-blur-xl sm:px-4 md:hidden">
        <Logo />
        <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
          <CreditPill
            user={user}
            compact
            className="!gap-1 !px-2 !py-1 !text-[11px] sm:!gap-1.5 sm:!px-2.5 sm:!text-xs"
          />
          <button
            type="button"
            data-tour="mobile-menu-button"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-white/[0.12] bg-white/[0.03] text-slate-200"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label="Toggle navigation"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>
      {mobileOpen && (
        <div className="sticky top-14 z-30 border-b border-white/[0.06] bg-ink-950/95 px-4 py-4 backdrop-blur-xl md:hidden">
          <NavItems onNavigate={() => setMobileOpen(false)} />
          <div className="mt-2">
            <TourButton onStart={startAppTour} />
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-4">
            <div className="min-w-0 text-sm">
              <p className="truncate font-semibold text-white">{user?.username}</p>
              <p className="truncate text-xs text-slate-500">{user?.email}</p>
            </div>
            <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => logout()}>
              <LogOut size={14} /> Sign out
            </button>
          </div>
          <div className="mt-3">
            <TelegramPromo url={officialUrl} />
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto border-r border-white/[0.06] bg-ink-900 px-4 py-5 md:flex">
        <div className="px-1.5">
          <Logo />
        </div>
        <div data-tour="desktop-nav" className="mt-8 flex-1">
          <p className="mb-2 px-3.5 text-xs font-medium text-slate-500">Workspace</p>
          <NavItems />
          <div className="mt-2 border-t border-white/[0.06] pt-2">
            <TourButton onStart={startAppTour} />
          </div>
        </div>
        <div className="space-y-3">
          <TelegramPromo url={officialUrl} />
          <div className="rounded-xl border border-white/[0.07] bg-ink-950/60 p-3">
            <div className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-signal-400/25 bg-signal-400/[0.1] font-display text-sm font-bold text-signal-200">
                {user?.username?.slice(0, 1).toUpperCase() || "?"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{user?.username}</p>
                <p className="truncate text-[11px] text-slate-500">
                  {user?.isAdmin ? "Administrator" : user?.isPremium ? "Premium" : "Free plan"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/5 hover:text-rose-300"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={15} />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <CreditPill user={user} />
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Bot size={12} /> {user?.isAdmin ? "Admin" : "Builder"}
              </span>
            </div>
          </div>
        </div>
      </aside>

      <div className="md:pl-64">
        {settings?.maintenanceEnabled && user?.isAdmin && (
          <div className="border-b border-amber-400/20 bg-amber-400/[0.06] px-4 py-2.5 text-center text-xs text-amber-200 md:px-8">
            <Activity size={13} className="mr-1.5 inline" />
            Maintenance mode is ON — regular users are locked out.{" "}
            <Link href="/app/admin" className="font-semibold underline decoration-amber-300/50 underline-offset-2 hover:text-amber-100">
              Manage in Admin
            </Link>
          </div>
        )}
        <main className="relative mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
