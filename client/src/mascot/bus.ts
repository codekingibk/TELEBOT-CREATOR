export type NibMood = "idle" | "curious" | "happy" | "excited" | "sad" | "thinking" | "wave";

export interface NibSignalDetail {
  mood: NibMood;
  /** Optional line for Nib's speech bubble. Keep it short and never reuse UI-critical wording. */
  line?: string;
  /** How long the mood holds before settling back to idle. Bubble stays at least 7.5s when a line is given. */
  holdMs?: number;
}

export const NIB_SIGNAL_EVENT = "nib:signal";

/** Fire a mood (and optional speech-bubble line) at the mascot from anywhere in the app. */
export function nibReact(mood: NibMood, line?: string, holdMs?: number): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<NibSignalDetail>(NIB_SIGNAL_EVENT, { detail: { mood, line, holdMs } })
  );
}
