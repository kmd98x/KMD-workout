import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import {
  DEFAULT_LIMITS,
  NUTRIENT_KEYS,
  scaleNutrients,
  type Nutrients,
} from "../features/food/lib/food";
import { isWeekendDay, weekendDays } from "../features/food/lib/weekend";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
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

/** `true` for a new weekend estimate (only allowed on a Saturday or Sunday),
 * otherwise undefined so the field isn't stored at all. */
function weekendFlag(want: boolean | undefined, date: string): true | undefined {
  if (!want) return undefined;
  if (!isWeekendDay(date)) throw new Error("A weekend estimate must be on a Saturday or Sunday.");
  return true;
}

/** An edited entry stays a weekend estimate as long as it stays in a
 * weekend; moved to a weekday it becomes a normal diary entry. */
function keepWeekendFlag(entry: Doc<"foodEntries">, date: string): true | undefined {
  return entry.isWeekendEstimate && isWeekendDay(date) ? true : undefined;
}

/** Does this user count weekend estimates in the overviews? Off by default. */
/** Photos on one weekend note: the food, and maybe its label. */
export const ENTRY_PHOTO_CAP = 3;
/** The app shrinks a photo to about 0.2 MB; this is only a ceiling. */
const ENTRY_PHOTO_MAX_BYTES = 1_500_000;

/** The photos an entry gets: at most three small JPEGs, on a weekend
 * estimate only. `had` are the ones already on the entry (not re-checked). */
async function checkedPhotos(
  ctx: MutationCtx,
  ids: Id<"_storage">[] | undefined,
  weekend: boolean,
  had: Id<"_storage">[] = []
): Promise<Id<"_storage">[] | undefined> {
  const unique = [...new Set(ids ?? [])];
  if (unique.length === 0) return undefined;
  if (unique.length > ENTRY_PHOTO_CAP) throw new Error(`At most ${ENTRY_PHOTO_CAP} photos.`);
  for (const id of unique) {
    if (had.includes(id)) continue;
    if (!weekend) throw new Error("Photos go with a weekend estimate.");
    const file = await ctx.db.system.get("_storage", id);
    if (!file) throw new Error("Photo not found.");
    if (file.contentType !== "image/jpeg" || file.size > ENTRY_PHOTO_MAX_BYTES) throw new Error("Not a usable photo.");
  }
  return unique;
}

/** Removes photos from storage (ones that are already gone are skipped). */
export async function dropPhotos(ctx: MutationCtx, ids: Id<"_storage">[] | undefined) {
  for (const id of ids ?? []) {
    if (await ctx.db.system.get("_storage", id)) await ctx.storage.delete(id);
  }
}

