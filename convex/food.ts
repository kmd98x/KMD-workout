import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import {
  DEFAULT_LIMITS,
  NUTRIENT_KEYS,
  scaleNutrients,
  type Nutrients,
} from "../features/food/lib/food";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { foodGroup, foodMoment, nutrientFields } from "./lib/foodValidators";
import { requireUserId } from "./lib/auth";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PRODUCT_CAP = 3000;
const DAY_ENTRY_CAP = 300;
const IMPORT_BATCH_MAX = 300;

function nutrientsOf(doc: Nutrients): Nutrients {
  const out = {} as Nutrients;
  for (const k of NUTRIENT_KEYS) out[k] = doc[k];
  return out;
}

function cleanNutrients(n: Nutrients): Nutrients {
  const out = {} as Nutrients;
  for (const k of NUTRIENT_KEYS) {
    const value = Number(n[k]);
    if (!Number.isFinite(value) || value < 0) throw new Error("Nutrient values must be 0 or more.");
    out[k] = Math.round(value * 100) / 100;
  }
  return out;
}

function checkDate(date: string) {
  if (!DATE_RE.test(date)) throw new Error("Invalid date.");
}

async function ownProduct(ctx: MutationCtx, userId: Id<"users">, id: Id<"foodProducts">) {
  const product = await ctx.db.get(id);
  if (!product || product.userId !== userId) throw new Error("Product not found");
  return product;
}

async function productByName(ctx: MutationCtx, userId: Id<"users">, nameLower: string) {
  return ctx.db
    .query("foodProducts")
    .withIndex("by_user_nameLower", (q) => q.eq("userId", userId).eq("nameLower", nameLower))
    .first();
}

// ---------------------------------------------------------------- products

export const listProducts = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("foodProducts")
      .withIndex("by_user_nameLower", (q) => q.eq("userId", userId))
      .take(PRODUCT_CAP);
  },
});

/** Products from the most recent diary entries, newest first — the "recent"
 * list at the top of the product picker. */
export const recentProducts = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const entries = await ctx.db
      .query("foodEntries")
      .withIndex("by_user_date", (q) => q.eq("userId", userId))
      .order("desc")
      .take(80);
    const seen = new Set<string>();
    const out: Doc<"foodProducts">[] = [];
    for (const e of entries) {
      if (!e.productId || seen.has(e.productId)) continue;
      seen.add(e.productId);
      const p = await ctx.db.get(e.productId);
      if (p) out.push(p);
      if (out.length >= 8) break;
    }
    return out;
  },
});

const productArgs = {
  name: v.string(),
  ...nutrientFields,
  barcode: v.optional(v.string()),
};

export const createProduct = mutation({
  args: productArgs,
  handler: async (ctx, { name, barcode, ...nutrients }) => {
    const userId = await requireUserId(ctx);
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Give the product a name.");
    if (await productByName(ctx, userId, trimmed.toLowerCase())) {
      throw new Error(`"${trimmed}" already exists.`);
    }
    return ctx.db.insert("foodProducts", {
      userId,
      name: trimmed,
      nameLower: trimmed.toLowerCase(),
      ...cleanNutrients(nutrients),
      barcode: barcode?.trim() || undefined,
      createdAt: Date.now(),
    });
  },
});

export const updateProduct = mutation({
  args: { id: v.id("foodProducts"), ...productArgs },
  handler: async (ctx, { id, name, barcode, ...nutrients }) => {
    const userId = await requireUserId(ctx);
    await ownProduct(ctx, userId, id);
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Give the product a name.");
    const clash = await productByName(ctx, userId, trimmed.toLowerCase());
    if (clash && clash._id !== id) throw new Error(`"${trimmed}" already exists.`);
    await ctx.db.patch(id, {
      name: trimmed,
      nameLower: trimmed.toLowerCase(),
      ...cleanNutrients(nutrients),
      barcode: barcode?.trim() || undefined,
    });
  },
});

/** Past diary entries keep their own copy of the nutrients, so deleting a
 * product never changes history. */
export const deleteProduct = mutation({
  args: { id: v.id("foodProducts") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx);
    await ownProduct(ctx, userId, id);
    await ctx.db.delete(id);
  },
});

// ------------------------------------------------------------------ diary

export const getDay = query({
  args: { date: v.string() },
  handler: async (ctx, { date }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("foodEntries")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .take(DAY_ENTRY_CAP);
  },
});

/** Per-day food-group grams and red meat for a date range (the dietitian
 * week view), summed on the server so only totals cross the wire. */
export const getGroupTotals = query({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, { from, to }) => {
    const userId = await getAuthUserId(ctx);
    const days: Record<string, { groups: Record<string, number>; redMeat: number }> = {};
    if (!userId) return days;
    const entries = await ctx.db
      .query("foodEntries")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", from).lte("date", to))
      .take(DAY_ENTRY_CAP * 7);
    for (const e of entries) {
      const day = (days[e.date] ??= { groups: {}, redMeat: 0 });
      if (e.group) day.groups[e.group] = (day.groups[e.group] ?? 0) + e.grams;
      if (e.isRedMeat) day.redMeat += e.grams;
    }
    return days;
  },
});

const entryArgs = {
  date: v.string(),
  moment: foodMoment,
  group: foodGroup,
  isRedMeat: v.boolean(),
  productId: v.id("foodProducts"),
  grams: v.number(),
};

export const addEntry = mutation({
  args: entryArgs,
  handler: async (ctx, { date, moment, group, isRedMeat, productId, grams }) => {
    const userId = await requireUserId(ctx);
    checkDate(date);
    if (!(grams > 0)) throw new Error("Enter an amount greater than 0.");
    const product = await ownProduct(ctx, userId, productId);
    return ctx.db.insert("foodEntries", {
      userId,
      date,
      moment,
      group,
      isRedMeat: group === "meat" && isRedMeat,
      productId,
      productName: product.name,
      grams,
      ...scaleNutrients(nutrientsOf(product), grams),
      createdAt: Date.now(),
    });
  },
});

