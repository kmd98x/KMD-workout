/**
 * Static vocabulary for the Food section, ported from the old Laravel food
 * tracker (moments, nutrient limits, the dietitian's daily food-group goals).
 * Shared by Convex functions and client components, like the exercise
 * library.
 */

export const MOMENT_KEYS = [
  "breakfast",
  "lunch",
  "snack",
  "dinner",
  "preWorkout",
  "postWorkout",
] as const;
export type MomentKey = (typeof MOMENT_KEYS)[number];

export const MOMENT_LABEL: Record<MomentKey, string> = {
  breakfast: "Ontbijt",
  lunch: "Lunch",
  snack: "Tussendoor",
  dinner: "Diner",
  preWorkout: "Voor training",
  postWorkout: "Na training",
};

export const NUTRIENT_KEYS = ["kcal", "fat", "saturatedFat", "carbs", "sugar", "protein"] as const;
export type NutrientKey = (typeof NUTRIENT_KEYS)[number];
export type Nutrients = Record<NutrientKey, number>;

export const NUTRIENT_LABEL: Record<NutrientKey, string> = {
  kcal: "Calorieën",
  fat: "Vet",
  saturatedFat: "Verzadigd vet",
  carbs: "Koolhydraten",
  sugar: "Suiker",
  protein: "Eiwit",
};

export const NUTRIENT_SHORT: Record<NutrientKey, string> = {
  kcal: "Kcal",
  fat: "Vet",
  saturatedFat: "Verz. vet",
  carbs: "Koolh.",
  sugar: "Suiker",
  protein: "Eiwit",
};

export const NUTRIENT_UNIT: Record<NutrientKey, string> = {
  kcal: "kcal",
  fat: "g",
  saturatedFat: "g",
  carbs: "g",
  sugar: "g",
  protein: "g",
};

/** Same defaults the old app used when a user had never saved limits. */
export const DEFAULT_LIMITS: Nutrients = {
  kcal: 2000,
  fat: 50,
  saturatedFat: 15,
  carbs: 220,
  sugar: 30,
  protein: 130,
};

export const FOOD_GROUP_KEYS = [
  "vegetables",
  "fruit",
  "starches",
  "meat",
  "nuts",
  "dairy",
  "cheese",
  "cookingFat",
  "spreads",
  "other",
  "fluids",
] as const;
export type FoodGroupKey = (typeof FOOD_GROUP_KEYS)[number];

/** The dietitian's daily maximums and group names, carried over unchanged from the old app. */
export const FOOD_GROUPS: Record<FoodGroupKey, { label: string; max: number; unit: "g" | "ml" }> = {
  vegetables: { label: "Groente", max: 250, unit: "g" },
  fruit: { label: "Fruit", max: 300, unit: "g" },
  starches: { label: "Koolhydraten", max: 495, unit: "g" },
  meat: { label: "Vlees", max: 100, unit: "g" },
  nuts: { label: "Ongezouten noten", max: 25, unit: "g" },
  dairy: { label: "Zuivelproducten", max: 450, unit: "g" },
  cheese: { label: "Kaas", max: 40, unit: "g" },
  cookingFat: { label: "Bereidingsvet", max: 15, unit: "g" },
  spreads: { label: "Margarine", max: 15, unit: "g" },
  other: { label: "Onbekend", max: 100, unit: "g" },
  fluids: { label: "Vocht", max: 2000, unit: "ml" },
};

/** Grams of red meat per week (Mon–Fri, as in the old app's week view). */
export const RED_MEAT_WEEKLY_LIMIT = 300;

export function emptyNutrients(): Nutrients {
  return { kcal: 0, fat: 0, saturatedFat: 0, carbs: 0, sugar: 0, protein: 0 };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Product values are per 100 g; an entry stores the totals for its grams. */
export function scaleNutrients(per100: Nutrients, grams: number): Nutrients {
  const out = emptyNutrients();
  for (const k of NUTRIENT_KEYS) out[k] = round2((per100[k] * grams) / 100);
  return out;
}

export function sumNutrients(rows: Nutrients[]): Nutrients {
  const out = emptyNutrients();
  for (const r of rows) for (const k of NUTRIENT_KEYS) out[k] += r[k] ?? 0;
  for (const k of NUTRIENT_KEYS) out[k] = round2(out[k]);
  return out;
}

/** Accepts "12,5" as well as "12.5" — the old app did the same. */
export function parseAmount(value: string): number {
  const n = Number(value.replace(",", ".").trim());
  return Number.isFinite(n) ? n : NaN;
}

export function formatAmount(n: number, digits = 0): string {
  return n.toLocaleString("nl-NL", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
