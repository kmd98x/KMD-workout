import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import {
  FOOD_GROUPS,
  MOMENT_LABEL,
  NUTRIENT_KEYS,
  scaleNutrients,
  sumNutrients,
  type Nutrients,
} from "../features/food/lib/food";
import { isWeekendDay, saturdayOf, weekendDays } from "../features/food/lib/weekend";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { foodGroup, foodMoment, nutrientFields } from "./lib/foodValidators";
import { dropPhotos } from "./food";
import { requireUserId } from "./lib/auth";

/**
 * The link between the Claude app (a "custom connector") and this user's
 * food diary. The user makes a key in the app, pastes it into Claude once,
 * and Claude sends it with every request to /mcp (see mcp.ts). Only a
 * SHA-256 hash of the key is stored.
 */

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ------------------------------------------------------------ key management

export const status = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const row = await ctx.db
      .query("connectorTokens")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    return row ? { createdAt: row.createdAt, lastUsedAt: row.lastUsedAt ?? null } : null;
  },
});

/** Makes a new key (replacing any old one) and returns it once. Runs as an
 * action so the key comes from real randomness. */
export const createKey = action({
  args: {},
  returns: v.string(),
  handler: async (ctx): Promise<string> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    const key =
      "kmd_" + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    await ctx.runMutation(internal.connector.storeKey, { userId, tokenHash: await sha256Hex(key) });
    return key;
  },
});

export const storeKey = internalMutation({
  args: { userId: v.id("users"), tokenHash: v.string() },
  handler: async (ctx, { userId, tokenHash }) => {
    const old = await ctx.db
      .query("connectorTokens")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(20);
    for (const row of old) await ctx.db.delete(row._id);
    await ctx.db.insert("connectorTokens", { userId, tokenHash, createdAt: Date.now() });
  },
});

export const revokeKey = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const rows = await ctx.db
      .query("connectorTokens")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(20);
    for (const row of rows) await ctx.db.delete(row._id);
  },
});

/** Who a key belongs to (null = unknown key). Also notes when it was used. */
export const userForKey = internalMutation({
  args: { tokenHash: v.string() },
  returns: v.union(v.id("users"), v.null()),
  handler: async (ctx, { tokenHash }) => {
    const row = await ctx.db
      .query("connectorTokens")
      .withIndex("by_tokenHash", (q) => q.eq("tokenHash", tokenHash))
      .unique();
    if (!row) return null;
    const now = Date.now();
    if (!row.lastUsedAt || now - row.lastUsedAt > 60_000) await ctx.db.patch(row._id, { lastUsedAt: now });
    return row.userId;
  },
});

// --------------------------------------------------------------- the tools

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

function nutrientsOf(row: Nutrients): Nutrients {
  const out = {} as Nutrients;
  for (const k of NUTRIENT_KEYS) out[k] = row[k];
  return out;
}

function shortNutrients(n: Nutrients) {
  return {
    kcal: round(n.kcal, 2),
    protein: round(n.protein, 2),
    carbs: round(n.carbs, 2),
    sugar: round(n.sugar, 2),
    fat: round(n.fat, 2),
    saturatedFat: round(n.saturatedFat, 2),
  };
}

async function limitsFor(ctx: { db: import("./_generated/server").QueryCtx["db"] }, userId: Id<"users">) {
  const row = await ctx.db
    .query("nutritionLimits")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  return row ? nutrientsOf(row) : null;
}

