import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  NUTRIENT_KEYS,
  emptyNutrients,
  scaleNutrients,
  sumNutrients,
  type FoodGroupKey,
  type Nutrients,
} from "./food";

/** One ingredient while a recipe is being edited. Values are per 100 g. */
export type RecipeItemDraft = {
  key: string;
  productId?: Id<"foodProducts">;
  productName: string;
  grams: string;
  group?: FoodGroupKey;
  isRedMeat: boolean;
  per100: Nutrients;
};

let seq = 0;
export const newKey = () => `i${Date.now().toString(36)}${(seq++).toString(36)}`;

export function per100Of(row: Nutrients): Nutrients {
  const out = emptyNutrients();
  for (const k of NUTRIENT_KEYS) out[k] = row[k];
  return out;
}

/** A diary entry stores totals for its grams; turn that back into per 100 g. */
export function entryToItem(e: Doc<"foodEntries">): RecipeItemDraft {
  const per100 = emptyNutrients();
  for (const k of NUTRIENT_KEYS) per100[k] = e.grams > 0 ? Math.round(((e[k] * 100) / e.grams) * 100) / 100 : 0;
  return {
    key: newKey(),
    productId: e.productId,
    productName: e.productName,
    grams: String(e.grams).replace(".", ","),
    group: e.group,
    isRedMeat: e.isRedMeat,
    per100,
  };
}

export function recipeToItems(r: Doc<"recipes">): RecipeItemDraft[] {
  return r.items.map((it) => ({
    key: newKey(),
    productId: it.productId,
    productName: it.productName,
    grams: String(it.grams).replace(".", ","),
    group: it.group,
    isRedMeat: it.isRedMeat,
    per100: per100Of(it),
  }));
}

export function itemTotals(per100: Nutrients, grams: number): Nutrients {
  return grams > 0 ? scaleNutrients(per100, grams) : emptyNutrients();
}

/** Totals of a saved recipe (the whole recipe, all servings). */
export function savedRecipeTotals(r: Doc<"recipes">): Nutrients {
  return sumNutrients(r.items.map((it) => scaleNutrients(per100Of(it), it.grams)));
}

export function divideNutrients(n: Nutrients, by: number): Nutrients {
  const out = emptyNutrients();
  for (const k of NUTRIENT_KEYS) out[k] = by > 0 ? n[k] / by : 0;
  return out;
}
