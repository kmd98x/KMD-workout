/**
 * Training Goal Suitability: how well an exercise fits six training goals,
 * on a qualitative 1–5 scale. These are coaching indicators, not measured
 * scores: never show them as percentages or promises.
 *
 * Where they come from (`status`):
 *  - "reviewed": set by hand (Barbell Bench Press, the worked example).
 *  - "estimated": derived from the exercise's own data by the fixed rules
 *    below (type, equipment, the dataset's goal tags, one side or two).
 *    No randomness, nothing per-exercise invented; the same data always
 *    gives the same rating.
 *  - "needs_review": like estimated, but the dataset recommends specialist
 *    review (rehab, hand, neck, breathing, pelvic floor, ...).
 *  - "unknown": no data (own exercises, cardio): not rated.
 * "verified" (checked against a source per exercise) is not used yet.
 */
import { catalogEntry, estimateSource, type CatalogExercise, type GoalTag } from "./catalog";

export type GoalId = "hypertrophy" | "strength" | "endurance" | "power" | "stability" | "mobility";
export type Rating = 1 | 2 | 3 | 4 | 5;
export type Validation = "verified" | "reviewed" | "estimated" | "needs_review" | "unknown";

export const GOALS: { id: GoalId; tag: GoalTag; label: string; info: string }[] = [
  {
    id: "hypertrophy",
    tag: "hypertrophy",
    label: "Spiergroei",
    info: "Hoe goed de oefening een spier kan laten groeien: kun je de spier stevig belasten, door een groot bereik, en het gewicht stap voor stap opvoeren?",
  },
  {
    id: "strength",
    tag: "strength",
    label: "Kracht",
    info: "Hoe goed de oefening zich leent om zware gewichten te tillen en maximale kracht op te bouwen. Stabiele oefeningen met een stang of machine scoren hier het hoogst.",
  },
  {
    id: "endurance",
    tag: "muscular_endurance",
    label: "Spieruithoudingsvermogen",
    info: "Hoe goed de oefening werkt met lichtere gewichten en veel herhalingen of lang volhouden, zonder dat de techniek snel wegzakt.",
  },
  {
    id: "power",
    tag: "power",
    label: "Explosiviteit",
    info: "Hoe geschikt de oefening is om snel en krachtig te bewegen. Bij veel oefeningen hangt dit af van het gewicht, de snelheid en hoe je traint.",
  },
  {
    id: "stability",
    tag: "stability_control",
    label: "Stabiliteit & controle",
    info: "Hoeveel de oefening vraagt van balans, houding en controle over je romp en gewrichten.",
  },
  {
    id: "mobility",
    tag: "mobility",
    label: "Mobiliteit",
    info: "Hoe goed de oefening je beweeglijkheid en bewegingsbereik verbetert.",
  },
];

export const RATING_LABEL: Record<Rating, string> = {
  5: "Zeer geschikt",
  4: "Geschikt",
  3: "Hangt af van de uitvoering",
  2: "Beperkt geschikt",
  1: "Geen hoofddoel",
};

export const STATUS_LABEL: Record<Validation, string> = {
  verified: "Geverifieerd",
  reviewed: "Beoordeeld",
  estimated: "Geschat",
  needs_review: "Specialist aanbevolen",
  unknown: "Nog niet beoordeeld",
};

const LOADABLE = new Set([
  "barbell", "ez_bar", "dumbbell", "cable", "machine", "smith_machine", "kettlebell", "trap_bar", "safety_squat_bar",
  "landmine_attachment", "weight_plate", "external_weight", "reverse_hyper_machine", "glute_ham_developer", "medicine_ball",
]);
const HEAVY = new Set(["barbell", "ez_bar", "smith_machine", "trap_bar", "machine", "safety_squat_bar"]);
const GUIDED = new Set(["machine", "smith_machine", "cable"]);

const hasAny = (list: string[], set: Set<string>) => list.some((x) => set.has(x));

