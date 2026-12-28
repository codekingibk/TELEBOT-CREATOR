import { Link } from "wouter";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group inline-flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label="TeleBot Creator home">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-signal-400 transition-colors duration-200 group-hover:bg-signal-300 sm:h-9 sm:w-9">
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
          <path
            d="M6.5 7.5 11.5 12l-5 4.5"
            fill="none"
            stroke="#170b05"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M13.5 16.5h4" fill="none" stroke="#170b05" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </span>
      {!compact && (
        <span className="whitespace-nowrap font-display text-[16px] font-bold tracking-[-0.02em] text-white max-[349px]:hidden sm:text-[17px]">
          TeleBot <span className="text-signal-300">Creator</span>
        </span>
      )}
    </Link>
  );
}
