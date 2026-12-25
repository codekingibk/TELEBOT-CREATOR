import { useEffect, useRef, type ElementType } from "react";
import { gsap, reducedMotion } from "../../lib/gsap";

interface BlurTextProps {
  text: string;
  className?: string;
  as?: ElementType;
  delay?: number;
  stagger?: number;
  duration?: number;
  threshold?: string;
}

/** ReactBits-style Blur Text: words sharpen from blurred to crisp as they enter view. */
export function BlurText({
  text,
  className = "",
  as: Tag = "p",
  delay = 0,
  stagger = 0.045,
  duration = 0.7,
  threshold = "top 92%",
}: BlurTextProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const words = el.querySelectorAll<HTMLElement>("[data-blur-word]");
    if (!words.length || reducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.set(words, { opacity: 0, y: 14, filter: "blur(10px)" });
      gsap.to(words, {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        duration,
        ease: "power3.out",
        stagger,
        delay,
        scrollTrigger: { trigger: el, start: threshold, once: true },
      });
    }, el);

    return () => ctx.revert();
  }, [text, delay, stagger, duration, threshold]);

  return (
    <Tag ref={ref as never} className={className} aria-label={text}>
      {text.split(" ").map((word, index) => (
        <span key={`${word}-${index}`} data-blur-word className="inline-block will-change-transform">
          {word}
          {index < text.split(" ").length - 1 ? "\u00A0" : ""}
        </span>
      ))}
    </Tag>
  );
}
