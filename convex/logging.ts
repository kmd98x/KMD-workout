import { getAuthUserId } from "@convex-dev/auth/server";
import { paginationOptsValidator } from "convex/server";
import { v, type Infer } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
import { requireUserId } from "./lib/auth";
import { analyzeSessions, assistedNames, recentStrengthSessions } from "./lib/sessionAnalysis";

const loggedSet = v.object({
  weight: v.optional(v.string()),
  reps: v.optional(v.string()),
  // Seconds, for exercises done on time (e.g. a wall sit of 30 s).
  sec: v.optional(v.string()),
  min: v.optional(v.string()),
  done: v.optional(v.boolean()),
  warmup: v.optional(v.boolean()),
});

const loggedExercise = v.object({
  name: v.string(),
  cardio: v.boolean(),
  // Sets are done on time (seconds) instead of repetitions.
  timed: v.optional(v.boolean()),
  sets: v.array(loggedSet),
  notes: v.optional(v.string()),
});

function hasValue(s: { weight?: string; reps?: string; sec?: string; min?: string }) {
  return Boolean(s.reps || s.weight || s.sec || s.min);
}

/** Defense in depth: the client already strips empty sets/exercises before
 * showing the summary screen, but the mutation re-strips too. */
function stripEmpty(exercises: Infer<typeof loggedExercise>[]) {
  return exercises
    .map((ex) => ({
      ...ex,
      sets: ex.sets.filter(hasValue),
      notes: ex.notes?.trim() || undefined,
    }))
    .filter((ex) => ex.sets.length > 0);
}

const UNFINISHED_EXERCISE_CAP = 60;
const UNFINISHED_SET_CAP = 60;

/** The not-yet-ticked part of a workout as it is stored: every exercise in
 * workout order (also ones with nothing left, so the order can be rebuilt),
 * or undefined when nothing is left to do. */
function keepUnfinished(exercises: Infer<typeof loggedExercise>[] | undefined) {
  if (!exercises) return undefined;
  const list = exercises.slice(0, UNFINISHED_EXERCISE_CAP).map((ex) => ({
    ...ex,
    sets: ex.sets.slice(0, UNFINISHED_SET_CAP).map((s) => ({ ...s, done: false })),
    notes: ex.notes?.trim() || undefined,
  }));
  return list.some((ex) => ex.sets.length > 0) ? list : undefined;
}

/** Upserts this user's `userStats` counter row. Called once per saved
 * session so `getTotalSessionsCount` never has to scan the sessions table. */
async function incrementSessionCount(ctx: MutationCtx, userId: Id<"users">) {
  const stats = await ctx.db
    .query("userStats")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (stats) {
    await ctx.db.patch(stats._id, { totalSessions: stats.totalSessions + 1 });
  } else {
    await ctx.db.insert("userStats", { userId, totalSessions: 1 });
  }
}

export const finishStrengthSession = mutation({
  args: {
    routineId: v.optional(v.id("routines")),
    routineName: v.optional(v.string()),
    exercises: v.array(loggedExercise),
    durationSec: v.number(),
    /** Seconds of warm-up at the start (see sessions.warmupSec). */
    warmupSec: v.optional(v.number()),
    notes: v.optional(v.string()),
    ts: v.number(),
    /** What wasn't ticked yet, when the workout stopped by itself. */
    unfinished: v.optional(v.array(loggedExercise)),
  },
  handler: async (ctx, { routineId, routineName, exercises, durationSec, warmupSec, notes, ts, unfinished }) => {
    const userId = await requireUserId(ctx);
    const cleaned = stripEmpty(exercises);
    if (cleaned.length === 0) throw new Error("Nothing to save.");
    const id = await ctx.db.insert("sessions", {
      userId,
      type: "strength",
      ts,
      durationSec,
      // Only a real split: some warm-up, and some training after it.
      warmupSec:
        warmupSec !== undefined && warmupSec > 0 && warmupSec < durationSec ? Math.round(warmupSec) : undefined,
      notes: notes?.trim() || undefined,
      routineId,
      routineName,
      exercises: cleaned,
      unfinished: keepUnfinished(unfinished),
    });
    await incrementSessionCount(ctx, userId);
    return id;
  },
});

