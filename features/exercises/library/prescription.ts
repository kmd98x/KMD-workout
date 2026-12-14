/**
 * Recommended starting parameters per training goal: the "how" (sets,
 * reps or hold time, rest, effort, load), kept apart from the exercise data
 * (the "what", catalog.ts) and from what the user actually did (sessions).
 * One exercise, one id: the goal only changes these suggestions.
 *
 * Starting points, not prescriptions. Based on general resistance-training
 * guidance (ACSM Position Stand 2026; Currier et al., BJSM 2023; Robinson
 * et al., Sports Med 2024): muscle grows across a wide range of reps when
 * sets end close enough to failure, strength responds most to heavy loads,
 * and not every set has to go to failure.
 */
import { estimateSource, type CatalogExercise } from "./catalog";
import type { GoalId } from "./goals";

export type Prescription = {
  sets: string;
  /** Reps per set; absent for holds. */
  reps?: string;
  /** Hold or work time per set, for holds and carries. */
  hold?: string;
  rest: string;
  /** Reps in reserve; absent where it doesn't apply (mobility). */
  rir?: string;
  rpe?: string;
  load: string;
  focus: string;
  why: string;
  /** One side at a time: reps/time are per side. */
  perSide?: boolean;
  /** No exercise data: general advice for a weight exercise. */
  general?: boolean;
};

export type ExerciseKind = "heavy" | "loaded" | "bodyweight" | "isolation" | "hold" | "plyo" | "mobility" | "stability";

export function kindOf(x: CatalogExercise): ExerciseKind {
  const heavy = x.e.some((q) => ["barbell", "ez_bar", "smith_machine", "trap_bar", "machine", "safety_squat_bar"].includes(q));
  const loadable = heavy || x.e.some((q) => ["dumbbell", "cable", "kettlebell", "landmine_attachment", "weight_plate", "external_weight", "medicine_ball"].includes(q));
  const holdLike = /\b(hold|hang|plank|carry|wall sit|isometric|bridge hold)\b/i.test(`${x.n} ${x.m}`) || x.t === "isometric";
  if (x.t === "mobility") return "mobility";
  if (x.t === "plyometric" || /explosive|jump/i.test(x.m)) return "plyo";
  if (holdLike) return "hold";
  if (x.t === "stability" || x.t === "coordination") return "stability";
  if (x.t === "isolation") return "isolation";
  if (x.t === "compound") return heavy ? "heavy" : loadable ? "loaded" : "bodyweight";
  return "loaded";
}

const WHY: Record<GoalId, string> = {
  hypertrophy:
    "Spiergroei ontstaat bij veel verschillende aantallen herhalingen, zolang je sets dicht genoeg bij falen eindigen en je belasting of volume geleidelijk opvoert. Je hoeft niet elke set tot falen te gaan.",
  strength:
    "Kracht reageert het sterkst op zware gewichten met weinig herhalingen. Neem lang rust, zodat elke set fris begint; hoe dicht je bij falen komt maakt voor kracht minder uit.",
  endurance:
    "Lichtere gewichten met veel herhalingen en korte rust leren je spieren langer door te gaan.",
  power:
    "Het gaat om snelheid: beweeg zo snel mogelijk omhoog met een gewicht dat je goed beheerst, en stop ruim voordat vermoeidheid je trager maakt.",
  stability:
    "Rustig en gecontroleerd, met aandacht voor houding en balans. Controle gaat voor gewicht.",
  mobility:
    "Rustig en zonder pijn bewegen door een zo groot mogelijk bereik. Gewicht of vermoeidheid is niet nodig.",
};

const FOCUS: Record<GoalId, string> = {
  hypertrophy: "Spiergroei en geleidelijk zwaarder",
  strength: "Zoveel mogelijk kracht leveren",
  endurance: "Lang volhouden",
  power: "Snel en krachtig bewegen",
  stability: "Controle, houding en balans",
  mobility: "Bewegingsbereik vergroten",
};

type P = Omit<Prescription, "why" | "focus" | "perSide" | "general">;

