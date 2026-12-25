import { useEffect, useRef, type ElementType, type ReactNode } from "react";
import { gsap, reducedMotion } from "../../lib/gsap";

interface AnimatedContentProps {
  children: ReactNode;
  className?: string;
  as?: ElementType;
  delay?: number;
  distance?: number;
  duration?: number;
  scale?: number;
  /** Animate on mount instead of waiting for the scroll trigger. */
  immediate?: boolean;
  /** Disable the animation entirely (content stays fully visible). */
  disabled?: boolean;
  start?: string;
}

/** ReactBits-style Animated Content: blocks glide up and settle in with GSAP. */
export function AnimatedContent({
  children,
  className = "",
  as: Tag = "div",
  delay = 0,
  distance = 28,
  duration = 0.8,
  scale = 1,
  immediate = false,
  disabled = false,
  start = "top 90%",
}: AnimatedContentProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || disabled || reducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: distance, scale },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration,
          delay,
          ease: "power3.out",
          clearProps: "transform,filter",
          scrollTrigger: immediate ? undefined : { trigger: el, start, once: true },
        }
      );
    }, el);

    return () => ctx.revert();
  }, [delay, distance, duration, scale, immediate, disabled, start]);

  return (
    <Tag ref={ref as never} className={className}>
      {children}
    </Tag>
  );
}
