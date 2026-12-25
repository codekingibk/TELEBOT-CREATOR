import { useEffect, useRef } from "react";
import { gsap, reducedMotion } from "../../lib/gsap";

interface ParticlesProps {
  count?: number;
  className?: string;
  colors?: string[];
}

/** ReactBits-style Particles: drifting glowing motes animated with GSAP. */
export function Particles({
  count = 26,
  className = "",
  colors = ["#7ff2cd", "#6eb4ff", "#c4b5fd", "#ffffff"],
}: ParticlesProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const nodes = gsap.utils.toArray<HTMLElement>(el.querySelectorAll(".rb-particle"));
    if (!nodes.length || reducedMotion()) return;

    const ctx = gsap.context(() => {
      nodes.forEach((node) => {
        gsap.set(node, {
          left: `${gsap.utils.random(2, 98)}%`,
          top: `${gsap.utils.random(4, 96)}%`,
          width: gsap.utils.random(2, 5),
          height: gsap.utils.random(2, 5),
          opacity: gsap.utils.random(0.15, 0.55),
        });
        gsap.to(node, {
          x: gsap.utils.random(-70, 70),
          y: gsap.utils.random(-90, 90),
          opacity: gsap.utils.random(0.25, 0.85),
          scale: gsap.utils.random(0.7, 1.6),
          duration: gsap.utils.random(6, 14),
          delay: gsap.utils.random(0, 4),
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      });
    }, el);

    return () => ctx.revert();
  }, [count]);

  return (
    <div ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {Array.from({ length: count }).map((_, index) => (
        <span
          key={index}
          className="rb-particle"
          style={{ color: colors[index % colors.length], opacity: 0 }}
        />
      ))}
    </div>
  );
}
