import { useRef, type CSSProperties, type HTMLAttributes, type MouseEvent, type ReactNode } from "react";

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  spotlightColor?: string;
  className?: string;
  /** Disable the cursor spotlight while keeping the card wrapper. */
  staticCard?: boolean;
}

/** ReactBits-style Spotlight Card: a soft radial light follows the cursor. */
export function SpotlightCard({
  children,
  className = "",
  spotlightColor = "rgba(95, 245, 192, 0.16)",
  staticCard = false,
  onMouseMove,
  ...rest
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMove = (event: MouseEvent<HTMLDivElement>) => {
    onMouseMove?.(event);
    const el = ref.current;
    if (!el || staticCard) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      className={`spotlight-card ${className}`}
      style={staticCard ? undefined : ({ "--spot-color": spotlightColor } as CSSProperties)}
      {...rest}
    >
      {children}
    </div>
  );
}
