/**
 * Pure helpers for working out personal records from logged sets. Shared
 * by Convex functions (records during and after a workout) and the
 * exercise page, so both always agree on what counts as a record.
 *
 * Rules:
 * - Warm-up sets never count.
 * - A set needs at least 1 rep. Normal exercises need a weight above 0.
 * - "Assisted" exercises (e.g. an assisted chin-up machine) are the other
 *   way round: LESS assistance weight is stronger, and 0 kg is allowed.
 */

export type SetLike = { weight?: string; reps?: string; warmup?: boolean };
export type TopSet = { weight: number; reps: number };

/** Accepts "32,5" as well as "32.5". */
export function num(value?: string): number {
  if (!value) return 0;
  const n = Number(value.replace(",", ".").trim());
  return Number.isFinite(n) ? n : 0;
}

export function workingSets(sets: SetLike[], assisted = false): TopSet[] {
  const out: TopSet[] = [];
  for (const s of sets) {
    if (s.warmup) continue;
    const reps = num(s.reps);
    const weight = num(s.weight);
    if (reps < 1) continue;
    if (!assisted && weight <= 0) continue;
    if (assisted && (s.weight ?? "").trim() === "") continue;
    out.push({ weight, reps });
  }
  return out;
}

/** True when set `a` is better than `b`: more weight (or less assistance),
 * and on equal weight, more reps. */
export function isBetter(a: TopSet, b: TopSet | null, assisted = false): boolean {
  if (!b) return true;
  if (a.weight !== b.weight) return assisted ? a.weight < b.weight : a.weight > b.weight;
  return a.reps > b.reps;
}

/** The heaviest working set (lightest for assisted exercises). */
export function topSet(sets: SetLike[], assisted = false): TopSet | null {
  let best: TopSet | null = null;
  for (const s of workingSets(sets, assisted)) if (isBetter(s, best, assisted)) best = s;
  return best;
}

/** True when `weight` beats the best weight ever lifted (strictly). */
export function beatsWeight(weight: number, best: number | null, assisted = false): boolean {
  if (best === null) return false;
  return assisted ? weight < best : weight > best;
}

/**
 * Estimated 1-rep max with the Epley formula: weight × (1 + reps ÷ 30).
 * Studies find rep-based estimates reliable only up to about 10 reps, so
 * sets with more reps give no estimate.
 */
export const EPLEY_MAX_REPS = 10;
export function estimated1RM(weight: number, reps: number): number | null {
  if (weight <= 0 || reps < 1 || reps > EPLEY_MAX_REPS) return null;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

/** "32,5" — Dutch decimal comma, at most 1 decimal. */
export function formatKg(n: number): string {
  return (Math.round(n * 10) / 10).toLocaleString("nl-NL", { maximumFractionDigits: 1 });
}
