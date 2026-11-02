/**
 * The power slider, modelled on the real four-position switch. Kept out of
 * Controls.tsx so that file only exports its component — mixing component
 * and non-component exports in one module breaks React Fast Refresh.
 */
export type Power = "off" | "fan" | "lo" | "hi";

export const POWERS: Power[] = ["off", "fan", "lo", "hi"];

/** Both lamp positions light the gate; LO just runs it softer. */
export const isLit = (p: Power) => p === "lo" || p === "hi";

export const POWER_LABEL: Record<Power, string> = {
  off: "Off",
  fan: "Fan only",
  lo: "Lamp, low",
  hi: "Lamp, high",
};

/**
 * The timer slide: OFF, then F (fast) through S (slow). Seconds each slide
 * stays up before the machine advances on its own.
 */
export const TIMERS = [0, 4, 6, 8, 10, 13];

export const TIMER_LABEL = [
  "Timer off",
  "Timer, fast (4 seconds)",
  "Timer, 6 seconds",
  "Timer, 8 seconds",
  "Timer, 10 seconds",
  "Timer, slow (13 seconds)",
];