async function weekendInOverview(ctx: QueryCtx, userId: Id<"users">): Promise<boolean> {
  const row = await ctx.db
    .query("foodSettings")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  return row?.weekendInOverview === true;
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

/** The category last used for each product, so the quick add form can fill
 * it in by itself. Looks at the most recent diary entries only. */
export const productDefaults = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const entries = await ctx.db
      .query("foodEntries")
      .withIndex("by_user_date", (q) => q.eq("userId", userId))
      .order("desc")
      .take(400);
    const seen = new Set<string>();
    const out: { productId: Id<"foodProducts">; group: Doc<"foodEntries">["group"]; isRedMeat: boolean }[] = [];
    for (const e of entries) {
      if (!e.productId || !e.group || seen.has(e.productId)) continue;
      seen.add(e.productId);
      out.push({ productId: e.productId, group: e.group, isRedMeat: !!e.isRedMeat });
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

/** One day of the diary, without the weekend estimates (those live in the
 * Weekend tab, see getWeekend). With view "overview" (the day totals, home)
 * the estimates are counted too if the user chose that. */
export const getDay = query({
  args: { date: v.string(), view: v.optional(v.union(v.literal("diary"), v.literal("overview"))) },
  handler: async (ctx, { date, view }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const entries = await ctx.db
      .query("foodEntries")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .take(DAY_ENTRY_CAP);
    if (view === "overview" && (await weekendInOverview(ctx, userId))) return entries;
    return entries.filter((e) => !e.isWeekendEstimate);
  },
});

/** The weekend estimates of one weekend: the Saturday given and the Sunday
 * after it. */
export const getWeekend = query({
  args: { saturday: v.string() },
  handler: async (ctx, { saturday }) => {
    checkDate(saturday);
    const [sat, sun] = weekendDays(saturday);
    const userId = await getAuthUserId(ctx);
    if (!userId) return { saturday: sat, sunday: sun, entries: [] };
    const entries = await ctx.db
      .query("foodEntries")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", sat).lte("date", sun))
      .take(DAY_ENTRY_CAP * 2);
    const shown = entries.filter((e) => e.isWeekendEstimate);
    return {
      saturday: sat,
      sunday: sun,
      // With a link to each photo she added, to show them in the app.
      entries: await Promise.all(
        shown.map(async (e) => ({
          ...e,
          photos: await Promise.all(
            (e.photoIds ?? []).map(async (id) => ({ id, url: await ctx.storage.getUrl(id) }))
          ),
        }))
      ),
    };
  },
});

/** Where the app may upload one photo for a weekend note. */
export const generatePhotoUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUserId(ctx);
    return ctx.storage.generateUploadUrl();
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
    const withWeekend = await weekendInOverview(ctx, userId);
    for (const e of entries) {
      if (e.isWeekendEstimate && !withWeekend) continue;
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
  args: { ...entryArgs, isWeekendEstimate: v.optional(v.boolean()) },
  handler: async (ctx, { date, moment, group, isRedMeat, productId, grams, isWeekendEstimate }) => {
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
      isWeekendEstimate: weekendFlag(isWeekendEstimate, date),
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
      isWeekendEstimate: keepWeekendFlag(entry, date),
    });
  },
});

const customEntryArgs = {
  date: v.string(),
  moment: foodMoment,
  group: foodGroup,
  isRedMeat: v.boolean(),
  name: v.string(),
  grams: v.number(),
  /** The amount (grams) is estimated, not weighed: "ca. 150 g". */
  estimated: v.boolean(),
  /** false = only name and amount are known; values get filled in later. */
  valuesKnown: v.boolean(),
  ...nutrientFields,
};

function customEntryFields(
  a: {
  date: string;
  moment: Doc<"foodEntries">["moment"];
  group: NonNullable<Doc<"foodEntries">["group"]>;
  isRedMeat: boolean;
  name: string;
  grams: number;
    estimated: boolean;
    valuesKnown: boolean;
  } & Nutrients,
  /** A weekend note ("halve pizza") whose values aren't known yet may come
   * without an amount (0): Claude estimates both through the connector. */
  weekendNote = false
) {
  checkDate(a.date);
  const name = a.name.trim();
  if (!name) throw new Error("Give it a name.");
  const noAmountYet = weekendNote && !a.valuesKnown && a.grams === 0;
  if (!noAmountYet && (!(a.grams > 0) || a.grams > 5000)) throw new Error("Enter an amount greater than 0.");
  const values = a.valuesKnown ? cleanNutrients(a) : cleanNutrients({ kcal: 0, fat: 0, saturatedFat: 0, carbs: 0, sugar: 0, protein: 0 });
  return {
    date: a.date,
    moment: a.moment,
    group: a.group,
    isRedMeat: a.group === "meat" && a.isRedMeat,
    productName: name.slice(0, 120),
    grams: a.grams,
    ...values,
    estimated: a.estimated || undefined,
    valuesMissing: a.valuesKnown ? undefined : true,
  };
}

/** Something that isn't in the product list (e.g. a burger on the weekend):
 * name and amount, plus the values if they're known. */