function describeDay(date: string, entries: Doc<"foodEntries">[], limits: Nutrients | null) {
  const moments = Object.keys(MOMENT_LABEL) as (keyof typeof MOMENT_LABEL)[];
  return {
    date,
    total: shortNutrients(sumNutrients(entries)),
    dailyLimits: limits ? shortNutrients(limits) : null,
    meals: moments
      .map((m) => ({
        moment: m,
        label: MOMENT_LABEL[m],
        entries: entries
          .filter((e) => e.moment === m)
          .map((e) => ({
            entryId: e._id,
            name: e.productName,
            // A weekend note typed in without an amount: still to be estimated.
            amount:
              e.grams > 0
                ? `${e.estimated ? "ca. " : ""}${round(e.grams)} ${e.group ? FOOD_GROUPS[e.group].unit : "g"}`
                : "onbekend (nog schatten)",
            amountMissing: !(e.grams > 0),
            category: e.group ? FOOD_GROUPS[e.group].label : null,
            weightEstimated: e.estimated === true,
            valuesMissing: e.valuesMissing === true,
            isWeekendEstimate: e.isWeekendEstimate === true,
            // Photos she added in the app: look at them with get_entry_photos.
            ...(e.photoIds?.length ? { photoCount: e.photoIds.length } : {}),
            ...shortNutrients(e),
          })),
      }))
      .filter((m) => m.entries.length > 0),
  };
}

/** The rows of one day: the weekend estimates, or the normal (weighed)
 * diary without them. */
async function dayEntries(
  ctx: { db: import("./_generated/server").QueryCtx["db"] },
  userId: Id<"users">,
  date: string,
  weekend: boolean
) {
  const entries = await ctx.db
    .query("foodEntries")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
    .take(300);
  return { all: entries, shown: entries.filter((e) => (e.isWeekendEstimate === true) === weekend) };
}

function requireWeekendDay(date: string) {
  if (!isWeekendDay(date)) throw new Error(`isWeekendEstimate kan alleen op een zaterdag of zondag; ${date} is een doordeweekse dag.`);
}

export const toolGetDay = internalQuery({
  args: { userId: v.id("users"), date: v.string(), isWeekendEstimate: v.optional(v.boolean()) },
  handler: async (ctx, { userId, date, isWeekendEstimate }) => {
    const weekend = isWeekendEstimate === true;
    if (weekend) requireWeekendDay(date);
    const { all, shown } = await dayEntries(ctx, userId, date, weekend);
    const other = all.length - shown.length;
    return {
      ...describeDay(date, shown, await limitsFor(ctx, userId)),
      isWeekendEstimate: weekend,
      // So nothing is overlooked: rows of the other kind on this same day.
      ...(other > 0
        ? {
            note: weekend
              ? `Er staan op deze dag ook ${other} gewone dagboekregels (get_food_day zonder isWeekendEstimate).`
              : `Er staan op deze dag ook ${other} weekendschattingen (get_food_day met isWeekendEstimate: true, of get_weekend).`,
          }
        : {}),
    };
  },
});

/** Both days of a weekend with only the weekend estimates, plus totals. */
export const toolGetWeekend = internalQuery({
  args: { userId: v.id("users"), saturday: v.string() },
  handler: async (ctx, { userId, saturday }) => {
    requireWeekendDay(saturday);
    const [sat, sun] = weekendDays(saturdayOf(saturday));
    const limits = await limitsFor(ctx, userId);
    const days = [];
    const rows: Doc<"foodEntries">[] = [];
    for (const date of [sat, sun]) {
      const { shown } = await dayEntries(ctx, userId, date, true);
      rows.push(...shown);
      const day = describeDay(date, shown, null);
      days.push({
        weekday: date === sat ? "zaterdag" : "zondag",
        date,
        entryCount: shown.length,
        total: day.total,
        meals: day.meals,
      });
    }
    const filledDays = days.filter((d) => d.entryCount > 0).length;
    const total = sumNutrients(rows);
    const average = {} as Nutrients;
    for (const k of NUTRIENT_KEYS) average[k] = filledDays > 0 ? total[k] / filledDays : 0;
    return {
      saturday: sat,
      sunday: sun,
      dailyLimits: limits ? shortNutrients(limits) : null,
      days,
      weekendTotal: shortNutrients(total),
      averagePerFilledDay: shortNutrients(average),
      filledDays,
    };
  },
});

export const toolSearchProducts = internalQuery({
  args: { userId: v.id("users"), query: v.string() },
  handler: async (ctx, { userId, query }) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const products = await ctx.db
      .query("foodProducts")
      .withIndex("by_user_nameLower", (q) => q.eq("userId", userId))
      .take(3000);
    const hits = products
      .filter((p) => words.every((w) => p.nameLower.includes(w)))
      .slice(0, 15)
      .map((p) => ({ productId: p._id, name: p.name, per100g: shortNutrients(p) }));
    return { query, count: hits.length, products: hits };
  },
});

