/**
 * Numbering exercises the way Martina counts them: only real exercises get
 * a number (1, 2, 3 …). An exercise with only warm-up sets is a warm-up
 * ("W") and doesn't count, so 8 exercises of which 3 are warm-up-only are
 * 5 exercises.
 */
type WithSets = { sets: { warmup?: boolean }[] };

/** Has at least one working set (or no sets yet: still counts). */
export function isRealExercise(ex: WithSets): boolean {
  return ex.sets.length === 0 || ex.sets.some((s) => !s.warmup);
}

/** The number of each exercise in the list, or null for a warm-up-only one. */
export function exerciseNumbers(exercises: WithSets[]): (number | null)[] {
  let n = 0;
  return exercises.map((ex) => (isRealExercise(ex) ? ++n : null));
}

export function realExerciseCount(exercises: WithSets[]): number {
  return exercises.filter(isRealExercise).length;
}