/** Recomputes the nutrients from the chosen product. If the entry's
 * product has since been deleted (or it was imported without one), the
 * entry's own per-gram values are rescaled instead. */
export const updateEntry = mutation({
  args: { id: v.id("foodEntries"), ...entryArgs, productId: v.optional(v.id("foodProducts")) },
  handler: async (ctx, { id, date, moment, group, isRedMeat, productId, grams }) => {
    const userId = await requireUserId(ctx);
    checkDate(date);
    if (!(grams > 0)) throw new Error("Enter an amount greater than 0.");
    const entry = await ctx.db.get(id);
    if (!entry || entry.userId !== userId) throw new Error("Entry not found");

    let productName = entry.productName;
    let nutrients: Nutrients;
    if (productId) {
      const product = await ownProduct(ctx, userId, productId);
      productName = product.name;
      nutrients = scaleNutrients(nutrientsOf(product), grams);
    } else {
      const per100 = {} as Nutrients;
      for (const k of NUTRIENT_KEYS) per100[k] = entry.grams > 0 ? (entry[k] * 100) / entry.grams : 0;
      nutrients = scaleNutrients(per100, grams);
    }
    await ctx.db.patch(id, {
      date,
      moment,
      group,
      isRedMeat: group === "meat" && isRedMeat,
      productId: productId ?? entry.productId,
      productName,
      grams,
      ...nutrients,
    });
  },
});

export const deleteEntry = mutation({
  args: { id: v.id("foodEntries") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx);
    const entry = await ctx.db.get(id);
    if (!entry || entry.userId !== userId) throw new Error("Entry not found");
    await ctx.db.delete(id);
  },
});

// ----------------------------------------------------------------- limits

export const getLimits = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return { ...DEFAULT_LIMITS, isDefault: true };
    const row = await ctx.db
      .query("nutritionLimits")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    return row ? { ...nutrientsOf(row), isDefault: false } : { ...DEFAULT_LIMITS, isDefault: true };
  },
});

export const setLimits = mutation({
  args: nutrientFields,
  handler: async (ctx, limits) => {
    const userId = await requireUserId(ctx);
    const clean = cleanNutrients(limits);
    const existing = await ctx.db
      .query("nutritionLimits")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (existing) await ctx.db.patch(existing._id, clean);
    else await ctx.db.insert("nutritionLimits", { userId, ...clean });
  },
});

// ----------------------------------------------------------------- import

/**
 * One batch of rows from the old food tracker's database dump (parsed in
 * the browser — see features/food/lib/legacyImport.ts). Always imports into
 * the signed-in user's own account. Rows whose `legacyId` was already
 * imported are skipped, so running the import twice is harmless.
 */
export const importLegacyBatch = mutation({
  args: {
    products: v.optional(
      v.array(v.object({ legacyId: v.number(), name: v.string(), ...nutrientFields }))
    ),
    entries: v.optional(
      v.array(
        v.object({
          legacyId: v.number(),
          date: v.string(),
          moment: foodMoment,
          group: v.optional(foodGroup),
          isRedMeat: v.boolean(),
          productName: v.string(),
          grams: v.number(),
          ...nutrientFields,
        })
      )
    ),
    limits: v.optional(v.object(nutrientFields)),
  },
  returns: v.object({ added: v.number(), skipped: v.number() }),
  handler: async (ctx, { products = [], entries = [], limits }) => {
    const userId = await requireUserId(ctx);
    if (products.length + entries.length > IMPORT_BATCH_MAX) {
      throw new Error(`At most ${IMPORT_BATCH_MAX} rows per batch.`);
    }
    let added = 0;
    let skipped = 0;
    const now = Date.now();

    for (const p of products) {
      const exists = await ctx.db
        .query("foodProducts")
        .withIndex("by_user_legacyId", (q) => q.eq("userId", userId).eq("legacyId", p.legacyId))
        .first();
      const name = p.name.trim();
      // Same name already present (e.g. re-created by hand): keep theirs.
      if (exists || !name || (await productByName(ctx, userId, name.toLowerCase()))) {
        skipped++;
        continue;
      }
      await ctx.db.insert("foodProducts", {
        userId,
        name,
        nameLower: name.toLowerCase(),
        ...cleanNutrients(p),
        legacyId: p.legacyId,
        createdAt: now,
      });
      added++;
    }

    for (const e of entries) {
      const exists = await ctx.db
        .query("foodEntries")
        .withIndex("by_user_legacyId", (q) => q.eq("userId", userId).eq("legacyId", e.legacyId))
        .first();
      if (exists || !DATE_RE.test(e.date)) {
        skipped++;
        continue;
      }
      const product = await productByName(ctx, userId, e.productName.trim().toLowerCase());
      await ctx.db.insert("foodEntries", {
        userId,
        date: e.date,
        moment: e.moment,
        group: e.group,
        isRedMeat: e.group === "meat" && e.isRedMeat,
        productId: product?._id,
        productName: e.productName.trim() || "Unknown product",
        grams: Math.max(0, e.grams),
        ...cleanNutrients(e),
        legacyId: e.legacyId,
        createdAt: now,
      });
      added++;
    }

    if (limits) {
      const existing = await ctx.db
        .query("nutritionLimits")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .unique();
      // Never overwrite limits already set in this app.
      if (!existing) await ctx.db.insert("nutritionLimits", { userId, ...cleanNutrients(limits) });
    }

    return { added, skipped };
  },
});
