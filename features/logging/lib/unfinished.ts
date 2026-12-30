import type { DraftExercise, DraftSet } from "@/shared/ui/SetBlock";

/**
 * A workout that stopped by itself is saved in two parts: the ticked sets
 * (`sessions.exercises`, these count) and the rest (`sessions.unfinished`,
 * in workout order, empty rows included; these don't count). "Verder met
 * training" and "Bewerken" put the two together again.
 */

const filled = (s: DraftSet) => Boolean(s.reps || s.weight || s.sec || s.min);

/** Ticked and filled in: what counts as done. */
const isDone = (s: DraftSet) => Boolean(s.done) && filled(s);

/** Splits a workout into the done sets and the rest (workout order kept,
 * also exercises with nothing left, so the order can be rebuilt). */
export function splitDone(exercises: readonly DraftExercise[]): {
  done: DraftExercise[];
  open: DraftExercise[];
} {
  const done = exercises
    .map((ex) => ({ ...ex, sets: ex.sets.filter(isDone) }))
    .filter((ex) => ex.sets.length > 0);
  const open = exercises.map((ex) => ({
    ...ex,
    sets: ex.sets.filter((s) => !isDone(s)).map((s) => ({ ...s, done: false })),
  }));
  return { done, open };
}

/** True when something is still to do. */
export const hasUnfinished = (unfinished: readonly DraftExercise[] | undefined) =>
  Boolean(unfinished?.some((ex) => ex.sets.length > 0));

/** How many sets are still to do. */
export const unfinishedSetCount = (unfinished: readonly DraftExercise[] | undefined) =>
  (unfinished ?? []).reduce((n, ex) => n + ex.sets.length, 0);

/**
 * The whole workout again: in the order of `unfinished`, each exercise with
 * its done sets first and then the sets still to do. Exercises only in
 * `done` (added later) come last.
 */
export function mergeUnfinished(
  done: readonly DraftExercise[],
  unfinished: readonly DraftExercise[] | undefined
): DraftExercise[] {
  const copy = (ex: DraftExercise): DraftExercise => ({ ...ex, sets: ex.sets.map((s) => ({ ...s })) });
  if (!hasUnfinished(unfinished)) return done.map(copy);
  const used = new Set<number>();
  const out: DraftExercise[] = [];
  for (const u of unfinished!) {
    const j = done.findIndex((ex, k) => !used.has(k) && ex.name === u.name);
    const rest = u.sets.map((s) => ({ ...s, done: false }));
    if (j >= 0) {
      used.add(j);
      out.push({ ...copy(done[j]), sets: [...copy(done[j]).sets, ...rest] });
    } else if (rest.length > 0) {
      out.push({ ...copy(u), sets: rest });
    }
  }
  done.forEach((ex, k) => {
    if (!used.has(k)) out.push(copy(ex));
  });
  return out;
}