export const addCustomEntry = mutation({
  args: {
    ...customEntryArgs,
    isWeekendEstimate: v.optional(v.boolean()),
    photoIds: v.optional(v.array(v.id("_storage"))),
  },
  handler: async (ctx, { isWeekendEstimate, photoIds, ...args }) => {
    const userId = await requireUserId(ctx);
    const weekend = weekendFlag(isWeekendEstimate, args.date);
    return ctx.db.insert("foodEntries", {
      userId,
      ...customEntryFields(args, weekend === true),
      isWeekendEstimate: weekend,
      photoIds: await checkedPhotos(ctx, photoIds, weekend === true),
      createdAt: Date.now(),
    });
  },
});

/** Edit a typed-in entry, e.g. to fill in values that were missing. The
 * entry is detached from any product, since its values are now its own. */
export const updateCustomEntry = mutation({
  // photoIds left out = the photos stay as they are.
  args: { id: v.id("foodEntries"), ...customEntryArgs, photoIds: v.optional(v.array(v.id("_storage"))) },
  handler: async (ctx, { id, photoIds, ...args }) => {
    const userId = await requireUserId(ctx);
    const entry = await ctx.db.get(id);
    if (!entry || entry.userId !== userId) throw new Error("Entry not found");
    const weekend = keepWeekendFlag(entry, args.date);
    const had = entry.photoIds ?? [];
    const photos = photoIds === undefined ? entry.photoIds : await checkedPhotos(ctx, photoIds, weekend === true, had);
    await dropPhotos(
      ctx,
      had.filter((p) => !(photos ?? []).includes(p))
    );
    await ctx.db.replace(id, {
      userId,
      ...customEntryFields(args, weekend === true),
      isWeekendEstimate: weekend,
      photoIds: photos,
      legacyId: entry.legacyId,
      createdAt: entry.createdAt,
    });
  },
});

export const deleteEntry = mutation({
  args: { id: v.id("foodEntries") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx);
    const entry = await ctx.db.get(id);
    if (!entry || entry.userId !== userId) throw new Error("Entry not found");
    await dropPhotos(ctx, entry.photoIds);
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

// --------------------------------------------------------------- settings

export const getSettings = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    return { weekendInOverview: userId ? await weekendInOverview(ctx, userId) : false };
  },
});

/** Count the weekend estimates in the day overview, the dietitian's day
 * view and "Vandaag gegeten" on home, or keep them apart. */
export const setWeekendInOverview = mutation({
  args: { value: v.boolean() },
  handler: async (ctx, { value }) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db
      .query("foodSettings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (existing) await ctx.db.patch(existing._id, { weekendInOverview: value });
    else await ctx.db.insert("foodSettings", { userId, weekendInOverview: value });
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

// ---------------------------------------------------------------- search

const SEARCH_CAP = 200;

/** Every past diary entry whose product name matches the search words
 * (e.g. "bami"), newest first. Uses the full-text index, so it searches the
 * whole diary rather than only recent days. */
export const searchEntries = query({
  args: { text: v.string(), moment: v.optional(foodMoment) },
  handler: async (ctx, { text, moment }) => {
    const userId = await getAuthUserId(ctx);
    const q = text.trim();
    if (!userId || q.length < 2) return [];
    const hits = await ctx.db
      .query("foodEntries")
      .withSearchIndex("search_productName", (s) => s.search("productName", q).eq("userId", userId))
      .take(SEARCH_CAP);
    return hits
      .filter((e) => !moment || e.moment === moment)
      .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
  },
});

// ---------------------------------------------------------------- recipes

const RECIPE_CAP = 300;
const RECIPE_ITEM_CAP = 50;

const recipeItem = v.object({
  productId: v.optional(v.id("foodProducts")),
  productName: v.string(),
  grams: v.number(),
  group: v.optional(foodGroup),
  isRedMeat: v.boolean(),
  ...nutrientFields,
});

export const listRecipes = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("recipes")
      .withIndex("by_user_nameLower", (q) => q.eq("userId", userId))
      .take(RECIPE_CAP);
  },
});

