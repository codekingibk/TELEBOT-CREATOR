import { useEffect, useRef, type ElementType } from "react";
import { gsap, reducedMotion } from "../../lib/gsap";

interface SplitTextProps {
  text: string;
  className?: string;
  as?: ElementType;
  delay?: number;
  stagger?: number;
  duration?: number;
  by?: "chars" | "words";
  scroll?: boolean;
}

/** ReactBits-style Split Text: characters or words rise into place with GSAP. */
export function SplitText({
  text,
  className = "",
  as: Tag = "span",
  delay = 0,
  stagger,
  duration = 0.75,
  by = "chars",
  scroll = false,
}: SplitTextProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const targets = el.querySelectorAll<HTMLElement>("[data-split-item]");
    if (!targets.length) return;
    if (reducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.set(targets, { yPercent: 115, opacity: 0, rotateX: -40, transformOrigin: "50% 100%" });
      gsap.to(targets, {
        yPercent: 0,
        opacity: 1,
        rotateX: 0,
        duration,
        ease: "back.out(1.5)",
        stagger: stagger ?? (by === "chars" ? 0.026 : 0.055),
        delay,
        scrollTrigger: scroll ? { trigger: el, start: "top 88%", once: true } : undefined,
      });
    }, el);

    return () => ctx.revert();
  }, [text, by, delay, stagger, duration, scroll]);

  const words = text.split(" ");

  if (by === "words") {
    return (
      <Tag ref={ref as never} className={className} aria-label={text}>
        {words.map((word, wi) => (
          <span key={`${word}-${wi}`} className="inline-block overflow-hidden pb-[0.1em] align-bottom">
            <span data-split-item className="inline-block will-change-transform">
              {word}
              {wi < words.length - 1 ? "\u00A0" : ""}
            </span>
          </span>
        ))}
      </Tag>
    );
  }

  return (
    <Tag ref={ref as never} className={className} aria-label={text}>
      {words.map((word, wi) => (
        <span key={`${word}-${wi}`} className="inline-block whitespace-nowrap">
          <span className="inline-block overflow-hidden pb-[0.12em] align-bottom">
            {Array.from(word).map((char, ci) => (
              <span key={ci} data-split-item className="inline-block will-change-transform">
                {char}
              </span>
            ))}
          </span>
          {wi < words.length - 1 ? "\u00A0" : ""}
        </span>
      ))}
    </Tag>
  );
}
