import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { MessageSquareText, MoreHorizontal, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTour } from "../context/TourContext";
import { reducedMotion } from "../lib/gsap";
import { NIB_SIGNAL_EVENT, type NibMood, type NibSignalDetail } from "./bus";
import { pickFact, type NibFact } from "./facts";
import "./nib.css";

const MOOD_KIND: Record<NibMood, string> = {
  idle: "Nib says",
  curious: "Nib wonders",
  happy: "Nice",
  excited: "Let's go",
  sad: "Oh no",
  thinking: "Thinking…",
  wave: "Hello",
};

const SPARK = "M 0 -5.4 L 1.5 -1.5 L 5.4 0 L 1.5 1.5 L 0 5.4 L -1.5 1.5 L -5.4 0 L -1.5 -1.5 Z";

/** Nib's artwork. Static on its own (used for the Assistant page badge); the actor adds moods via CSS. */
function NibArt() {
  return (
    <svg className="nib-svg" viewBox="0 0 120 136" aria-hidden="true" focusable="false">
      <ellipse cx="60" cy="129" rx="27" ry="5" fill="rgba(0,0,0,0.42)" />

      {/* sparks — only visible in the excited mood */}
      <g>
        <g transform="translate(14 20)">
          <path className="nib-spark nib-spark-1" d={SPARK} fill="#ff925f" />
        </g>
        <g transform="translate(106 16)">
          <path className="nib-spark nib-spark-2" d={SPARK} fill="#ff925f" />
        </g>
        <g transform="translate(112 52)">
          <path className="nib-spark nib-spark-3" d={SPARK} fill="#ff6a2a" />
        </g>
        <g transform="translate(8 54)">
          <path className="nib-spark nib-spark-4" d={SPARK} fill="#ff6a2a" />
        </g>
      </g>

      {/* antenna */}
      <g className="nib-antenna">
        <path d="M 60 23 L 60 16" stroke="#141619" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        <circle className="nib-bulb" cx="60" cy="10.5" r="5.4" fill="#ff6a2a" stroke="#0c0d0f" strokeWidth="2.4" />
      </g>

      {/* arms (stubs behind the body so they read as attached) */}
      <g className="nib-arm nib-arm-l">
        <rect x="4" y="58" width="14" height="20" rx="7" fill="#f4f1ea" stroke="#141619" strokeWidth="3.2" />
      </g>
      <g className="nib-arm nib-arm-r">
        <rect x="102" y="58" width="14" height="20" rx="7" fill="#f4f1ea" stroke="#141619" strokeWidth="3.2" />
      </g>

      {/* feet */}
      <rect x="33" y="103" width="19" height="13" rx="6.5" fill="#f4f1ea" stroke="#141619" strokeWidth="3.2" />
      <rect x="68" y="103" width="19" height="13" rx="6.5" fill="#f4f1ea" stroke="#141619" strokeWidth="3.2" />

      {/* body */}
      <rect x="16" y="22" width="88" height="86" rx="30" fill="#f4f1ea" stroke="#141619" strokeWidth="3.2" />

      {/* face panel */}
      <rect x="27" y="31" width="66" height="42" rx="17" fill="#fbf8f2" stroke="#141619" strokeWidth="2.4" />

      {/* cheeks sit under the eyes */}
      <ellipse className="nib-cheek" cx="31.5" cy="65.5" rx="6.2" ry="3.4" fill="#ff6a2a" />
      <ellipse className="nib-cheek" cx="88.5" cy="65.5" rx="6.2" ry="3.4" fill="#ff6a2a" />

      {/* open eyes with gaze-tracking pupils */}
      <g className="nib-eyes-open">
        <circle cx="44.5" cy="51" r="10.4" fill="#141619" />
        <circle cx="75.5" cy="51" r="10.4" fill="#141619" />
        <g className="nib-gaze">
          <circle cx="44.5" cy="51" r="4.5" fill="#ff6a2a" />
          <circle cx="75.5" cy="51" r="4.5" fill="#ff6a2a" />
          <circle cx="43.1" cy="49.4" r="1.4" fill="#fff1e8" />
          <circle cx="74.1" cy="49.4" r="1.4" fill="#fff1e8" />
        </g>
      </g>

      {/* happy arc eyes */}
      <g className="nib-eyes-happy">
        <path d="M 33.5 53 Q 44.5 42 55.5 53" fill="none" stroke="#141619" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M 64.5 53 Q 75.5 42 86.5 53" fill="none" stroke="#141619" strokeWidth="4.2" strokeLinecap="round" />
      </g>

      {/* tear */}
      <path
        className="nib-tear"
        d="M 82 57 C 86.2 63 86 68.5 82 70.5 C 78 68.5 77.8 63 82 57 Z"
        fill="#c3ccd2"
        stroke="#141619"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* brows */}
      <path className="nib-brow nib-brow-l" d="M 33 36 Q 44 33 55 35" fill="none" stroke="#141619" strokeWidth="3.2" strokeLinecap="round" />
      <path className="nib-brow nib-brow-r" d="M 65 35 Q 76 33 87 36" fill="none" stroke="#141619" strokeWidth="3.2" strokeLinecap="round" />

      {/* mouths */}
      <path className="nib-mouth nib-m-idle" d="M 53 63.5 Q 60 68.5 67 63.5" fill="none" stroke="#141619" strokeWidth="3.2" strokeLinecap="round" />
      <path className="nib-mouth nib-m-happy" d="M 49 62 Q 60 74.5 71 62" fill="none" stroke="#141619" strokeWidth="3.4" strokeLinecap="round" />
      <g className="nib-mouth nib-m-excited">
        <path d="M 46.5 61 Q 60 80 73.5 61 Z" fill="#141619" stroke="#141619" strokeWidth="2.4" strokeLinejoin="round" />
        <ellipse cx="60" cy="69.4" rx="4.4" ry="2.1" fill="#ff925f" />
      </g>
      <circle className="nib-mouth nib-m-curious" cx="60" cy="66" r="3.3" fill="#141619" />
      <path className="nib-mouth nib-m-sad" d="M 51.5 69.5 Q 60 62.5 68.5 69.5" fill="none" stroke="#141619" strokeWidth="3.2" strokeLinecap="round" />
      <path className="nib-mouth nib-m-thinking" d="M 54.5 65 Q 60 66.5 65.5 65" fill="none" stroke="#141619" strokeWidth="3.2" strokeLinecap="round" />

      {/* terminal belly badge */}
      <rect x="42" y="85" width="36" height="15" rx="4.6" fill="#141619" />
      <text
        x="60"
        y="95.8"
        textAnchor="middle"
        fontSize="9.4"
        fontFamily="'JetBrains Mono', ui-monospace, monospace"
        fontWeight="700"
        fill="#ff925f"
      >
        &gt;_
      </text>
    </svg>
  );
}

