import { useEffect, type ReactNode } from "react";
import { AlertTriangle, Loader2, Send, X, Zap, type LucideIcon } from "lucide-react";
import { Link } from "wouter";
import type { ProjectStatus, User } from "../lib/api";

export function Spinner({ size = 16, className = "" }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />;
}

const STATUS_STYLES: Record<ProjectStatus, { label: string; classes: string; dot: string }> = {
  running: { label: "Running", classes: "border-signal-400/30 bg-signal-400/[0.08] text-signal-200", dot: "bg-signal-400" },
  starting: { label: "Starting", classes: "border-sky-400/30 bg-sky-400/[0.08] text-sky-300", dot: "bg-sky-400 animate-pulse" },
  installing: { label: "Installing", classes: "border-amber-400/30 bg-amber-400/[0.08] text-amber-200", dot: "bg-amber-300 animate-pulse" },
  stopped: { label: "Stopped", classes: "border-white/10 bg-white/[0.03] text-slate-400", dot: "bg-slate-600" },
  error: { label: "Error", classes: "border-rose-500/30 bg-rose-500/[0.08] text-rose-200", dot: "bg-rose-400" },
};

export function StatusBadge({ status, className = "" }: { status: ProjectStatus | string; className?: string }) {
  const style = STATUS_STYLES[(status as ProjectStatus) in STATUS_STYLES ? (status as ProjectStatus) : "stopped"];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${style.classes} ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function CreditPill({
  user,
  className = "",
  compact = false,
}: {
  user: User | null | undefined;
  className?: string;
  /** Shorter label for narrow mobile headers ("Unlimited" instead of "Unlimited credits"). */
  compact?: boolean;
}) {
  if (!user) return null;
  const label = user.isAdmin
    ? compact
      ? "Unlimited"
      : "Unlimited credits"
    : `${user.credits.toLocaleString()} credits`;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-signal-400/25 bg-signal-400/[0.07] px-2.5 py-1 text-xs font-semibold text-signal-200 ${className}`}
    >
      <Zap size={12} className="shrink-0 fill-signal-300 text-signal-300" />
      {label}
    </span>
  );
}

export function OfficialBotLine({ url, className = "" }: { url?: string; className?: string }) {
  return (
    <p className={`text-xs leading-relaxed text-slate-500 ${className}`}>
      you can also use our services on telegram via{" "}
      <a
        href={url || "https://t.me/Telebot_officialBot"}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 font-medium text-signal-300 transition-colors hover:text-signal-200"
      >
        <Send size={11} />
        @Telebot_officialBot
      </a>
    </p>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-2.5">{eyebrow}</div>}
        <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.025em] text-white md:text-[32px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ErrorAlert({ message, className = "" }: { message: string; className?: string }) {
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/[0.07] px-3.5 py-2.5 text-sm text-rose-200 ${className}`}>
      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-300" />
      <span className="whitespace-pre-wrap break-words">{message}</span>
    </div>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
  tone = "signal",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  tone?: "signal" | "mint" | "amber";
}) {
  const onClass = tone === "amber" ? "border-amber-400/50 bg-amber-400/30" : "border-signal-400/50 bg-signal-400/30";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? onClass : "border-white/10 bg-white/[0.06]"
      }`}
    >
      <span
        className={`absolute top-0.5 h-[22px] w-[22px] rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-all duration-200 ${
          checked ? (tone === "amber" ? "left-[22px] bg-amber-200" : "left-[22px] bg-signal-300") : "left-0.5 bg-slate-400"
        }`}
      />
    </button>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative w-full ${maxWidth} overflow-hidden rounded-2xl border border-white/[0.1] bg-ink-900 p-5 shadow-pop animate-fade-up`}>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
            aria-label="Close dialog"
          >
            <X size={17} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  onConfirm,
  onClose,
  busy = false,
  danger = true,
  children,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
  danger?: boolean;
  children?: ReactNode;
}) {
  return (
    <Modal open={open} title={title} onClose={onClose} maxWidth="max-w-md">
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-400">{message}</p>
      {children && <div className="mt-4">{children}</div>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn-ghost btn-sm" onClick={onClose} disabled={busy}>
          {"Cancel"}
        </button>
        <button type="button" className={`${danger ? "btn-danger" : "btn-primary"} btn-sm`} onClick={onConfirm} disabled={busy}>
          {busy ? (
            <>
              <Spinner size={13} /> {confirmLabel}
            </>
          ) : (
            confirmLabel
          )}
        </button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-white/[0.12] bg-white/[0.015] px-6 py-12 text-center">
      <div className="relative mb-4 grid h-12 w-12 place-items-center rounded-xl border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
        <Icon size={22} />
      </div>
      <h3 className="relative font-display text-base font-semibold text-white">{title}</h3>
      <p className="relative mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">{description}</p>
      {action && <div className="relative mt-5">{action}</div>}
    </div>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-signal-300">
      ← {label}
    </Link>
  );
}