export const finishCardioSession = mutation({
  args: {
    cardioType: v.string(),
    duration: v.number(),
    intensity: v.string(),
    notes: v.optional(v.string()),
    ts: v.number(),
  },
  handler: async (ctx, { cardioType, duration, intensity, notes, ts }) => {
    const userId = await requireUserId(ctx);
    const id = await ctx.db.insert("sessions", {
      userId,
      type: "cardio",
      ts,
      durationSec: duration * 60,
      notes: notes?.trim() || undefined,
      cardioType,
      duration,
      intensity,
    });
    await incrementSessionCount(ctx, userId);
    return id;
  },
});

/** Lets the post-finish summary screen persist a note added after the
 * session was already saved (Finish now saves immediately, before notes
 * are typed). */
export const updateSessionNotes = mutation({
  args: { id: v.id("sessions"), notes: v.string() },
  handler: async (ctx, { id, notes }) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(id);
    if (!session || session.userId !== userId) throw new Error("Session not found");
    await ctx.db.patch(id, { notes: notes.trim() || undefined });
  },
});

/** Lets the session detail screen edit a past strength workout's exercises
 * and note after the fact (e.g. fixing a typo'd weight). */
export const updateStrengthSession = mutation({
  args: {
    id: v.id("sessions"),
    exercises: v.array(loggedExercise),
    notes: v.optional(v.string()),
    /** Given: replaces what is still to do (empty = all done). */
    unfinished: v.optional(v.array(loggedExercise)),
    /** Given: the new total training time, after "Verder met training". */
    durationSec: v.optional(v.number()),
  },
  handler: async (ctx, { id, exercises, notes, unfinished, durationSec }) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(id);
    if (!session || session.userId !== userId) throw new Error("Session not found");
    if (session.type !== "strength") throw new Error("Not a strength session");
    const cleaned = stripEmpty(exercises);
    if (cleaned.length === 0) throw new Error("Workout needs at least one set.");
    const patch: Partial<typeof session> = { exercises: cleaned, notes: notes?.trim() || undefined };
    if (unfinished !== undefined) patch.unfinished = keepUnfinished(unfinished);
    if (durationSec !== undefined) {
      if (!(durationSec > 0) || durationSec > 24 * 3600) throw new Error("Ongeldige duur.");
      patch.durationSec = durationSec;
      if (session.warmupSec !== undefined && session.warmupSec >= durationSec) patch.warmupSec = undefined;
    }
    await ctx.db.patch(id, patch);
  },
});

/** Lets the session detail screen edit a past cardio session's type,
 * duration, intensity, and note after the fact. */
export const updateCardioSession = mutation({
  args: {
    id: v.id("sessions"),
    cardioType: v.string(),
    duration: v.number(),
    intensity: v.string(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { id, cardioType, duration, intensity, notes }) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(id);
    if (!session || session.userId !== userId) throw new Error("Session not found");
    if (session.type !== "cardio") throw new Error("Not a cardio session");
    await ctx.db.patch(id, {
      cardioType,
      duration,
      durationSec: duration * 60,
      intensity,
      notes: notes?.trim() || undefined,
    });
  },
});

/** Deletes a finished session from history and decrements the denormalized
 * `userStats` counter to match (see schema.ts — sessions are otherwise
 * insert/patch-only, so this is the one path that shrinks the count). */
export const deleteSession = mutation({
  args: { id: v.id("sessions") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(id);
    if (!session || session.userId !== userId) throw new Error("Session not found");
    await ctx.db.delete(id);

    const stats = await ctx.db
      .query("userStats")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (stats) {
      await ctx.db.patch(stats._id, {
        totalSessions: Math.max(0, stats.totalSessions - 1),
      });
    }
  },
});

export const getSession = query({
  args: { id: v.id("sessions") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const session = await ctx.db.get(id);
    if (!session || session.userId !== userId) return null;
    return session;
  },
});

