"use client";

import { useEffect, useRef } from "react";
import { useActiveWorkout } from "../context/ActiveWorkoutContext";
import { IDLE_LIMIT_MS, lastActivityOf, loadWorkoutDraft } from "../lib/workoutDraft";
import { ActiveStrengthScreen } from "./ActiveStrengthScreen";

/**
 * Resumes an in-progress strength workout backed up to localStorage, if the
 * app reloaded/relaunched before it was finished (e.g. the PWA process got
 * killed mid-workout, wiping the in-memory ActiveWorkoutProvider state).
 * Mounted once alongside ActiveWorkoutProvider; renders nothing itself.
 */
export function WorkoutDraftRestorer() {
  const { start } = useActiveWorkout();
  const restored = useRef(false);

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const draft = loadWorkoutDraft();
    if (!draft) return;
    const lastActive = lastActivityOf(draft);
    // A workout left alone for IDLE_LIMIT_MIN+ minutes stops itself right away
    // (see ActiveStrengthScreen); keep it as the small bar meanwhile instead
    // of opening the full screen.
    const idle = Date.now() - lastActive >= IDLE_LIMIT_MS;
    start(
      { title: draft.routineName ?? "Training", startTs: draft.startTs },
      <ActiveStrengthScreen
        routineId={draft.routineId}
        routineName={draft.routineName}
        startTs={draft.startTs}
        initialExercises={draft.exercises}
        initialNotes={draft.notes}
        initialLastActiveTs={lastActive}
        resume={draft.resume}
      />,
      { minimized: idle }
    );
    // Runs once on mount to check for a leftover draft; `start` is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
