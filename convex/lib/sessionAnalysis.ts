import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { assistedCheck, type AssistedCheck } from "../../shared/lib/assisted";
import { isBetter, topSet, type TopSet } from "../../shared/lib/records";

/** How many of the user's most recent sessions record checks look at. */
export const ANALYSIS_SCAN_CAP = 300;

/** Which of the user's exercises are done with help: her own switches,
 * plus assisted chin-ups, pull-ups and dips by default. */
export async function assistedNames(ctx: QueryCtx, userId: Id<"users">): Promise<AssistedCheck> {
  const prefs = await ctx.db
    .query("exercisePrefs")
    .withIndex("by_user_name", (q) => q.eq("userId", userId))
    .take(1000);
  return assistedCheck(prefs);
}

/** The user's most recent strength sessions, oldest first. */
export async function recentStrengthSessions(ctx: QueryCtx, userId: Id<"users">) {
  const sessions = await ctx.db
    .query("sessions")
    .withIndex("by_user_ts", (q) => q.eq("userId", userId))
    .order("desc")
    .take(ANALYSIS_SCAN_CAP);
  return sessions.filter((s) => s.type === "strength" && s.exercises).reverse();
}

export type ExerciseResult = {
  name: string;
  assisted: boolean;
  top: TopSet;
  /** Best set of this exercise in any earlier session (null = first time). */
  bestBefore: TopSet | null;
  /** Beats every earlier set of this exercise. Never true the first time. */
  record: boolean;
  /** Top set the previous time (same routine if possible), for comparison. */
  previous: { top: TopSet; ts: number } | null;
};

export type SessionResult = {
  session: Doc<"sessions">;
  /** The previous session of the same routine, if any. */
  previousSessionTs: number | null;
  exercises: ExerciseResult[];
};

const routineKey = (s: Doc<"sessions">) => s.routineId ?? s.routineName ?? null;

/** Walks the sessions oldest → newest, tracking each exercise's best set
 * so far and its previous top set, and returns a result per session. */
export function analyzeSessions(sessionsAsc: Doc<"sessions">[], assisted: AssistedCheck): SessionResult[] {
  const bestSoFar = new Map<string, TopSet>();
  const lastByExercise = new Map<string, { top: TopSet; ts: number }>();
  const lastByRoutine = new Map<string, Doc<"sessions">>();
  const out: SessionResult[] = [];

  for (const session of sessionsAsc) {
    const key = routineKey(session);
    const prevSameRoutine = key ? lastByRoutine.get(key) ?? null : null;
    const results: ExerciseResult[] = [];
    const seen = new Set<string>();

    for (const ex of session.exercises ?? []) {
      if (ex.cardio || seen.has(ex.name)) continue;
      seen.add(ex.name);
      const isAssisted = assisted.has(ex.name);
      const top = topSet(ex.sets, isAssisted);
      if (!top) continue;

      let previous: { top: TopSet; ts: number } | null = null;
      const fromRoutine = prevSameRoutine?.exercises?.find((e) => e.name === ex.name);
      const routineTop = fromRoutine ? topSet(fromRoutine.sets, isAssisted) : null;
      if (prevSameRoutine && routineTop) previous = { top: routineTop, ts: prevSameRoutine.ts };
      else previous = lastByExercise.get(ex.name) ?? null;

      const bestBefore = bestSoFar.get(ex.name) ?? null;
      results.push({
        name: ex.name,
        assisted: isAssisted,
        top,
        bestBefore,
        record: bestBefore !== null && isBetter(top, bestBefore, isAssisted) && top.weight !== bestBefore.weight,
        previous,
      });
    }

    out.push({ session, previousSessionTs: prevSameRoutine?.ts ?? null, exercises: results });

    for (const r of results) {
      if (isBetter(r.top, bestSoFar.get(r.name) ?? null, r.assisted)) bestSoFar.set(r.name, r.top);
      lastByExercise.set(r.name, { top: r.top, ts: session.ts });
    }
    if (key) lastByRoutine.set(key, session);
  }
  return out;
}
