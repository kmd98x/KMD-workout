import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { requireUserId } from "./lib/auth";

/** Every measurable field, with sane bounds so a typo (e.g. 647 instead of
 * 64,7) is refused instead of silently ruining the charts. */
const FIELD_BOUNDS = {
  weight: [20, 400],
  bust: [30, 250],
  waist: [30, 250],
  hips: [30, 250],
  glutes: [30, 250],
  leftThigh: [20, 150],
  rightThigh: [20, 150],
  leftUpperArm: [10, 100],
  rightUpperArm: [10, 100],
  bodyFat: [2, 75],
  muscleMass: [5, 120],
  water: [20, 80],
  bodyAge: [10, 110],
} as const;

type FieldKey = keyof typeof FIELD_BOUNDS;
const FIELD_KEYS = Object.keys(FIELD_BOUNDS) as FieldKey[];

const fieldArgs = {
  weight: v.optional(v.number()),
  bust: v.optional(v.number()),
  waist: v.optional(v.number()),
  hips: v.optional(v.number()),
  glutes: v.optional(v.number()),
  leftThigh: v.optional(v.number()),
  rightThigh: v.optional(v.number()),
  leftUpperArm: v.optional(v.number()),
  rightUpperArm: v.optional(v.number()),
  bodyFat: v.optional(v.number()),
  muscleMass: v.optional(v.number()),
  water: v.optional(v.number()),
  bodyAge: v.optional(v.number()),
} satisfies Record<FieldKey, unknown>;

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("measurements")
      .withIndex("by_user_ts", (q) => q.eq("userId", userId))
      .order("desc")
      .take(365);
  },
});

function cleanFields(input: Partial<Record<FieldKey, number>>) {
  const out: Partial<Record<FieldKey, number>> = {};
  for (const k of FIELD_KEYS) {
    const value = input[k];
    if (value === undefined) continue;
    const [min, max] = FIELD_BOUNDS[k];
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new Error(`Invalid value for ${k}.`);
    }
    out[k] = Math.round(value * 10) / 10;
  }
  return out;
}

/** Saves one day's measurement. Fields left out are kept as they were
 * (partial update), so a quick weigh-in never wipes tape measurements. */
export const upsert = mutation({
  args: { ts: v.number(), ...fieldArgs },
  handler: async (ctx, { ts, ...fields }) => {
    const userId = await requireUserId(ctx);
    const patch = cleanFields(fields);
    if (Object.keys(patch).length === 0) {
      throw new Error("Fill in at least one measurement.");
    }

    const existing = await ctx.db
      .query("measurements")
      .withIndex("by_user_ts", (q) => q.eq("userId", userId).eq("ts", ts))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, patch);
      return existing._id;
    }
    return ctx.db.insert("measurements", { userId, ts, ...patch });
  },
});

/** Saves the whole measurement form for one day: whatever is filled in
 * replaces what was stored for that day, and fields left empty are
 * removed. Moving a measurement to another date (`previousTs`) moves it. */
export const saveDay = mutation({
  args: { ts: v.number(), previousTs: v.optional(v.number()), ...fieldArgs },
  handler: async (ctx, { ts, previousTs, ...fields }) => {
    const userId = await requireUserId(ctx);
    const clean = cleanFields(fields);
    if (Object.keys(clean).length === 0) {
      throw new Error("Fill in at least one measurement.");
    }
    const byTs = (t: number) =>
      ctx.db
        .query("measurements")
        .withIndex("by_user_ts", (q) => q.eq("userId", userId).eq("ts", t))
        .unique();

    if (previousTs !== undefined && previousTs !== ts) {
      const old = await byTs(previousTs);
      if (old) await ctx.db.delete(old._id);
    }
    const existing = await byTs(ts);
    const doc: Omit<Doc<"measurements">, "_id" | "_creationTime"> = { userId, ts, ...clean };
    if (existing) {
      await ctx.db.replace(existing._id, doc);
      return existing._id;
    }
    return ctx.db.insert("measurements", doc);
  },
});

export const remove = mutation({
  args: { id: v.id("measurements") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx);
    const row = await ctx.db.get(id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(id);
  },
});