const nutrientsArg = v.object(nutrientFields);

export const toolAddEntries = internalMutation({
  args: {
    userId: v.id("users"),
    date: v.string(),
    moment: foodMoment,
    isWeekendEstimate: v.optional(v.boolean()),
    items: v.array(
      v.object({
        name: v.string(),
        grams: v.number(),
        group: foodGroup,
        isRedMeat: v.boolean(),
        productId: v.optional(v.string()),
        per100g: v.optional(nutrientsArg),
        totals: v.optional(nutrientsArg),
        estimated: v.boolean(),
        saveAsProduct: v.boolean(),
      })
    ),
  },
  handler: async (ctx, { userId, date, moment, items, isWeekendEstimate }) => {
    const weekend = isWeekendEstimate === true;
    if (weekend) requireWeekendDay(date);
    const now = Date.now();
    const added: { entryId: Id<"foodEntries">; name: string; grams: number; kcal: number; savedAsProduct: boolean }[] = [];
    for (const [i, it] of items.entries()) {
      let productId: Id<"foodProducts"> | undefined;
      let name = it.name.trim();
      let values: Nutrients;
      const estimated = it.estimated;
      let savedAsProduct = false;

      const linked = it.productId ? ctx.db.normalizeId("foodProducts", it.productId) : null;
      const product = linked ? await ctx.db.get(linked) : null;
      if (it.productId && (!product || product.userId !== userId)) {
        throw new Error(`Item ${i + 1}: productId "${it.productId}" is not one of this user's products.`);
      }
      if (product) {
        productId = product._id;
        name = product.name;
        values = scaleNutrients(nutrientsOf(product), it.grams);
      } else if (it.per100g) {
        values = scaleNutrients(it.per100g, it.grams);
        if (it.saveAsProduct) {
          const existing = await ctx.db
            .query("foodProducts")
            .withIndex("by_user_nameLower", (q) => q.eq("userId", userId).eq("nameLower", name.toLowerCase()))
            .first();
          productId =
            existing?._id ??
            (await ctx.db.insert("foodProducts", {
              userId,
              name,
              nameLower: name.toLowerCase(),
              ...nutrientsOf(it.per100g),
              createdAt: now,
            }));
          savedAsProduct = !existing;
        }
      } else if (it.totals) {
        values = nutrientsOf(it.totals);
      } else {
        throw new Error(`Item ${i + 1} ("${name}"): give productId, per100g or totals.`);
      }

      const entryId = await ctx.db.insert("foodEntries", {
        userId,
        date,
        moment,
        group: it.group,
        isRedMeat: it.group === "meat" && it.isRedMeat,
        productId,
        productName: name,
        grams: Math.round(it.grams * 100) / 100,
        ...values,
        estimated: estimated || undefined,
        isWeekendEstimate: weekend || undefined,
        createdAt: now + i,
      });
      added.push({ entryId, name, grams: it.grams, kcal: round(values.kcal, 2), savedAsProduct });
    }
    // The day as the user now sees it in that place: the Weekend tab for
    // estimates, the normal diary otherwise.
    const { shown: entries } = await dayEntries(ctx, userId, date, weekend);
    return {
      added,
      addedAs: weekend ? "weekendschatting (tab Weekend)" : "gewoon dagboek",
      addedTotal: shortNutrients(sumNutrients(entries.filter((e) => added.some((a) => a.entryId === e._id)))),
      day: { ...describeDay(date, entries, await limitsFor(ctx, userId)), isWeekendEstimate: weekend },
    };
  },
});

/** Correct one diary entry: name, amount, category, or its values (e.g. to
 * fill in an entry the user typed in without nutrition values). */