const TABLE: Record<GoalId, Record<ExerciseKind, P>> = {
  hypertrophy: {
    heavy: { sets: "3–4", reps: "6–15", rest: "90–180 s", rir: "1–3", rpe: "7–9", load: "Matig tot zwaar" },
    loaded: { sets: "3–4", reps: "8–15", rest: "90–150 s", rir: "1–3", rpe: "7–9", load: "Matig tot zwaar" },
    bodyweight: { sets: "3–4", reps: "8–20", rest: "60–120 s", rir: "1–3", rpe: "7–9", load: "Lichaamsgewicht of extra gewicht" },
    isolation: { sets: "2–4", reps: "10–20", rest: "60–120 s", rir: "0–2", rpe: "8–10", load: "Matig" },
    hold: { sets: "3", hold: "20–45 s", rest: "60–90 s", rir: "1–3", load: "Zwaardere variant of extra gewicht" },
    plyo: { sets: "2–3", reps: "8–12", rest: "60–120 s", rir: "2–3", load: "Lichaamsgewicht" },
    stability: { sets: "2–3", reps: "10–15", rest: "60 s", rir: "2–3", load: "Licht" },
    mobility: { sets: "2", reps: "8–12", rest: "30–60 s", load: "Geen of licht" },
  },
  strength: {
    heavy: { sets: "3–5", reps: "1–5", rest: "180–300 s", rir: "1–3", rpe: "7–9", load: "Zwaar (rond 80% van je max of meer)" },
    loaded: { sets: "3–5", reps: "4–8", rest: "120–180 s", rir: "1–3", rpe: "7–9", load: "Zwaar" },
    bodyweight: { sets: "3–5", reps: "3–8", rest: "120–180 s", rir: "1–3", rpe: "7–9", load: "Met extra gewicht of zwaardere variant" },
    isolation: { sets: "3–4", reps: "6–10", rest: "90–150 s", rir: "1–2", rpe: "8–9", load: "Zwaar voor deze oefening" },
    hold: { sets: "3–5", hold: "10–20 s", rest: "90–120 s", load: "Zware variant of extra gewicht" },
    plyo: { sets: "3–5", reps: "3–5", rest: "120–180 s", rir: "3+", load: "Lichaamsgewicht of licht extra gewicht" },
    stability: { sets: "3", reps: "6–10", rest: "90 s", rir: "2–3", load: "Matig" },
    mobility: { sets: "2–3", reps: "5–8", rest: "60 s", load: "Licht, aan het eind van je bereik" },
  },
  endurance: {
    heavy: { sets: "2–4", reps: "15–30+", rest: "30–90 s", rir: "1–3", rpe: "7–9", load: "Licht tot matig" },
    loaded: { sets: "2–4", reps: "15–30+", rest: "30–90 s", rir: "1–3", rpe: "7–9", load: "Licht tot matig" },
    bodyweight: { sets: "2–4", reps: "15–30+", rest: "30–90 s", rir: "1–3", rpe: "7–9", load: "Lichaamsgewicht" },
    isolation: { sets: "2–4", reps: "15–30+", rest: "30–60 s", rir: "1–3", rpe: "7–9", load: "Licht" },
    hold: { sets: "2–3", hold: "30–90 s", rest: "30–60 s", load: "Lichaamsgewicht" },
    plyo: { sets: "2–3", reps: "15–25", rest: "60–90 s", load: "Lichaamsgewicht" },
    stability: { sets: "2–3", hold: "30–60 s", rest: "30–60 s", load: "Licht" },
    mobility: { sets: "2", reps: "10–15", rest: "30 s", load: "Geen" },
  },
  power: {
    heavy: { sets: "3–5", reps: "2–5", rest: "120–300 s", rir: "3+", rpe: "6–7", load: "30–70% van je max, zo snel mogelijk omhoog" },
    loaded: { sets: "3–5", reps: "3–6", rest: "120–180 s", rir: "3+", rpe: "6–7", load: "Licht tot matig, zo snel mogelijk omhoog" },
    bodyweight: { sets: "3–5", reps: "3–6", rest: "90–180 s", rir: "3+", load: "Lichaamsgewicht, explosief" },
    isolation: { sets: "2–3", reps: "5–8", rest: "90–120 s", rir: "3+", load: "Licht, snel omhoog" },
    hold: { sets: "3", hold: "5–10 s maximaal aanspannen", rest: "60–120 s", load: "Maximale inspanning" },
    plyo: { sets: "3–5", reps: "3–6", rest: "60–180 s", load: "Lichaamsgewicht" },
    stability: { sets: "2–3", reps: "5–8", rest: "60–90 s", load: "Licht" },
    mobility: { sets: "2", reps: "5–8", rest: "60 s", load: "Geen" },
  },
  stability: {
    heavy: { sets: "2–3", reps: "6–10", rest: "60–120 s", rir: "3+", load: "Licht tot matig, rustig tempo" },
    loaded: { sets: "2–3", reps: "8–12", rest: "60–90 s", rir: "3+", load: "Licht tot matig, rustig tempo" },
    bodyweight: { sets: "2–3", reps: "8–12", rest: "45–90 s", rir: "3+", load: "Lichaamsgewicht, rustig tempo" },
    isolation: { sets: "2–3", reps: "10–15", rest: "45–60 s", rir: "3+", load: "Licht" },
    hold: { sets: "2–4", hold: "20–45 s", rest: "45–90 s", load: "Lichaamsgewicht" },
    plyo: { sets: "2–3", reps: "4–6 zachte landingen", rest: "60–90 s", load: "Lichaamsgewicht" },
    stability: { sets: "2–3", reps: "6–12 rustige herhalingen", rest: "45–90 s", rir: "3+", load: "Licht" },
    mobility: { sets: "2", reps: "6–10", rest: "30–60 s", load: "Geen" },
  },
  mobility: {
    heavy: { sets: "2", reps: "6–10 rustig, volledig bereik", rest: "60 s", load: "Leeg of licht" },
    loaded: { sets: "2", reps: "8–12 rustig, volledig bereik", rest: "45–60 s", load: "Licht" },
    bodyweight: { sets: "2", reps: "8–12 rustig, volledig bereik", rest: "30–60 s", load: "Lichaamsgewicht" },
    isolation: { sets: "2", reps: "10–12 rustig, volledig bereik", rest: "30–60 s", load: "Licht" },
    hold: { sets: "2–3", hold: "20–60 s", rest: "15–45 s", load: "Geen" },
    plyo: { sets: "2", reps: "6–8 rustig", rest: "30–60 s", load: "Geen" },
    stability: { sets: "2", reps: "6–10 rustig", rest: "30–45 s", load: "Geen of licht" },
    mobility: { sets: "2–3", reps: "5–10 langzaam, of 20–60 s vasthouden", rest: "15–45 s", load: "Geen" },
  },
};

