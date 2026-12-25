import { useEffect, useRef, type ElementType, type ReactNode } from "react";
import { gsap, reducedMotion } from "../../lib/gsap";

interface ShinyTextProps {
  children: ReactNode;
  className?: string;
  as?: ElementType;
  speed?: number;
  baseColor?: string;
  shineColor?: string;
  disabled?: boolean;
}

/** ReactBits-style Shiny Text: a soft highlight sweeps across the label. */
export function ShinyText({
  children,
  className = "",
  as: Tag = "span",
  speed = 3.2,
  baseColor = "rgba(226, 232, 240, 0.72)",
  shineColor = "#ffffff",
  disabled = false,
}: ShinyTextProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || disabled || reducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { backgroundPosition: "180% 0%" },
        { backgroundPosition: "-180% 0%", duration: speed, ease: "none", repeat: -1 }
      );
    }, el);
    return () => ctx.revert();
  }, [speed, disabled]);

  return (
    <Tag
      ref={ref as never}
      className={`inline-block bg-clip-text text-transparent ${className}`}
      style={{
        backgroundImage: `linear-gradient(110deg, ${baseColor} 0%, ${baseColor} 38%, ${shineColor} 50%, ${baseColor} 62%, ${baseColor} 100%)`,
        backgroundSize: "220% 100%",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
      }}
    >
      {children}
    </Tag>
  );
}