async function ownRecipe(ctx: MutationCtx, userId: Id<"users">, id: Id<"recipes">) {
  const recipe = await ctx.db.get(id);
  if (!recipe || recipe.userId !== userId) throw new Error("Recipe not found");
  return recipe;
}

/** Creates a recipe, or replaces an existing one when `id` is given. */
export const saveRecipe = mutation({
  args: {
    id: v.optional(v.id("recipes")),
    name: v.string(),
    servings: v.number(),
    items: v.array(recipeItem),
  },
  handler: async (ctx, { id, name, servings, items }) => {
    const userId = await requireUserId(ctx);
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Give the recipe a name.");
    if (!(servings > 0) || servings > 50) throw new Error("Servings must be between 1 and 50.");
    if (items.length === 0) throw new Error("Add at least one ingredient.");
    if (items.length > RECIPE_ITEM_CAP) throw new Error(`At most ${RECIPE_ITEM_CAP} ingredients.`);
    const cleanItems = items.map((it) => {
      if (!(it.grams > 0)) throw new Error("Every ingredient needs an amount greater than 0.");
      const { productId, productName, grams, group, isRedMeat, ...per100 } = it;
      return {
        productId,
        productName: productName.trim() || "Onbekend product",
        grams: Math.round(grams * 100) / 100,
        group,
        isRedMeat: group === "meat" && isRedMeat,
        ...cleanNutrients(per100),
      };
    });
    for (const it of cleanItems) {
      if (it.productId) await ownProduct(ctx, userId, it.productId);
    }
    const now = Date.now();
    const fields = {
      name: trimmed,
      nameLower: trimmed.toLowerCase(),
      servings,
      items: cleanItems,
      updatedAt: now,
    };
    if (id) {
      await ownRecipe(ctx, userId, id);
      await ctx.db.patch(id, fields);
      return id;
    }
    return ctx.db.insert("recipes", { userId, ...fields, createdAt: now });
  },
});

export const deleteRecipe = mutation({
  args: { id: v.id("recipes") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx);
    await ownRecipe(ctx, userId, id);
    await ctx.db.delete(id);
  },
});

/** Adds a recipe to the diary as one entry per ingredient. `factor` is the
 * part of the whole recipe that was eaten (e.g. 1 serving of a 2-serving
 * recipe is 0.5). Values come from the product as it is now, or from the
 * recipe's own copy if the product was deleted. Unknown categories count
 * as "other" so they still show up for the dietitian. */
export const addRecipeToDiary = mutation({
  args: {
    id: v.id("recipes"),
    date: v.string(),
    moment: foodMoment,
    factor: v.number(),
    isWeekendEstimate: v.optional(v.boolean()),
  },
  handler: async (ctx, { id, date, moment, factor, isWeekendEstimate }) => {
    const userId = await requireUserId(ctx);
    checkDate(date);
    const weekend = weekendFlag(isWeekendEstimate, date);
    if (!(factor > 0) || factor > 20) throw new Error("Invalid amount.");
    const recipe = await ownRecipe(ctx, userId, id);
    const now = Date.now();
    let added = 0;
    for (const it of recipe.items) {
      const grams = Math.round(it.grams * factor * 100) / 100;
      if (!(grams > 0)) continue;
      const product = it.productId ? await ctx.db.get(it.productId) : null;
      const live = product && product.userId === userId ? product : null;
      const group = it.group ?? "other";
      await ctx.db.insert("foodEntries", {
        userId,
        date,
        moment,
        group,
        isRedMeat: group === "meat" && it.isRedMeat,
        productId: live?._id,
        productName: live?.name ?? it.productName,
        grams,
        ...scaleNutrients(nutrientsOf(live ?? it), grams),
        isWeekendEstimate: weekend,
        createdAt: now + added,
      });
      added++;
    }
    await ctx.db.patch(id, { lastUsedDate: date });
    return added;
  },
});
