import { useEffect, useRef, type MouseEventHandler, type ReactNode } from "react";
import { Link } from "wouter";
import { gsap, reducedMotion } from "../../lib/gsap";

interface StarBorderProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  color?: string;
  speed?: number;
  to?: string;
  href?: string;
  target?: string;
  rel?: string;
  type?: "button" | "submit";
  onClick?: MouseEventHandler<HTMLElement>;
  disabled?: boolean;
  title?: string;
}

/** ReactBits-style Star Border: light sparks orbit the button edge. */
export function StarBorder({
  children,
  className = "",
  innerClassName = "",
  color = "#5ff5c0",
  speed = 4.5,
  to,
  href,
  target,
  rel,
  type = "button",
  onClick,
  disabled,
  title,
}: StarBorderProps) {
  const bottomRef = useRef<HTMLSpanElement>(null);
  const topRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (reducedMotion()) return;
    const ctx = gsap.context(() => {
      if (bottomRef.current) {
        gsap.fromTo(bottomRef.current, { xPercent: -110 }, { xPercent: 240, duration: speed, ease: "none", repeat: -1 });
      }
      if (topRef.current) {
        gsap.fromTo(topRef.current, { xPercent: 240 }, { xPercent: -110, duration: speed, ease: "none", repeat: -1 });
      }
    });
    return () => ctx.revert();
  }, [speed]);

  const sparkStyle = { background: `linear-gradient(90deg, transparent, ${color}, transparent)`, boxShadow: `0 0 12px ${color}` };

  const inner = (
    <>
      <span ref={bottomRef} aria-hidden className="star-border__spark star-border__spark--bottom" style={sparkStyle} />
      <span ref={topRef} aria-hidden className="star-border__spark star-border__spark--top" style={sparkStyle} />
      <span className={`star-border__inner ${innerClassName}`}>{children}</span>
    </>
  );

  const classes = `star-border ${className}`;
  if (to) {
    return (
      <Link href={to} className={classes}>
        {inner}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} target={target} rel={rel} className={classes} onClick={onClick as never}>
        {inner}
      </a>
    );
  }
  return (
    <button type={type} title={title} className={classes} onClick={onClick as never} disabled={disabled}>
      {inner}
    </button>
  );
}
