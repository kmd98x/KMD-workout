/**
 * Exercises you hold for a time (wall sit, plank, dead hang …) start "op
 * tijd": their sets have seconds instead of repetitions. The person can
 * switch any exercise either way in the set block.
 */
import { catalogEntry } from "./catalog";
import { kindOf } from "./prescription";

const HOLD_NAME = /\b(hold|hang|plank|wall ?sit|isometric|carry)\b/i;
/** Hold-like names that are still counted in repetitions. */
const COUNTED = /\b(taps?|lifts?|thrusts?|crush|jacks?|ups?|reach(es)?|walkouts?)\b/i;

export function timedByDefault(name: string): boolean {
  const c = catalogEntry(name);
  const hold = c ? kindOf(c) === "hold" : HOLD_NAME.test(name);
  return hold && !COUNTED.test(name);
}

/** A fresh, empty set for an exercise (cardio: minutes; timed: seconds). */
export function blankSet(cardio: boolean, timed: boolean, log: boolean) {
  const base = cardio ? { min: "" } : timed ? { weight: "", sec: "" } : { weight: "", reps: "" };
  return log ? { ...base, done: false } : base;
}
