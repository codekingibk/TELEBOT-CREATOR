import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "./AuthContext";
import { TOURS, type TourId, type TourPlacement, type TourStep } from "../tour/steps";
import { reducedMotion } from "../lib/gsap";

type TourStatus = "done" | "skipped";

interface TourSession {
  id: TourId;
  steps: TourStep[];
  index: number;
}

interface TourContextValue {
  activeTour: TourId | null;
  stepIndex: number;
  totalSteps: number;
  currentStep: TourStep | null;
  isDone: (id: TourId) => boolean;
  startTour: (id: TourId) => void;
  next: () => void;
  back: () => void;
  close: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

export function useTour(): TourContextValue {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error("useTour must be used inside TourProvider");
  return ctx;
}

function readStatus(key: string): TourStatus | null {
  try {
    const value = window.localStorage.getItem(key);
    return value === "done" || value === "skipped" ? value : null;
  } catch {
    return null;
  }
}

function writeStatus(key: string, status: TourStatus): void {
  try {
    window.localStorage.setItem(key, status);
  } catch {
    /* storage can be blocked in private windows — the tour still works for this session */
  }
}

function visibleTarget(selectors: string[], routeReady: boolean): HTMLElement | null {
  if (!routeReady || selectors.length === 0) return null;
  for (const selector of selectors) {
    let nodes: HTMLElement[];
    try {
      nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
    } catch {
      continue;
    }
    for (const node of nodes) {
      const rect = node.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      // Reveal blocks start hidden (opacity 0 / autoAlpha) until scrolled into view — the ring can still anchor to them.
      // display:none subtrees already produce a zero rect, so the rect check above is the visibility gate.
      return node;
    }
  }
  return null;
}

export function TourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [location, navigate] = useLocation();
  const [session, setSession] = useState<TourSession | null>(null);
  const [version, setVersion] = useState(0);

  const returnFocusRef = useRef<HTMLElement | null>(null);
  const wasActiveRef = useRef(false);
  const sessionRef = useRef<TourSession | null>(null);
  const locationRef = useRef(location);
  const isAdminRef = useRef(Boolean(user?.isAdmin));
  const ringRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  sessionRef.current = session;
  locationRef.current = location;
  isAdminRef.current = Boolean(user?.isAdmin);

  const sessionId = session?.id ?? null;
  const stepIndex = session?.index ?? 0;
  const step = session ? session.steps[session.index] ?? null : null;

  const finish = useCallback((status: TourStatus) => {
    const current = sessionRef.current;
    if (current) {
      writeStatus(TOURS[current.id].storageKey, status);
      setVersion((value) => value + 1);
    }
    setSession(null);
  }, []);

  const startTour = useCallback((id: TourId) => {
    const steps = TOURS[id].steps.filter((item) => !item.adminOnly || isAdminRef.current);
    if (steps.length === 0) return;
    const active = document.activeElement;
    returnFocusRef.current = active instanceof HTMLElement ? active : null;
    setSession({ id, steps, index: 0 });
  }, []);

  const next = useCallback(() => {
    const current = sessionRef.current;
    if (!current) return;
    if (current.index >= current.steps.length - 1) {
      finish("done");
      return;
    }
    setSession({ ...current, index: current.index + 1 });
  }, [finish]);

  const back = useCallback(() => {
    const current = sessionRef.current;
    if (!current || current.index <= 0) return;
    setSession({ ...current, index: current.index - 1 });
  }, []);

  const close = useCallback(() => finish("skipped"), [finish]);

  // Restore focus to whatever opened the tour once it closes.
  useEffect(() => {
    if (session) {
      wasActiveRef.current = true;
      return;
    }
    if (!wasActiveRef.current) return;
    wasActiveRef.current = false;
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    if (target && document.contains(target)) {
      const frame = requestAnimationFrame(() => target.focus({ preventScroll: true }));
      return () => cancelAnimationFrame(frame);
    }
  }, [session]);

  // Route steps: open the page the step lives on before looking for its target.
  useEffect(() => {
    if (!step?.route) return;
    if (locationRef.current !== step.route) navigate(step.route);
  }, [step, location, navigate]);

