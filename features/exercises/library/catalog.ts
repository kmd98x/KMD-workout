/**
 * The extended exercise catalog: 701 exercises from a curated dataset,
 * generated into catalog.json by tools/exercise-import/build.py. Like the
 * built-in library it ships as a module (reference data, not user data).
 *
 * The built-in library (library.ts, exData.ts) is left as it was. 80
 * catalog entries are the same exercise as a built-in one: they carry the
 * built-in name (`x`), so they only add metadata and search aliases. The
 * other 621 are new exercises, looked up by their English name, exactly
 * like built-in exercises are.
 */
import raw from "./catalog.json";

export type GoalTag = "hypertrophy" | "strength" | "muscular_endurance" | "power" | "stability_control" | "mobility";

export type CatalogExercise = {
  /** Stable id from the dataset. */
  i: string;
  /** Name: the built-in name for a matched exercise, else the dataset name. */
  n: string;
  /** Other names to search on. */
  a: string[];
  /** Muscle group (English key; labels in `groups`). */
  g: string;
  r: "upper_body" | "lower_body" | "core" | "full_body";
  /** Equipment keys. */
  e: string[];
  /** compound | isolation | isometric | plyometric | stability | mobility | coordination */
  t: string;
  /** Movement pattern (English key). */
  m: string;
  /** Primary / secondary muscles (anatomical names). */
  pm: string[];
  sm: string[];
  /** Muscle emphasis, free text. */
  em: string;
  /** Training-goal tags from the dataset (not ratings). */
  gt: GoalTag[];
  /** Specialist review recommended (rehab, hand, neck, breathing, ...). */
  sp?: 1;
  /** "u" = one side at a time, "b" = both sides; missing = not known. */
  u?: "u" | "b";
  /** Same exercise as a built-in one (name `n`). */
  x?: 1;
  /** App muscle ids (statistics, body figure) for new exercises. */
  p?: string[];
  s?: string[];
  /** Possibly the same as this built-in exercise; kept separate for review. */
  rv?: string;
};

type Raw = {
  groups: { en: string; nl: string; status: string }[];
  estimateFrom: Record<string, string>;
  exercises: CatalogExercise[];
};
const data = raw as unknown as Raw;

export const CATALOG: CatalogExercise[] = data.exercises;

/** Muscle groups in the dataset's order, with their Dutch labels; only the
 * ones meant for general fitness. */
export const CATALOG_GROUPS = data.groups.filter((g) => g.status === "included");
const GROUP_NL = Object.fromEntries(data.groups.map((g) => [g.en, g.nl]));
export const groupNl = (g: string) => GROUP_NL[g] ?? g;

const BY_NAME = new Map(CATALOG.map((x) => [x.n, x]));
const BY_ID = new Map(CATALOG.map((x) => [x.i, x]));

/** The catalog entry for an exercise name (built-in or new), if any. */
export function catalogEntry(name: string): CatalogExercise | null {
  return BY_NAME.get(name) ?? null;
}

export function catalogById(id: string): CatalogExercise | null {
  return BY_ID.get(id) ?? null;
}

/**
 * The metadata to estimate goal suitability with: the exercise's own entry,
 * or for a built-in exercise without one, the closest variant in the
 * dataset (e.g. "Squat" → "High-Bar Back Squat"); `via` names that variant.
 */
export function estimateSource(name: string): { entry: CatalogExercise; via?: string } | null {
  const own = BY_NAME.get(name);
  if (own) return { entry: own };
  const id = data.estimateFrom[name];
  const near = id ? BY_ID.get(id) : undefined;
  return near ? { entry: near, via: near.n } : null;
}

/** New exercises (not built-in), in dataset order. */
export const NEW_EXERCISES = CATALOG.filter((x) => !x.x);
