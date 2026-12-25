import { useEffect, useRef, type ElementType, type ReactNode } from "react";
import { gsap, reducedMotion } from "../../lib/gsap";

interface GradientTextProps {
  children: ReactNode;
  className?: string;
  as?: ElementType;
  from?: string;
  via?: string;
  to?: string;
  speed?: number;
}

/** ReactBits-style Gradient Text: flowing gradient clipped to the glyphs. */
export function GradientText({
  children,
  className = "",
  as: Tag = "span",
  from = "#7ff2cd",
  via = "#6eb4ff",
  to = "#c4b5fd",
  speed = 4,
}: GradientTextProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { backgroundPosition: "0% 50%" },
        { backgroundPosition: "100% 50%", duration: speed, ease: "sine.inOut", repeat: -1, yoyo: true }
      );
    }, el);
    return () => ctx.revert();
  }, [speed, from, via, to]);

  return (
    <Tag
      ref={ref as never}
      className={`inline-block bg-clip-text text-transparent ${className}`}
      style={{
        backgroundImage: `linear-gradient(100deg, ${from}, ${via} 45%, ${to} 70%, ${from})`,
        backgroundSize: "300% 100%",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
      }}
    >
      {children}
    </Tag>
  );
}