  // Anchor + spotlight loop. Runs on rAF so the ring tracks smooth scrolling and layout shifts.
  useEffect(() => {
    if (!sessionId || !step) return;
    let frame = 0;
    let cancelled = false;
    let scrolled = false;
    const selectors = step.target ? (Array.isArray(step.target) ? step.target : [step.target]) : [];
    const pad = step.pad ?? 10;
    const smooth = !reducedMotion();
    const gap = 14;
    const margin = 12;

    const tick = () => {
      if (cancelled) return;
      const ring = ringRef.current;
      const pop = popRef.current;
      if (!ring || !pop) {
        frame = requestAnimationFrame(tick);
        return;
      }

      const vw = window.innerWidth || document.documentElement.clientWidth;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const isNarrow = vw < 640;
      const routeReady = !step.route || locationRef.current === step.route;
      const targetEl = visibleTarget(selectors, routeReady);
      const popW = pop.offsetWidth;
      const popH = pop.offsetHeight;

      if (targetEl) {
        if (!scrolled) {
          scrolled = true;
          try {
            targetEl.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "center", inline: "nearest" });
          } catch {
            /* very old engines: the ring still shows wherever the element is */
          }
        }

        const rect = targetEl.getBoundingClientRect();
        const left = Math.max(4, Math.min(vw - 4, rect.left - pad));
        const right = Math.max(left + 4, Math.min(vw - 4, rect.right + pad));
        const top = Math.max(4, Math.min(vh - 4, rect.top - pad));
        const bottom = Math.max(top + 4, Math.min(vh - 4, rect.bottom + pad));

        ring.style.opacity = "1";
        ring.style.left = `${left}px`;
        ring.style.top = `${top}px`;
        ring.style.width = `${right - left}px`;
        ring.style.height = `${bottom - top}px`;

        let popLeft: number;
        let popTop: number;

        if (isNarrow) {
          const width = Math.min(vw - 16, 420);
          popLeft = Math.round((vw - width) / 2);
          popTop = Math.max(margin, vh - popH - 10);
          pop.style.width = `${width}px`;
        } else {
          const anchor = { left, top, right, bottom, width: right - left, height: bottom - top };
          const fits: Record<TourPlacement, boolean> = {
            bottom: anchor.bottom + gap + popH <= vh - margin,
            top: anchor.top - gap - popH >= margin,
            right: anchor.right + gap + popW <= vw - margin,
            left: anchor.left - gap - popW >= margin,
          };
          const opposite: Record<TourPlacement, TourPlacement> = {
            top: "bottom",
            bottom: "top",
            left: "right",
            right: "left",
          };
          const preferred = step.placement ?? "bottom";
          const candidates: TourPlacement[] = [preferred, opposite[preferred], "bottom", "top", "right", "left"];
          const chosen = candidates.find((placement) => fits[placement]) ?? preferred;

          if (chosen === "top") {
            popLeft = anchor.left + anchor.width / 2 - popW / 2;
            popTop = anchor.top - gap - popH;
          } else if (chosen === "bottom") {
            popLeft = anchor.left + anchor.width / 2 - popW / 2;
            popTop = anchor.bottom + gap;
          } else if (chosen === "left") {
            popLeft = anchor.left - gap - popW;
            popTop = anchor.top + anchor.height / 2 - popH / 2;
          } else {
            popLeft = anchor.right + gap;
            popTop = anchor.top + anchor.height / 2 - popH / 2;
          }
          popLeft = Math.max(margin, Math.min(popLeft, vw - popW - margin));
          popTop = Math.max(margin, Math.min(popTop, vh - popH - margin));
          pop.style.width = "360px";
        }

        pop.style.left = `${Math.round(popLeft)}px`;
        pop.style.top = `${Math.round(popTop)}px`;
      } else {
        ring.style.opacity = "0";
        const width = isNarrow ? Math.min(vw - 16, 420) : 360;
        pop.style.width = `${width}px`;
        pop.style.left = `${Math.round((vw - width) / 2)}px`;
        const centeredTop = isNarrow ? vh - popH - 10 : (vh - popH) / 2;
        pop.style.top = `${Math.round(Math.max(margin, centeredTop))}px`;
      }

      pop.style.opacity = "1";
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [sessionId, stepIndex, step]);

  // Move keyboard focus into the card at the start of every step.
  useEffect(() => {
    if (!session) return;
    const frame = requestAnimationFrame(() => popRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [sessionId, stepIndex, session]);

  // Keyboard: arrows move, Esc closes, Tab stays inside the card.
  useEffect(() => {
    if (!session) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;

      if (event.key === "Escape") {
        event.preventDefault();
        finish("skipped");
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        back();
        return;
      }
      if (event.key !== "Tab") return;

      const pop = popRef.current;
      if (!pop) return;
      const focusables = Array.from(
        pop.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')
      );
      if (focusables.length === 0) {
        event.preventDefault();
        pop.focus({ preventScroll: true });
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !pop.contains(active)) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        }
      } else if (active === last || !pop.contains(active)) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [session, next, back, finish]);

  const isDone = useCallback(
    (id: TourId) => {
      void version;
      return readStatus(TOURS[id].storageKey) !== null;
    },
    [version]
  );

  const value = useMemo<TourContextValue>(
    () => ({
      activeTour: sessionId,
      stepIndex,
      totalSteps: session?.steps.length ?? 0,
      currentStep: step,
      isDone,
      startTour,
      next,
      back,
      close,
    }),
    [sessionId, stepIndex, session, step, isDone, startTour, next, back, close]
  );

  const overlay =
    session && step && typeof document !== "undefined"
      ? createPortal(
          <>
            <div ref={ringRef} className="tour-ring z-[120]" aria-hidden="true" />
            <div
              ref={popRef}
              role="dialog"
              aria-modal="false"
              aria-label={`${step.title}. Tour step ${session.index + 1} of ${session.steps.length}`}
              tabIndex={-1}
              className="tour-pop fixed z-[121] max-h-[calc(100vh-16px)] overflow-y-auto rounded-2xl border border-white/[0.12] bg-ink-900 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-pop outline-none"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-signal-300">
                  {session.index + 1} of {session.steps.length}
                </span>
                <button
                  type="button"
                  onClick={() => finish("skipped")}
                  className="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-100"
                >
                  Skip
                </button>
              </div>
              <h2 className="mt-2 font-display text-lg font-semibold leading-snug tracking-[-0.015em] text-white">
                {step.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{step.body}</p>
              <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-signal-400 transition-[width] duration-300"
                  style={{ width: `${((session.index + 1) / session.steps.length) * 100}%` }}
                />
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={back}
                  disabled={session.index === 0}
                >
                  <ArrowLeft size={14} /> Back
                </button>
                <button type="button" className="btn-primary btn-sm" onClick={next}>
                  {session.index >= session.steps.length - 1 ? (
                    <>
                      Done <Check size={14} />
                    </>
                  ) : (
                    <>
                      Next <ArrowRight size={14} />
                    </>
                  )}
                </button>
              </div>
              <p className="mt-3 hidden text-[11px] text-slate-500 sm:block">
                Arrow keys move between steps · Esc closes
              </p>
            </div>
          </>,
          document.body
        )
      : null;

  return (
    <TourContext.Provider value={value}>
      {children}
      {overlay}
    </TourContext.Provider>
  );
}
