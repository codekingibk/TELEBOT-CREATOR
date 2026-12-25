import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  FileCode2,
  Info,
  MessageSquareText,
  Package,
  Play,
  ShieldCheck,
  Sparkles,
  Square,
  UserPlus,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Activity } from "../lib/api";
import { timeAgo } from "../lib/format";
import { gsap, reducedMotion } from "../lib/gsap";

const STYLES: Record<string, { icon: LucideIcon; className: string }> = {
  generation: { icon: Sparkles, className: "text-mint-300 border-mint-400/20 bg-mint-400/[0.08]" },
  install: { icon: Package, className: "text-sky-400 border-sky-400/20 bg-sky-400/[0.08]" },
  start: { icon: Play, className: "text-mint-300 border-mint-400/20 bg-mint-400/[0.08]" },
  stop: { icon: Square, className: "text-slate-400 border-white/10 bg-white/[0.04]" },
  error: { icon: AlertTriangle, className: "text-rose-300 border-rose-500/20 bg-rose-500/[0.08]" },
  file: { icon: FileCode2, className: "text-sky-400 border-sky-400/20 bg-sky-400/[0.08]" },
  ai: { icon: MessageSquareText, className: "text-violet-300 border-violet-400/20 bg-violet-400/[0.08]" },
  debug: { icon: Wrench, className: "text-amber-300 border-amber-400/20 bg-amber-400/[0.08]" },
  credits: { icon: Zap, className: "text-amber-300 border-amber-400/20 bg-amber-400/[0.08]" },
  admin: { icon: ShieldCheck, className: "text-rose-300 border-rose-500/20 bg-rose-500/[0.08]" },
  account: { icon: UserPlus, className: "text-sky-400 border-sky-400/20 bg-sky-400/[0.08]" },
  info: { icon: Info, className: "text-slate-400 border-white/10 bg-white/[0.04]" },
};

export function ActivityList({ activities, emptyText = "No activity yet." }: { activities: Activity[]; emptyText?: string }) {
  const listRef = useRef<HTMLUListElement>(null);
  const signature = activities.map((activity) => activity.id).join("|");

  // GSAP stagger on mount/refresh; always ends fully visible (clearProps) so lists never stick at opacity 0.
  useEffect(() => {
    const el = listRef.current;
    if (!el || reducedMotion()) return;
    const items = el.querySelectorAll("li");
    if (items.length === 0) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        items,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.32, stagger: 0.035, ease: "power2.out", clearProps: "opacity,transform" }
      );
    }, el);
    return () => ctx.revert();
  }, [signature]);

  if (activities.length === 0) {
    return <p className="py-6 text-center text-sm text-slate-500">{emptyText}</p>;
  }
  return (
    <ul ref={listRef} className="divide-y divide-white/[0.05]">
      {activities.map((activity) => {
        const style = STYLES[activity.type] || STYLES.info;
        const Icon = style.icon;
        return (
          <li key={activity.id} className="flex items-start gap-3 py-3">
            <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${style.className}`}>
              <Icon size={14} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug text-slate-300">{activity.message}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{timeAgo(activity.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
