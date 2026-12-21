/**
 * Training volume: kg × reps over the working sets (warm-ups and cardio
 * don't count).
 *
 * For an assisted exercise the kg logged is the help, so kg × reps would go
 * UP when you need more help. Instead it counts what you really lift: your
 * body weight minus the help (Martina wants to see volume go up as she gets
 * stronger). Without a known body weight those sets are left out.
 *
 * No `@/` imports: the Convex functions use this file too.
 */
import type { AssistedCheck } from "./assisted";

type VolumeSet = {
  weight?: string;
  reps?: string;
  warmup?: boolean;
};

type VolumeExercise = {
  name?: string;
  cardio: boolean;
  sets: VolumeSet[];
};

export type VolumeOptions = {
  /** Which exercises are logged as help (see assisted.ts). */
  assisted?: AssistedCheck;
  /** Body weight in kg around the time of the workout. */
  bodyWeight?: number | null;
};

/** The kg that counts for one set: the weight, or body weight minus help. */
export function liftedKg(weight: number, assisted: boolean, bodyWeight: number | null | undefined): number | null {
  if (!assisted) return weight;
  if (!bodyWeight) return null;
  return Math.max(0, bodyWeight - weight);
}

export function computeSessionVolume(exercises: VolumeExercise[], opts: VolumeOptions = {}): number {
  let volume = 0;
  for (const ex of exercises) {
    if (ex.cardio) continue;
    const assisted = ex.name !== undefined && (opts.assisted?.has(ex.name) ?? false);
    for (const s of ex.sets) {
      if (s.warmup) continue;
      const reps = Number(s.reps) || 0;
      if (reps <= 0) continue;
      const kg = liftedKg(Number(s.weight) || 0, assisted, opts.bodyWeight);
      if (kg !== null) volume += kg * reps;
    }
  }
  return volume;
}

/** Body weight around a moment: the last weighing on or before it, else
 * the first one after it. `measurements` in any order. */
export function bodyWeightAt(measurements: { ts: number; weight?: number }[], ts: number): number | null {
  let before: { ts: number; weight: number } | null = null;
  let after: { ts: number; weight: number } | null = null;
  for (const m of measurements) {
    if (m.weight === undefined) continue;
    if (m.ts <= ts) {
      if (!before || m.ts > before.ts) before = { ts: m.ts, weight: m.weight };
    } else if (!after || m.ts < after.ts) {
      after = { ts: m.ts, weight: m.weight };
    }
  }
  return (before ?? after)?.weight ?? null;
}