/** Powers the routine detail trend chart: this routine's most recent
 * sessions, newest first, bounded so a routine logged for years doesn't
 * turn into an unbounded read.
 *
 * Matches strictly by `routineId` — never by name — so two routines that
 * happen to share a name are always fully independent: each has its own
 * id, its own sessions, and no cross-contamination. Sessions logged before
 * `routineId` existed are backfilled once via `backfillRoutineIds` below;
 * this query doesn't fall back to name matching for them. */
export const getRoutineSessions = query({
  args: { routineId: v.id("routines") },
  handler: async (ctx, { routineId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("sessions")
      .withIndex("by_user_routineId", (q) =>
        q.eq("userId", userId).eq("routineId", routineId)
      )
      .order("desc")
      .take(50);
  },
});

/** One-time migration: before `routineId` existed, a session's only link to
 * a routine was its `routineName` text, which is exactly what let two
 * different routines with the same name inherit each other's history. This
 * assigns each such legacy session to whichever of that user's same-named
 * routines already existed when the session was logged (the most recently
 * created one with `createdAt <= session.ts`), so the routine that was
 * actually around at the time keeps its real history — and a routine
 * created later, with the same name, gets none of it. Idempotent: already
 * backfilled sessions and sessions with no matching routine are skipped.
 * Run once from the CLI: `npx convex run logging:backfillRoutineIds`. */
export const backfillRoutineIds = internalMutation({
  args: {},
  handler: async (ctx) => {
    const [sessions, routines] = await Promise.all([
      ctx.db.query("sessions").collect(),
      ctx.db.query("routines").collect(),
    ]);
    const routinesByUser = new Map<Id<"users">, typeof routines>();
    for (const routine of routines) {
      const list = routinesByUser.get(routine.userId);
      if (list) list.push(routine);
      else routinesByUser.set(routine.userId, [routine]);
    }
    let updated = 0;
    for (const session of sessions) {
      if (session.routineId !== undefined || !session.routineName) continue;
      const owner = (routinesByUser.get(session.userId) ?? [])
        .filter((r) => r.name === session.routineName && r.createdAt <= session.ts)
        .sort((a, b) => b.createdAt - a.createdAt)[0];
      if (!owner) continue;
      await ctx.db.patch(session._id, { routineId: owner._id });
      updated++;
    }
    return { updated };
  },
});

/** Progress tab's session history list — newest first, paginated so a
 * long-time user's history doesn't turn into an unbounded read. */
export const listRecentSessions = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return { page: [], isDone: true, continueCursor: "" };
    }
    return ctx.db
      .query("sessions")
      .withIndex("by_user_ts", (q) => q.eq("userId", userId))
      .order("desc")
      .paginate(paginationOpts);
  },
});

/** Progress tab's "total sessions" stat tile — reads the denormalized
 * counter instead of scanning the sessions table (see `userStats`). */
export const getTotalSessionsCount = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return 0;
    const stats = await ctx.db
      .query("userStats")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    return stats?.totalSessions ?? 0;
  },
});

/** Light, week-bounded query for the Workout home screen's greeting card
 * (sessions-this-week count + which days have a session). */
export const getThisWeekSummary = query({
  args: { weekStartTs: v.number() },
  handler: async (ctx, { weekStartTs }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return { count: 0, days: [] as string[] };
    const weekEndTs = weekStartTs + 7 * 24 * 60 * 60 * 1000;
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_user_ts", (q) =>
        q.eq("userId", userId).gte("ts", weekStartTs).lt("ts", weekEndTs)
      )
      .collect();
    const days = sessions.map((s) => {
      const d = new Date(s.ts);
      return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    });
    return { count: sessions.length, days };
  },
});

/** Bounded to a calendar month instead of a week — powers the Workout home
 * screen's month overview. Unlike `getThisWeekSummary`, both ends of the
 * range come from the client rather than being derived from `monthStartTs`
 * on the server: Convex functions run in UTC, so reconstructing a `Date`
 * from a client-local timestamp and calling `.getFullYear()`/`.getMonth()`
 * here would re-read it in the wrong timezone (e.g. "midnight on the 1st"
 * in CEST lands on "10pm on the 30th" in UTC). Same reasoning applies to
 * each session's day: return the raw timestamps and let the client turn
 * them into day keys with its own local clock, the same one it uses to
 * label the calendar cells. */
