import type { DraftExercise, DraftSet } from "@/shared/ui/SetBlock";

/**
 * Warm-up time versus training time (Martina: "wanneer ik de laatste warm
 * up aanvink, is dat de tijd dat ik met mn warm up bezig was … daarna
 * normale training"). Each set gets the moment it was ticked (`doneAt`,
 * only while a workout is running); from those this works out when the
 * warm-up ended.
 *
 * The warm-up is the opening block: every warm-up set (in the order of the
 * list) that comes before the first working set. A warm-up set later on,
 * e.g. a light bench set after the squats, is part of the training.
 */

function hasValue(s: DraftSet): boolean {
  return Boolean(s.reps || s.weight || s.sec || s.min);
}

/** The warm-up sets of the opening block; empty rows she'd never tick
 * don't count, unless they are ticked anyway. */
function openingWarmups(exercises: DraftExercise[]): DraftSet[] {
  const block: DraftSet[] = [];
  for (const ex of exercises) {
    for (const s of ex.sets) {
      if (!s.warmup) {
        if (hasValue(s) || s.done) return block;
        continue;
      }
      if (hasValue(s) || s.done) block.push(s);
    }
  }
  return block;
}

/** Whether a working set is ticked, and when the first one was (undefined
 * for a workout restored from before tick times were noted). */
function workingTicks(exercises: DraftExercise[]): { started: boolean; first?: number } {
  let started = false;
  let first: number | undefined;
  for (const ex of exercises)
    for (const s of ex.sets) {
      if (s.warmup || !s.done) continue;
      started = true;
      if (s.doneAt !== undefined && (first === undefined || s.doneAt < first)) first = s.doneAt;
    }
  return { started, first };
}

export type WorkoutPhase =
  /** No warm-up in this workout (or none ticked before the training began). */
  | { kind: "total" }
  /** Still warming up. */
  | { kind: "warmup" }
  /** Warm-up done at `warmupEnd`; now training. */
  | { kind: "training"; warmupEnd: number };

export function workoutPhase(exercises: DraftExercise[]): WorkoutPhase {
  const block = openingWarmups(exercises);
  if (block.length === 0) return { kind: "total" };
  const ticks = block.flatMap((s) => (s.done && s.doneAt !== undefined ? [s.doneAt] : []));
  const work = workingTicks(exercises);
  if (work.started) {
    // Training has begun: the warm-up ended at the last warm-up tick before
    // that. (Ticking a forgotten warm-up afterwards doesn't move it.)
    const firstWork = work.first;
    const before = firstWork === undefined ? [] : ticks.filter((t) => t <= firstWork);
    return before.length > 0 ? { kind: "training", warmupEnd: Math.max(...before) } : { kind: "total" };
  }
  if (block.every((s) => s.done)) {
    // The last warm-up of the block is ticked: from now on it's training.
    // (Without tick times, from an older workout, there's no split.)
    return ticks.length === block.length ? { kind: "training", warmupEnd: Math.max(...ticks) } : { kind: "total" };
  }
  return { kind: "warmup" };
}

/** Seconds of warm-up to save with a finished workout, or undefined. */
export function warmupSecOf(exercises: DraftExercise[], startTs: number, endTs: number): number | undefined {
  const phase = workoutPhase(exercises);
  if (phase.kind !== "training") return undefined;
  const sec = Math.round((phase.warmupEnd - startTs) / 1000);
  return sec > 0 && phase.warmupEnd < endTs ? sec : undefined;
}

/** The sets without their tick times, as the server stores them. */
export function withoutTickTimes(exercises: DraftExercise[]): DraftExercise[] {
  return exercises.map((ex) => ({
    ...ex,
    sets: ex.sets.map((s) => {
      const copy = { ...s };
      delete copy.doneAt;
      return copy;
    }),
  }));
}