/** Recommended starting point for an exercise and a goal. Without exercise
 * data (own exercises) this gives the general advice for a weight
 * exercise, marked `general`. */
export function prescription(name: string, goal: GoalId): Prescription {
  const src = estimateSource(name);
  const kind: ExerciseKind = src ? kindOf(src.entry) : "loaded";
  return {
    ...TABLE[goal][kind],
    focus: FOCUS[goal],
    why: WHY[goal],
    perSide: src?.entry.u === "u" || undefined,
    general: !src || undefined,
  };
}

const first = (range: string) => Number.parseInt(range, 10);

/**
 * Starting values for a routine: number of sets (the low end of the range)
 * and one rep target (the middle of the range, rounded down). Holds get no
 * rep target. Used only when an exercise is added; never changes sets that
 * are already there.
 */
export function routineDefaults(name: string, goal: GoalId): { sets: number; reps: string | null; hint: string } {
  const p = prescription(name, goal);
  const sets = Math.max(1, first(p.sets) || 3);
  let reps: string | null = null;
  if (p.reps) {
    const m = p.reps.match(/(\d+)\D+(\d+)/);
    reps = m ? String(Math.floor((Number(m[1]) + Number(m[2])) / 2)) : String(first(p.reps) || "");
  }
  const parts = [`${p.sets} sets`, p.reps ? `${p.reps} herh.` : p.hold ? `${p.hold}` : null, `${p.rest} rust`, p.rir ? `RIR ${p.rir}` : null];
  return { sets, reps, hint: parts.filter(Boolean).join(" · ") };
}