export const getMonthSummary = query({
  args: { monthStartTs: v.number(), monthEndTs: v.number() },
  handler: async (ctx, { monthStartTs, monthEndTs }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return { count: 0, sessionTs: [] as number[] };
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_user_ts", (q) =>
        q.eq("userId", userId).gte("ts", monthStartTs).lt("ts", monthEndTs)
      )
      .collect();
    return { count: sessions.length, sessionTs: sessions.map((s) => s.ts) };
  },
});

const topSetV = v.object({ weight: v.number(), reps: v.number() });
const exerciseResultV = v.object({
  name: v.string(),
  assisted: v.boolean(),
  top: topSetV,
  bestBefore: v.union(topSetV, v.null()),
  record: v.boolean(),
  previous: v.union(v.object({ top: topSetV, ts: v.number() }), v.null()),
});

/** The summary after a workout: per exercise the heaviest working set,
 * whether it beat every earlier set (a record), and the same exercise's
 * heaviest set last time — the previous session of the same routine when
 * there is one. */
export const getSessionReport = query({
  args: { id: v.id("sessions") },
  returns: v.union(
    v.null(),
    v.object({ previousSessionTs: v.union(v.number(), v.null()), exercises: v.array(exerciseResultV) })
  ),
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const session = await ctx.db.get(id);
    if (!session || session.userId !== userId || session.type !== "strength") return null;
    const [sessions, assisted] = await Promise.all([
      recentStrengthSessions(ctx, userId),
      assistedNames(ctx, userId),
    ]);
    const upTo = sessions.filter((s) => s.ts <= session.ts || s._id === session._id);
    const result = analyzeSessions(upTo, assisted).find((r) => r.session._id === id);
    if (!result) return null;
    return { previousSessionTs: result.previousSessionTs, exercises: result.exercises };
  },
});

/** "Stronger than last week" on the Progress overview: every exercise in
 * this week's sessions that went up compared with the time before (more
 * weight, or the same weight for more reps), newest first, plus how many
 * all-time records were set this week. */
export const getWeekHighlights = query({
  args: { weekStartTs: v.number() },
  returns: v.object({
    records: v.number(),
    items: v.array(
      v.object({
        name: v.string(),
        ts: v.number(),
        sessionId: v.id("sessions"),
        assisted: v.boolean(),
        top: topSetV,
        previous: topSetV,
        record: v.boolean(),
      })
    ),
  }),
  handler: async (ctx, { weekStartTs }) => {
    const empty = { records: 0, items: [] };
    const userId = await getAuthUserId(ctx);
    if (!userId) return empty;
    const weekEndTs = weekStartTs + 7 * 24 * 60 * 60 * 1000;
    const [sessions, assisted] = await Promise.all([
      recentStrengthSessions(ctx, userId),
      assistedNames(ctx, userId),
    ]);
    const thisWeek = analyzeSessions(sessions, assisted).filter(
      (r) => r.session.ts >= weekStartTs && r.session.ts < weekEndTs
    );
    let records = 0;
    const items = [];
    for (const r of thisWeek) {
      for (const ex of r.exercises) {
        if (ex.record) records++;
        if (!ex.previous) continue;
        const p = ex.previous.top;
        const heavier = ex.assisted ? ex.top.weight < p.weight : ex.top.weight > p.weight;
        const moreReps = ex.top.weight === p.weight && ex.top.reps > p.reps;
        if (!heavier && !moreReps) continue;
        items.push({
          name: ex.name,
          ts: r.session.ts,
          sessionId: r.session._id,
          assisted: ex.assisted,
          top: ex.top,
          previous: p,
          record: ex.record,
        });
      }
    }
    items.sort((a, b) => Number(b.record) - Number(a.record) || b.ts - a.ts);
    return { records, items: items.slice(0, 12) };
  },
});