/** Static Nib badge for headers and menus. */
export function NibAvatar() {
  return (
    <span className="nib-avatar" data-mood="idle" aria-hidden="true">
      <NibArt />
    </span>
  );
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

function readHiddenRoute(location: string): boolean {
  return location === "/login" || location === "/register";
}

function modalIsOpen(): boolean {
  return Boolean(document.querySelector(".fixed.inset-0.z-50"));
}

/**
 * Nib — the animated mascot that lives on every page (except login/register).
 * Watches the pointer with its pupils, reacts to app events on the nib:signal bus, tells random
 * facts in a speech bubble, and can chase the cursor on desktop. Everything interactive is tiny
 * and corner-docked; the bubble is pointer-events:none so it never blocks the page.
 */
export function Nib() {
  const [location, navigate] = useLocation();
  const { user } = useAuth();
  const { activeTour } = useTour();
  const hiddenRoute = readHiddenRoute(location);

  const [mood, setMood] = useState<NibMood>("idle");
  const [bubble, setBubble] = useState<{ text: string; kind: string } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [following, setFollowing] = useState(false);
  const [canFollow, setCanFollow] = useState(false);
  const [factsOn, setFactsOn] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("nib.facts") !== "off";
    } catch {
      return true;
    }
  });
  const [typing, setTyping] = useState(false);

  /* refs */
  const actorRef = useRef<HTMLButtonElement>(null);
  const tiltRef = useRef<HTMLSpanElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const posRef = useRef({ x: 0, y: 0, init: false });
  const pointerRef = useRef({ x: 0, y: 0, has: false });
  const gazeRef = useRef({ x: 0, y: 0 });
  const tiltValueRef = useRef(0);

  const followRef = useRef(false);
  const canFollowRef = useRef(false);
  const typingRef = useRef(false);
  const moodRef = useRef<NibMood>("idle");
  const activeTourRef = useRef(false);
  const hiddenRef = useRef(false);
  const bubbleOpenRef = useRef(false);
  const menuOpenRef = useRef(false);
  const factsRef = useRef(true);
  const followRestoredRef = useRef(false);

  const moodTimer = useRef<number | null>(null);
  const bubbleTimer = useRef<number | null>(null);
  const welcomeTimer = useRef<number | null>(null);
  const lastFactRef = useRef<string | null>(null);

  followRef.current = following;
  canFollowRef.current = canFollow;
  typingRef.current = typing;
  moodRef.current = mood;
  activeTourRef.current = Boolean(activeTour);
  hiddenRef.current = hiddenRoute;
  bubbleOpenRef.current = Boolean(bubble);
  menuOpenRef.current = menuOpen;
  factsRef.current = factsOn;

  /* ------------------------------ bubble + mood helpers ------------------------------ */

  const applyMood = useCallback((next: NibMood, holdMs?: number) => {
    if (moodTimer.current) {
      window.clearTimeout(moodTimer.current);
      moodTimer.current = null;
    }
    setMood(next);
    if (holdMs && holdMs > 0 && next !== "idle") {
      moodTimer.current = window.setTimeout(() => {
        moodTimer.current = null;
        setMood("idle");
      }, holdMs);
    }
  }, []);

  const hideBubble = useCallback(() => {
    if (bubbleTimer.current) {
      window.clearTimeout(bubbleTimer.current);
      bubbleTimer.current = null;
    }
    setBubble(null);
  }, []);

  const showBubble = useCallback((text: string, kind: string, holdMs = 7600) => {
    if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current);
    const ms = Math.max(4200, Math.min(holdMs, 11000));
    bubbleOpenRef.current = true;
    setBubble({ text, kind });
    bubbleTimer.current = window.setTimeout(() => {
      bubbleTimer.current = null;
      bubbleOpenRef.current = false;
      setBubble(null);
    }, ms);
  }, []);

  const nextFact = useCallback((): NibFact => {
    const fact = pickFact(lastFactRef.current);
    lastFactRef.current = fact.id;
    return fact;
  }, []);

  useEffect(
    () => () => {
      if (moodTimer.current) window.clearTimeout(moodTimer.current);
      if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current);
      if (welcomeTimer.current) window.clearTimeout(welcomeTimer.current);
    },
    []
  );

  /* ------------------------------ capabilities + persisted prefs ------------------------------ */

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanFollow(mq.matches && !reducedMotion());
    update();
    if (typeof mq.addEventListener === "function") mq.addEventListener("change", update);
    return () => {
      if (typeof mq.removeEventListener === "function") mq.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (!canFollow || followRestoredRef.current) return;
    followRestoredRef.current = true;
    try {
      if (window.localStorage.getItem("nib.follow") === "on") setFollowing(true);
    } catch {
      /* storage blocked */
    }
  }, [canFollow]);

  const setFollow = useCallback(
    (next: boolean) => {
      const allowed = next && canFollowRef.current;
      setFollowing(allowed);
      try {
        window.localStorage.setItem("nib.follow", allowed ? "on" : "off");
      } catch {
        /* storage blocked */
      }
      if (allowed) {
        setMenuOpen(false);
        hideBubble();
        applyMood("excited", 1800);
      }
    },
    [applyMood, hideBubble]
  );

  const toggleFacts = useCallback((next: boolean) => {
    setFactsOn(next);
    try {
      window.localStorage.setItem("nib.facts", next ? "on" : "off");
    } catch {
      /* storage blocked */
    }
  }, []);

  /* ------------------------------ reactions from the app ------------------------------ */

  useEffect(() => {
    const onSignal = (event: Event) => {
      const detail = (event as CustomEvent<NibSignalDetail>).detail;
      if (!detail || !detail.mood) return;
      if (activeTourRef.current) return;
      applyMood(detail.mood, detail.holdMs ?? (detail.mood === "idle" ? undefined : 2800));
      // Signals come from button clicks, submits and API completions. If focus is no longer in a
      // field (or a line is attached), the user is done typing — drop the transient flag so the
      // bubble is never suppressed and the actor is not left dimmed by a missed focusout.
      const lineAllowed = Boolean(detail.line) && !hiddenRef.current;
      if (typingRef.current && (lineAllowed || !isTypingTarget(document.activeElement))) {
        typingRef.current = false;
        setTyping(false);
      }
      if (lineAllowed && detail.line) {
        const hold = detail.holdMs && detail.holdMs > 0 ? Math.max(7600, detail.holdMs) : 7600;
        showBubble(detail.line, MOOD_KIND[detail.mood] || "Nib says", hold);
      }
    };
    window.addEventListener(NIB_SIGNAL_EVENT, onSignal);
    return () => window.removeEventListener(NIB_SIGNAL_EVENT, onSignal);
  }, [applyMood, showBubble]);

  /* ------------------------------ tour / hidden routes ------------------------------ */

  useEffect(() => {
    if (!activeTour) return;
    setMenuOpen(false);
    hideBubble();
  }, [activeTour, hideBubble]);

  useEffect(() => {
    if (!hiddenRoute) return;
    if (welcomeTimer.current) {
      window.clearTimeout(welcomeTimer.current);
      welcomeTimer.current = null;
    }
    setMenuOpen(false);
    setTyping(false);
    hideBubble();
  }, [hiddenRoute, hideBubble]);

  /* ------------------------------ typing detection ------------------------------ */

  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      if (!isTypingTarget(event.target)) return;
      typingRef.current = true;
      setTyping(true);
      setMenuOpen(false);
      hideBubble();
    };
    const onFocusOut = (event: FocusEvent) => {
      // relatedTarget is the element about to receive focus — if it is not another field, typing is over.
      if (isTypingTarget(event.relatedTarget)) return;
      typingRef.current = false;
      setTyping(false);
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, [hideBubble]);

  /* ------------------------------ route greetings ------------------------------ */

  // A focused field that disappears on navigation never fires focusout — drop any stale typing state.
  useEffect(() => {
    if (isTypingTarget(document.activeElement)) return;
    if (typingRef.current) typingRef.current = false;
    setTyping(false);
  }, [location]);

  useEffect(() => {
    if (hiddenRoute || activeTour) return;
    const clearTyping = () => {
      if (typingRef.current) typingRef.current = false;
      setTyping(false);
    };
    try {
      if (location === "/app/assistant" && !window.sessionStorage.getItem("nib.met")) {
        window.sessionStorage.setItem("nib.met", "1");
        clearTyping();
        applyMood("wave", 3400);
        showBubble("You found my desk! Ask me anything — I'm all ears.", "Hello", 8000);
        return;
      }
      const pending = window.sessionStorage.getItem("nib.welcome");
      if (pending && location === "/app") {
        clearTyping();
        applyMood("wave", 3600);
        showBubble(`Welcome aboard, ${pending}! I'm Nib — let's build your first bot.`, "Hello", 8000);
        // A fresh sign-up can bounce /app -> /login -> /app while auth settles. Keep the pending
        // welcome until /app has stayed visible long enough, so the greeting survives the bounce.
        if (welcomeTimer.current) window.clearTimeout(welcomeTimer.current);
        welcomeTimer.current = window.setTimeout(() => {
          welcomeTimer.current = null;
          try {
            window.sessionStorage.removeItem("nib.welcome");
          } catch {
            /* storage blocked */
          }
        }, 1800);
      }
    } catch {
      /* storage blocked */
    }
  }, [location, hiddenRoute, activeTour, applyMood, showBubble]);

  /* ------------------------------ random facts scheduler ------------------------------ */

  useEffect(() => {
    if (hiddenRoute || !factsOn) return;
    let cancelled = false;
    let timer = 0;

    const blocked = () => {
      if (activeTourRef.current || hiddenRef.current || typingRef.current) return true;
      if (bubbleOpenRef.current || menuOpenRef.current) return true;
      if (followRef.current && canFollowRef.current) return true;
      if (document.visibilityState !== "visible") return true;
      try {
        if (modalIsOpen()) return true;
      } catch {
        /* ignore */
      }
      return false;
    };

    const tick = () => {
      if (cancelled) return;
      if (blocked()) {
        timer = window.setTimeout(tick, 4500);
        return;
      }
      const fact = nextFact();
      applyMood("curious", 4200);
      showBubble(fact.text, fact.kind, 8200);
      timer = window.setTimeout(tick, 24000 + Math.random() * 12000);
    };

    timer = window.setTimeout(tick, 5200 + Math.random() * 1400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [hiddenRoute, factsOn, activeTour, applyMood, showBubble, nextFact]);

  /* ------------------------------ pointer tracking ------------------------------ */

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      pointerRef.current.x = event.clientX;
      pointerRef.current.y = event.clientY;
      pointerRef.current.has = true;
    };
    const onTouch = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      pointerRef.current.x = touch.clientX;
      pointerRef.current.y = touch.clientY;
      pointerRef.current.has = true;
    };
    const onLeave = () => {
      pointerRef.current.has = false;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  /* ------------------------------ keyboard: Esc ------------------------------ */

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (followRef.current && canFollowRef.current) {
        event.preventDefault();
        setFollow(false);
        return;
      }
      if (menuOpenRef.current) {
        setMenuOpen(false);
        return;
      }
      if (bubbleOpenRef.current) {
        hideBubble();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hideBubble, setFollow]);

  /* ------------------------------ outside click closes menu ------------------------------ */

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (menuRef.current?.contains(target) || moreRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [menuOpen]);

  /* ------------------------------ menu placement ------------------------------ */

  useLayoutEffect(() => {
    if (!menuOpen) return;
    const el = menuRef.current;
    if (!el) return;
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const narrow = vw < 640;
    const margin = narrow ? 10 : 20;
    const mw = el.offsetWidth || 264;
    const mh = el.offsetHeight || 200;
    const aw = narrow ? 64 : 86;
    const ah = narrow ? 74 : 98;
    const left = Math.max(12, Math.min(vw - margin - mw, vw - mw - 12));
    const top = Math.max(12, vh - margin - ah - mh - 12);
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }, [menuOpen, location]);

  /* ------------------------------ the animation loop ------------------------------ */

  useEffect(() => {
    let frame = 0;
    let prevX: number | null = null;

    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      const actor = actorRef.current;
      if (!actor) return;

      const vw = window.innerWidth || document.documentElement.clientWidth;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const aw = actor.offsetWidth || 86;
      const ah = actor.offsetHeight || 98;
      const narrow = vw < 640;
      const margin = narrow ? 10 : 20;
      const dockX = vw - aw - margin;
      const dockY = vh - ah - margin;

      const pos = posRef.current;
      if (!pos.init) {
        pos.x = dockX;
        pos.y = dockY;
        pos.init = true;
      }

      const suppressed = activeTourRef.current || hiddenRef.current;
      const chasing = followRef.current && canFollowRef.current && !typingRef.current && !suppressed;

      let tx = dockX;
      let ty = dockY;
      if (chasing && pointerRef.current.has) {
        tx = pointerRef.current.x - aw / 2;
        ty = pointerRef.current.y + (narrow ? 18 : 26);
      }
      tx = Math.max(6, Math.min(vw - aw - 6, tx));
      ty = Math.max(6, Math.min(vh - ah - 6, ty));

      const ease = chasing ? 0.16 : 0.2;
      pos.x += (tx - pos.x) * ease;
      pos.y += (ty - pos.y) * ease;
      if (Math.abs(tx - pos.x) < 0.15) pos.x = tx;
      if (Math.abs(ty - pos.y) < 0.15) pos.y = ty;

      actor.style.transform = `translate3d(${pos.x.toFixed(2)}px, ${pos.y.toFixed(2)}px, 0)`;

      if (tiltRef.current) {
        const dx = prevX === null ? 0 : pos.x - prevX;
        prevX = pos.x;
        const targetTilt = chasing ? Math.max(-11, Math.min(11, dx * 1.4)) : 0;
        tiltValueRef.current += (targetTilt - tiltValueRef.current) * 0.18;
        tiltRef.current.style.transform = `rotate(${tiltValueRef.current.toFixed(2)}deg)`;
      }

      if (moreRef.current) {
        // Pin the 30px controls button inside the actor's top-right corner, always >= 11px from the right edge.
        moreRef.current.style.transform = `translate3d(${(pos.x + aw - 31).toFixed(2)}px, ${(pos.y - 6).toFixed(2)}px, 0)`;
      }

      /* gaze */
      const currentMood = moodRef.current;
      let gx = 0;
      let gy = 0;
      if (currentMood === "thinking") {
        gx = 2.6;
        gy = -3.2;
      } else if (currentMood === "sad") {
        gx = 0;
        gy = 3;
      } else if (pointerRef.current.has && !suppressed) {
        const cx = pos.x + aw * 0.5;
        const cy = pos.y + ah * 0.38;
        const dxp = pointerRef.current.x - cx;
        const dyp = pointerRef.current.y - cy;
        const dist = Math.hypot(dxp, dyp) || 1;
        const reach = Math.min(1, dist / 90);
        gx = (dxp / dist) * 4 * reach;
        gy = (dyp / dist) * 3.6 * reach;
      } else {
        gx = Math.sin(time * 0.0011) * 1.3;
        gy = Math.cos(time * 0.0008) * 0.8;
      }
      const gaze = gazeRef.current;
      gaze.x += (gx - gaze.x) * 0.2;
      gaze.y += (gy - gaze.y) * 0.2;
      actor.style.setProperty("--nib-gx", gaze.x.toFixed(2));
      actor.style.setProperty("--nib-gy", gaze.y.toFixed(2));

      /* bubble + tail tracking */
      const bubbleEl = bubbleRef.current;
      if (bubbleEl) {
        const bw = bubbleEl.offsetWidth;
        const bh = bubbleEl.offsetHeight;
        const gap = 12;
        const left = Math.max(12, Math.min(vw - bw - 12, pos.x + aw / 2 - bw / 2));
        let top = pos.y - bh - gap;
        let placement = "top";
        if (top < 12) {
          const below = pos.y + ah + gap;
          if (below + bh <= vh - 12) {
            top = below;
            placement = "bottom";
          } else {
            top = Math.max(12, Math.min(vh - bh - 12, top));
          }
        }
        bubbleEl.style.left = `${Math.round(left)}px`;
        bubbleEl.style.top = `${Math.round(top)}px`;
        const tail = Math.max(18, Math.min(bw - 18, pos.x + aw / 2 - left));
        bubbleEl.style.setProperty("--nib-tail-x", `${Math.round(tail)}px`);
        if (bubbleEl.dataset.placement !== placement) bubbleEl.dataset.placement = placement;
      }
    };

    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  if (hiddenRoute) return null;

  const followingNow = following && canFollow;
  const showBubbleNow = Boolean(bubble) && !typing && !activeTour;
  const showMenu = menuOpen && !typing && !activeTour && !followingNow;
  const showFollowChip = followingNow && !typing && !activeTour;

  const onActorClick = () => {
    if (menuOpen) setMenuOpen(false);
    const fact = nextFact();
    applyMood("happy", 2600);
    showBubble(fact.text, fact.kind, 8200);
  };

  const toggleMenu = () => {
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    hideBubble();
    setMenuOpen(true);
  };

  const askNib = () => {
    setMenuOpen(false);
    navigate(user ? "/app/assistant" : "/register");
  };

  return (
    <div
      className="nib-root"
      data-tour-active={activeTour ? "true" : "false"}
      data-typing={typing ? "true" : "false"}
      data-following={followingNow ? "true" : "false"}
    >
      <button
        ref={actorRef}
        type="button"
        className="nib-actor"
        data-nib="actor"
        data-mood={mood}
        aria-label="Nib, your mascot. Click for a random fact."
        onClick={onActorClick}
      >
        <span ref={tiltRef} className="nib-tilt">
          <NibArt />
        </span>
      </button>

      <button
        ref={moreRef}
        type="button"
        className="nib-more"
        data-nib="more"
        aria-label="Nib controls"
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        onClick={toggleMenu}
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>

      {showBubbleNow && bubble && (
        <div ref={bubbleRef} className="nib-bubble" data-nib="bubble" data-placement="top" role="status" aria-live="polite">
          <div className="nib-bubble-head">
            <span className="nib-bubble-name">Nib</span>
            <span className="nib-bubble-kind">· {bubble.kind}</span>
            <button type="button" className="nib-bubble-close" aria-label="Close Nib's message" onClick={hideBubble}>
              <X size={13} aria-hidden="true" />
            </button>
          </div>
          <p className="nib-bubble-text">{bubble.text}</p>
        </div>
      )}

      {showMenu && (
        <div ref={menuRef} className="nib-menu" data-nib="menu" role="dialog" aria-label="Nib controls">
          <div className="nib-menu-head">
            <NibAvatar />
            <div className="min-w-0">
              <p className="nib-menu-title">Nib</p>
              <p className="nib-menu-sub">Site mascot · quietly watching over your bots</p>
            </div>
          </div>
          <button type="button" className="nib-menu-item" onClick={askNib}>
            <MessageSquareText size={14} aria-hidden="true" /> Ask Nib anything
          </button>
          <div className="nib-menu-row">
            <div className="min-w-0">
              <p className="nib-menu-label">Follow my cursor</p>
              <p className="nib-menu-hint">{canFollow ? "Nib chases your pointer. Esc stops it." : "Desktop mouse only"}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={followingNow}
              aria-label="Follow my cursor"
              disabled={!canFollow}
              onClick={() => setFollow(!followingNow)}
              className={`nib-switch ${followingNow ? "is-on" : ""}`}
            >
              <span />
            </button>
          </div>
          <div className="nib-menu-row">
            <div className="min-w-0">
              <p className="nib-menu-label">Random facts</p>
              <p className="nib-menu-hint">Nib pipes up every so often.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={factsOn}
              aria-label="Random facts"
              onClick={() => toggleFacts(!factsOn)}
              className={`nib-switch ${factsOn ? "is-on" : ""}`}
            >
              <span />
            </button>
          </div>
        </div>
      )}

      {showFollowChip && (
        <div className="nib-follow-chip" data-nib="follow-chip" role="status">
          <span className="nib-follow-dot" aria-hidden="true" />
          <span>Nib is following your cursor</span>
          <button type="button" className="nib-stop" onClick={() => setFollow(false)}>
            Stop
          </button>
        </div>
      )}
    </div>
  );
}