/** The fixed rules. Exported for tests. */
export function estimateRatings(x: CatalogExercise): Record<GoalId, Rating> {
  const tags = new Set(x.gt);
  const t = x.t;
  const loadable = hasAny(x.e, LOADABLE);
  const heavy = hasAny(x.e, HEAVY);
  const guided = x.e.length > 0 && x.e.every((q) => GUIDED.has(q) || q === "bench_or_support");
  const explosive = t === "plyometric" || /explosive|jump/i.test(x.m);
  const resistance = t === "compound" || t === "isolation";

  let hypertrophy: Rating;
  if (tags.has("hypertrophy")) hypertrophy = loadable ? 5 : 4;
  else if (t === "isometric" || t === "plyometric") hypertrophy = 2;
  else if (resistance) hypertrophy = 3;
  else hypertrophy = 1;

  let strength: Rating;
  if (tags.has("strength")) {
    if (t === "compound") strength = heavy ? 5 : 4;
    else if (t === "isolation") strength = loadable ? 4 : 3;
    else strength = 3;
  } else if (t === "compound") strength = loadable ? 4 : 3;
  else if (t === "isolation" || t === "isometric" || t === "stability" || t === "plyometric") strength = 2;
  else strength = 1;

  let endurance: Rating;
  if (tags.has("muscular_endurance")) endurance = 5;
  else if (explosive || /explosive/i.test(x.m)) endurance = 2;
  else if (resistance || t === "isometric") endurance = 4;
  else if (t === "stability") endurance = 3;
  else if (t === "coordination") endurance = 2;
  else endurance = 1;

  let power: Rating;
  if (tags.has("power")) power = explosive ? 5 : 4;
  else if (explosive) power = 4;
  else if (t === "compound") power = loadable ? 3 : 2;
  else power = 1;

  let stability: Rating;
  if (tags.has("stability_control")) stability = t === "stability" || t === "isometric" || t === "coordination" ? 5 : 4;
  else if (t === "compound" && !guided) stability = x.u === "u" ? 3 : 2;
  else if (t === "mobility") stability = 2;
  else stability = 1;

  let mobility: Rating;
  if (tags.has("mobility")) mobility = t === "mobility" ? 5 : 4;
  else mobility = 1;

  return { hypertrophy, strength, endurance, power, stability, mobility };
}

/** Set by hand: the worked example from the brief. */
const REVIEWED: Record<string, Record<GoalId, Rating>> = {
  "Bench Press": { hypertrophy: 5, strength: 5, endurance: 4, power: 3, stability: 2, mobility: 1 },
};

export type Suitability = {
  ratings: Record<GoalId, Rating> | null;
  status: Validation;
  /** For a built-in without its own data: the variant the estimate uses. */
  via?: string;
  /** Short notes per goal, e.g. why "3". */
  notes: Partial<Record<GoalId, string>>;
};

export function suitability(name: string): Suitability {
  const src = estimateSource(name);
  if (!src) return { ratings: null, status: "unknown", notes: {} };
  const reviewed = REVIEWED[name];
  const ratings = reviewed ?? estimateRatings(src.entry);
  const notes: Partial<Record<GoalId, string>> = {};
  if (ratings.power === 3) notes.power = "Hangt af van het gewicht, de bewegingssnelheid en de trainingsmethode.";
  if (ratings.hypertrophy === 3) notes.hypertrophy = "Kan bijdragen aan spiergroei als je dicht genoeg bij falen komt.";
  if (ratings.strength === 3) notes.strength = "Bouwt kracht op voor deze beweging; voor maximale kracht zijn zwaardere oefeningen geschikter.";
  const status: Validation = reviewed ? "reviewed" : src.entry.sp ? "needs_review" : "estimated";
  return { ratings, status, via: src.via, notes };
}

/** Is this exercise a good fit (4 or 5) for a goal? For filters. */
export function fitsGoal(name: string, goal: GoalId): boolean {
  const r = suitability(name).ratings;
  return !!r && r[goal] >= 4;
}

/** Same as catalogEntry, re-exported for components that only import goals. */
export { catalogEntry };
