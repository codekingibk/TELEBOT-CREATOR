import { useEffect, useRef } from "react";
import { gsap, reducedMotion } from "../../lib/gsap";

interface AuroraProps {
  className?: string;
  colors?: [string, string, string];
  opacity?: number;
}

/** ReactBits-style Aurora: slow drifting light blobs animated with GSAP. */
export function Aurora({
  className = "",
  colors = ["#45e6ae", "#4b93ff", "#a78bfa"],
  opacity = 1,
}: AuroraProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const ctx = gsap.context(() => {
      const blobs = gsap.utils.toArray<HTMLElement>(".aurora-blob");
      blobs.forEach((blob, index) => {
        gsap.to(blob, {
          xPercent: gsap.utils.random(-28, 28),
          yPercent: gsap.utils.random(-24, 24),
          scale: gsap.utils.random(0.82, 1.22),
          rotation: gsap.utils.random(-45, 45),
          duration: gsap.utils.random(9, 16),
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          delay: index * 0.7,
        });
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div
        className="aurora-blob left-[-12%] top-[-22%] h-[560px] w-[560px]"
        style={{ background: `radial-gradient(circle at center, ${colors[0]}, transparent 62%)`, opacity: 0.34 * opacity }}
      />
      <div
        className="aurora-blob right-[-14%] top-[-10%] h-[620px] w-[620px]"
        style={{ background: `radial-gradient(circle at center, ${colors[1]}, transparent 62%)`, opacity: 0.3 * opacity }}
      />
      <div
        className="aurora-blob bottom-[-30%] left-[28%] h-[560px] w-[560px]"
        style={{ background: `radial-gradient(circle at center, ${colors[2]}, transparent 62%)`, opacity: 0.24 * opacity }}
      />
    </div>
  );
}