export const toolUpdateEntry = internalMutation({
  args: {
    userId: v.id("users"),
    entryId: v.string(),
    name: v.optional(v.string()),
    grams: v.optional(v.number()),
    group: v.optional(foodGroup),
    isRedMeat: v.optional(v.boolean()),
    estimated: v.optional(v.boolean()),
    isWeekendEstimate: v.optional(v.boolean()),
    per100g: v.optional(nutrientsArg),
    totals: v.optional(nutrientsArg),
  },
  handler: async (ctx, { userId, entryId, name, grams, group, isRedMeat, estimated, isWeekendEstimate, per100g, totals }) => {
    const id = ctx.db.normalizeId("foodEntries", entryId);
    const entry = id ? await ctx.db.get(id) : null;
    if (!entry || entry.userId !== userId) throw new Error(`No diary entry with id "${entryId}".`);
    if (isWeekendEstimate === true) requireWeekendDay(entry.date);
    if (!(entry.grams > 0) && grams === undefined && (per100g || totals))
      throw new Error("Geef ook grams: van deze regel is de hoeveelheid nog niet geschat.");
    const newGrams = grams ?? entry.grams;
    let values: Nutrients;
    let valuesMissing = entry.valuesMissing === true;
    if (per100g) {
      values = scaleNutrients(per100g, newGrams);
      valuesMissing = false;
    } else if (totals) {
      values = nutrientsOf(totals);
      valuesMissing = false;
    } else if (grams !== undefined && entry.grams > 0 && !valuesMissing) {
      // Same food, different amount: scale the values along.
      const per100 = {} as Nutrients;
      for (const k of NUTRIENT_KEYS) per100[k] = (entry[k] * 100) / entry.grams;
      values = scaleNutrients(per100, newGrams);
    } else {
      values = nutrientsOf(entry);
    }
    const newGroup = group ?? entry.group;
    // Values typed in here belong to this entry alone, not to a product.
    const detach = per100g !== undefined || totals !== undefined;
    await ctx.db.patch(entry._id, {
      productName: name?.trim() ? name.trim().slice(0, 120) : entry.productName,
      grams: Math.round(newGrams * 100) / 100,
      group: newGroup,
      isRedMeat: newGroup === "meat" && (isRedMeat ?? entry.isRedMeat),
      ...values,
      estimated: (estimated ?? entry.estimated) || undefined,
      isWeekendEstimate: (isWeekendEstimate ?? entry.isWeekendEstimate) || undefined,
      valuesMissing: valuesMissing || undefined,
      productId: detach ? undefined : entry.productId,
    });
    const updated = (await ctx.db.get(entry._id))!;
    return {
      updated: {
        entryId,
        name: updated.productName,
        amount: `${updated.estimated ? "ca. " : ""}${round(updated.grams)} g`,
        valuesMissing: updated.valuesMissing === true,
        isWeekendEstimate: updated.isWeekendEstimate === true,
        date: updated.date,
        ...shortNutrients(updated),
      },
    };
  },
});

/** The photos the user added to one entry in the app (the food, a label).
 * The connector reads the files themselves; this only says which. */
export const toolEntryPhotos = internalQuery({
  args: { userId: v.id("users"), entryId: v.string() },
  handler: async (ctx, { userId, entryId }) => {
    const id = ctx.db.normalizeId("foodEntries", entryId);
    const entry = id ? await ctx.db.get(id) : null;
    if (!entry || entry.userId !== userId) throw new Error(`No diary entry with id "${entryId}".`);
    return {
      entryId,
      name: entry.productName,
      date: entry.date,
      moment: entry.moment,
      amountMissing: !(entry.grams > 0),
      valuesMissing: entry.valuesMissing === true,
      photoIds: entry.photoIds ?? [],
    };
  },
});

export const toolDeleteEntry = internalMutation({
  args: { userId: v.id("users"), entryId: v.string() },
  handler: async (ctx, { userId, entryId }) => {
    const id = ctx.db.normalizeId("foodEntries", entryId);
    const entry = id ? await ctx.db.get(id) : null;
    if (!entry || entry.userId !== userId) throw new Error(`No diary entry with id "${entryId}".`);
    await dropPhotos(ctx, entry.photoIds);
    await ctx.db.delete(entry._id);
    return { deleted: { entryId, name: entry.productName, date: entry.date, moment: entry.moment } };
  },
});
