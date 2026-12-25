import { useEffect, useRef, type ReactNode } from "react";
import { gsap, reducedMotion } from "../../lib/gsap";

interface MarqueeProps {
  children: ReactNode;
  className?: string;
  speed?: number;
  reverse?: boolean;
  pauseOnHover?: boolean;
  fade?: boolean;
  copies?: number;
}

/** ReactBits-style Marquee: an endless horizontal loop driven by GSAP. */
export function Marquee({
  children,
  className = "",
  speed = 26,
  reverse = false,
  pauseOnHover = true,
  fade = true,
  copies = 2,
}: MarqueeProps) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const track = wrap.querySelector<HTMLElement>(".rb-marquee__track");
    if (!track) return;
    if (reducedMotion()) return;

    const shift = 100 / copies;
    const tween = gsap.fromTo(
      track,
      { xPercent: reverse ? -shift : 0 },
      { xPercent: reverse ? 0 : -shift, duration: speed, ease: "none", repeat: -1 }
    );

    const pause = () => tween.pause();
    const resume = () => tween.resume();
    if (pauseOnHover) {
      wrap.addEventListener("pointerenter", pause);
      wrap.addEventListener("pointerleave", resume);
    }
    return () => {
      if (pauseOnHover) {
        wrap.removeEventListener("pointerenter", pause);
        wrap.removeEventListener("pointerleave", resume);
      }
      tween.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speed, reverse, pauseOnHover, copies]);

  return (
    <div ref={wrapRef} className={`rb-marquee ${fade ? "rb-marquee--fade" : ""} ${className}`}>
      <div className="rb-marquee__track">
        {Array.from({ length: copies }).map((_, copy) => (
          <div key={copy} aria-hidden={copy > 0} className="flex shrink-0 items-center gap-3 pr-3">
            {children}
          </div>
        ))}
      </div>
    </div>
  );
}
