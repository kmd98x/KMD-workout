import { catalogEntry } from "./catalog";
import { EXDATA } from "./exData";
import { REGION_NL, moveNl } from "./labels";

export type ExerciseInfo = {
  /** Primary muscle ids. */
  p: string[];
  /** Secondary muscle ids. */
  s: string[];
  region: string;
  /** Movement pattern (Push/Pull/Hinge/Squat/Isolation/Core/Olympic/Carry). */
  mv: string;
  /** "compound" | "isolation" | "—" */
  t: string;
};

export type CustomExerciseInfo = {
  primaryMuscle: string;
};

/**
 * Looks up an exercise's muscle/region/movement classification: the static
 * library first, falling back to a user's custom exercise — mirrors the
 * prototype's `exInfo()` falling back to `state.customData`. Callers fetch
 * the caller's `customExercises` (a small, cheap `by_user` Convex query)
 * once and pass it in as a name-keyed map; there's no table join.
 */
export function exInfo(
  name: string,
  customExercisesByName: Record<string, CustomExerciseInfo> = {}
): ExerciseInfo | null {
  const d = EXDATA[name];
  if (d) {
    return {
      p: d[0] ? d[0].split(",") : [],
      s: d[1] ? d[1].split(",") : [],
      region: d[2],
      mv: d[3],
      t: d[4],
    };
  }
  const custom = customExercisesByName[name];
  if (custom) {
    return { p: [custom.primaryMuscle], s: [], region: "Custom", mv: "—", t: "—" };
  }
  // Exercises from the extended catalog. Checked after the user's own
  // exercises, so an own exercise always keeps the muscle the user chose.
  const cat = catalogEntry(name);
  if (cat && cat.p) {
    return {
      p: cat.p,
      s: cat.s ?? [],
      region: REGION_NL[cat.r] ?? cat.r,
      mv: moveNl(cat.m),
      t: cat.t === "compound" || cat.t === "isolation" ? cat.t : "—",
    };
  }
  return null;
}
