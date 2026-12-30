"use client";

import type { Id } from "@/convex/_generated/dataModel";
import type { DraftExercise } from "@/shared/ui/SetBlock";

const STORAGE_KEY = "activeWorkoutDraft:v1";

export type StrengthWorkoutDraft = {
  kind: "strength";
  routineId?: Id<"routines">;
  routineName?: string;
  startTs: number;
  exercises: DraftExercise[];
  notes: string;
  /** Last time something was typed, ticked or tapped in the workout. */
  lastActiveTs?: number;
  /** Set when this continues a saved session ("Verder met training"). */
  resume?: ResumeOf;
};

/** The saved session a workout continues: its id, its real start and the
 * warm-up of its first part. */
export type ResumeOf = { sessionId: Id<"sessions">; ts: number; warmupSec?: number };

/** A workout with no activity for this long stops by itself (Martina:
 * "als ik vergeet een workout te stoppen … automatisch stopt"; first 15
 * min, since 30 dec 2026 25 min because 15 was too soon). */
export const IDLE_LIMIT_MIN = 25;
export const IDLE_LIMIT_MS = IDLE_LIMIT_MIN * 60 * 1000;

/** When the workout was last used. Drafts saved before this was tracked
 * get at most an hour after the start, so a forgotten workout doesn't
 * count as a day-long session. */
export function lastActivityOf(draft: StrengthWorkoutDraft, now = Date.now()): number {
  return draft.lastActiveTs ?? draft.startTs + Math.min(now - draft.startTs, 60 * 60 * 1000);
}

/**
 * Backs up the in-progress strength workout to localStorage so it survives
 * a full app reload/relaunch (e.g. the PWA process getting killed
 * mid-workout), not just in-app navigation. `finishStrengthSession` is the
 * source of truth once a workout is actually saved — this is only a
 * recovery net for what hasn't been saved yet.
 */
export function saveWorkoutDraft(draft: StrengthWorkoutDraft) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Private browsing / quota errors: losing the backup is better than
    // crashing the workout screen over it.
  }
}

export function loadWorkoutDraft(): StrengthWorkoutDraft | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StrengthWorkoutDraft;
    return parsed.kind === "strength" ? parsed : null;
  } catch {
    return null;
  }
}

export function clearWorkoutDraft() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
