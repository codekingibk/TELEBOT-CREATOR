import { Link } from "wouter";
import { Zap } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-mint-400 to-sky-500 shadow-glow transition group-hover:scale-105">
        <Zap size={18} strokeWidth={2.6} className="fill-ink-950 text-ink-950" />
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-bold tracking-tight text-white">
          TeleBot <span className="text-mint-300">Creator</span>
        </span>
      )}
    </Link>
  );
}
