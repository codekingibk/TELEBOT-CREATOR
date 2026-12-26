import { Link } from "wouter";
import { Zap } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group inline-flex shrink-0 items-center gap-2 sm:gap-2.5">
      <span className="relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-mint-300 via-mint-400 to-sky-500 shadow-glow transition duration-300 group-hover:rotate-3 group-hover:scale-105 sm:h-9 sm:w-9">
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.55),transparent_55%)]" />
        <Zap size={17} strokeWidth={2.6} className="relative fill-ink-950 text-ink-950" />
      </span>
      {!compact && (
        <span className="whitespace-nowrap font-display text-[15px] font-bold tracking-tight text-white max-[349px]:hidden sm:text-[17px]">
          TeleBot <span className="text-gradient">Creator</span>
        </span>
      )}
    </Link>
  );
}
