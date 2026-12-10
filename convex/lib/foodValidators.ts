import { v } from "convex/values";

/** Nutrient values: per 100 g on a product, totals on a diary entry. */
export const nutrientFields = {
  kcal: v.number(),
  fat: v.number(),
  saturatedFat: v.number(),
  carbs: v.number(),
  sugar: v.number(),
  protein: v.number(),
};

export const foodMoment = v.union(
  v.literal("breakfast"),
  v.literal("lunch"),
  v.literal("snack"),
  v.literal("dinner"),
  v.literal("preWorkout"),
  v.literal("postWorkout")
);

export const foodGroup = v.union(
  v.literal("vegetables"),
  v.literal("fruit"),
  v.literal("starches"),
  v.literal("meat"),
  v.literal("nuts"),
  v.literal("dairy"),
  v.literal("cheese"),
  v.literal("cookingFat"),
  v.literal("spreads"),
  v.literal("other"),
  v.literal("fluids")
);
