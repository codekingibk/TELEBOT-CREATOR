import { useEffect, useRef } from "react";
import { gsap, reducedMotion } from "../../lib/gsap";

interface CountUpProps {
  to: number;
  from?: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  decimals?: number;
}

function formatNumber(value: number, decimals: number): string {
  const fixed = value.toFixed(decimals);
  const [whole, fraction] = fixed.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction ? `${grouped}.${fraction}` : grouped;
}

/** ReactBits-style Count Up: numbers tick up from a start value when scrolled into view. */
export function CountUp({
  to,
  from = 0,
  duration = 1.7,
  prefix = "",
  suffix = "",
  className = "",
  decimals = 0,
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const render = (value: number) => {
      el.textContent = `${prefix}${formatNumber(value, decimals)}${suffix}`;
    };
    render(to);
    if (reducedMotion() || to === from) return;

    const counter = { value: from };
    const ctx = gsap.context(() => {
      gsap.to(counter, {
        value: to,
        duration,
        ease: "power2.out",
        onUpdate: () => render(counter.value),
        onComplete: () => render(to),
        scrollTrigger: { trigger: el, start: "top 95%", once: true },
      });
    }, el);
    return () => ctx.revert();
  }, [to, from, duration, prefix, suffix, decimals]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {formatNumber(to, decimals)}
      {suffix}
    </span>
  );
}
