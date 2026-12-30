"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ExerciseDetailTabs } from "@/features/exercises/components/ExerciseDetailTabs";
import { ExercisePickerSheet } from "@/features/exercises/components/ExercisePickerSheet";
import { MusclePanel } from "@/features/exercises/components/MusclePanel";
import { useExerciseHistory } from "@/features/exercises/hooks/useExerciseHistory";
import { formatDuration } from "@/shared/lib/date";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { ChevronDownIcon } from "@/shared/ui/icons";
import { SetBlock, type DraftExercise, type DraftSet } from "@/shared/ui/SetBlock";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { useActiveWorkout } from "../context/ActiveWorkoutContext";
import {
  IDLE_LIMIT_MIN,
  IDLE_LIMIT_MS,
  clearWorkoutDraft,
  saveWorkoutDraft,
  type ResumeOf,
} from "../lib/workoutDraft";
import { blankSet, timedByDefault } from "@/features/exercises/library/timed";
import { warmupSecOf, withoutTickTimes } from "../lib/warmup";
import { splitDone } from "../lib/unfinished";
import { WorkoutClock } from "./WorkoutClock";
import { WorkoutSummaryScreen } from "./WorkoutSummaryScreen";
import { computeSessionVolume } from "@/shared/lib/volume";
import { useVolumeOptions } from "../lib/useVolumeOptions";
import { exerciseNumbers } from "@/shared/lib/exerciseNumber";

function hasValue(s: DraftSet): boolean {
  return Boolean(s.reps || s.weight || s.sec || s.min);
}

/** A checked-off set (so it's meant to be done) that's still missing its
 * weight or rep count (or, for an exercise done on time, its seconds) — a checked box with half-typed data is more likely a
 * stray tap than an intentional bodyweight/no-load set, so this is flagged
 * regardless of how many other sets are checked. Cardio sets have no
 * weight/reps concept, and warm-ups aren't always logged with exact
 * numbers, so neither is held to this. */
function hasIncompleteData(ex: DraftExercise, s: DraftSet): boolean {
  return hasValue(s) && Boolean(s.done) && !ex.cardio && !s.warmup && (ex.timed ? !s.sec : !s.reps || !s.weight);
}

export function ActiveStrengthScreen({
  initialExercises,
  initialNotes,
  routineId,
  routineName,
  startTs,
  initialLastActiveTs,
  resume,
}: {
  initialExercises: DraftExercise[];
  /** "Verder met training": this continues a saved session that stopped by
   * itself. Finishing updates that session, and its time adds up (startTs
   * is then set back by the time already trained). */
  resume?: ResumeOf;
  /** Last activity of a restored draft; a fresh workout starts "active now". */
  initialLastActiveTs?: number;
  /** Prefills the notes field when resuming a workout draft restored from
   * localStorage after a full reload; omitted on a fresh start. */
  initialNotes?: string;
  routineId?: Id<"routines">;
  routineName?: string;
  /** Generated once by the caller when it starts this workout via
   * `useActiveWorkout().start()`, so the mini-bar's timer and this screen's
   * timer read from the same source instead of drifting apart. */
  startTs: number;
}) {
  const { push, pop } = useSheet();
  const { minimize, end, notify } = useActiveWorkout();
  const { isAuthenticated } = useConvexAuth();
  const finishStrengthSession = useMutation(api.logging.finishStrengthSession);
  const updateSessionNotes = useMutation(api.logging.updateSessionNotes);
  const updateStrengthSession = useMutation(api.logging.updateStrengthSession);
  const customExercises = useQuery(api.exercises.listCustomExercises) ?? [];
  const volumeOptions = useVolumeOptions();

  const [exercises, setExercises] = useState<DraftExercise[]>(initialExercises);
  const [phase, setPhase] = useState<"log" | "summary">("log");
  const [notes, setNotes] = useState(initialNotes ?? "");
  const [sessionId, setSessionId] = useState<Id<"sessions"> | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [finishing, setFinishing] = useState(false);
  // Snapshotted once at "Finish" so the summary's displayed duration and the
  // saved duration always match, instead of drifting if the user lingers.
  const [finishedDurationSec, setFinishedDurationSec] = useState(0);
  const [finishedWarmupSec, setFinishedWarmupSec] = useState<number | undefined>(undefined);

  // Back up the in-progress workout to localStorage as it changes, so a
  // full reload/relaunch (e.g. the PWA getting killed mid-workout) doesn't
  // silently wipe unsaved sets — only in-memory React state did before.
  // Last time anything happened in this workout (typing, ticking a set,
  // tapping). After IDLE_LIMIT_MS without activity the workout stops itself.
  // (A continued workout passes "now": its startTs lies in the past.)
  const lastActive = useRef(initialLastActiveTs ?? startTs);
  const snapshot = useRef<string | null>(null);
  useEffect(() => {
    if (phase !== "log") return;
    // A real change to the sets or notes is activity; showing a restored
    // draft again (or React running this twice) is not.
    const snap = JSON.stringify([exercises, notes]);
    if (snapshot.current !== null && snapshot.current !== snap) lastActive.current = Date.now();
    snapshot.current = snap;
    saveWorkoutDraft({
      kind: "strength",
      routineId,
      routineName,
      startTs,
      exercises,
      notes,
      lastActiveTs: lastActive.current,
      resume,
    });
  }, [phase, routineId, routineName, startTs, exercises, notes, resume]);

  // Taps and scrolls in the workout count as activity too (stored at most
  // every 30 s).
  function markActive() {
    const now = Date.now();
    if (now - lastActive.current < 30_000) return;
    lastActive.current = now;
    if (phase === "log") {
      saveWorkoutDraft({ kind: "strength", routineId, routineName, startTs, exercises, notes, lastActiveTs: now, resume });
    }
  }

  // Forgotten workout: stop it after IDLE_LIMIT_MIN minutes without
  // activity. Ticked sets are saved with the time up to the last activity,
  // and the rest is kept with the session for "Verder met training".
  // Nothing ticked means nothing is saved.
  const autoStopping = useRef(false);
  const autoStop = useCallback(async () => {
    if (autoStopping.current) return;
    autoStopping.current = true;
    const { done, open } = splitDone(exercises);
    const durationSec = Math.max(60, (lastActive.current - startTs) / 1000);
    try {
      if (done.length > 0) {
        if (resume) {
          await updateStrengthSession({
            id: resume.sessionId,
            exercises: withoutTickTimes(done),
            unfinished: withoutTickTimes(open),
            durationSec,
            notes,
          });
        } else {
          const id = await finishStrengthSession({
            routineId,
            routineName,
            exercises: withoutTickTimes(done),
            unfinished: withoutTickTimes(open),
            durationSec,
            warmupSec: warmupSecOf(exercises, startTs, lastActive.current),
            ts: startTs,
          });
          if (notes.trim()) await updateSessionNotes({ id, notes });
        }
        notify(
          `Je training is vanzelf afgerond na ${IDLE_LIMIT_MIN} minuten zonder activiteit. Je afgevinkte sets zijn opgeslagen. Ga je verder? Open de training bij Prestaties en tik op Verder met training.`
        );
      } else {
        notify(`Je training is vanzelf gestopt na ${IDLE_LIMIT_MIN} minuten zonder activiteit. Er was niets afgevinkt, dus er is niets opgeslagen.`);
      }
      clearWorkoutDraft();
      end();
    } catch {
      // Not saved (offline?): keep the workout so nothing is lost; try
      // again at the next check.
      autoStopping.current = false;
    }
  }, [
    exercises,
    finishStrengthSession,
    updateStrengthSession,
    routineId,
    routineName,
    startTs,
    notes,
    updateSessionNotes,
    notify,
    end,
    resume,
  ]);

  useEffect(() => {
    if (phase !== "log" || finishing || !isAuthenticated) return;
    const check = () => {
      if (Date.now() - lastActive.current >= IDLE_LIMIT_MS) void autoStop();
    };
    check();
    const t = setInterval(check, 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [phase, finishing, isAuthenticated, autoStop]);

  function updateExercise(i: number, next: DraftExercise) {
    setExercises((exs) => exs.map((ex, idx) => (idx === i ? next : ex)));
  }
  function removeExercise(i: number) {
    setExercises((exs) => exs.filter((_, idx) => idx !== i));
  }
  function openPicker() {
    push(
      "exercise-picker",
      <ExercisePickerSheet
        onPick={({ name, cardio }) => {
          const timed = !cardio && timedByDefault(name);
          const sets: DraftSet[] = [blankSet(cardio, timed, true)];
          setExercises((exs) => [...exs, { name, cardio, ...(timed ? { timed } : {}), sets }]);
        }}
      />
    );
  }

  async function proceedFinish(current: DraftExercise[]) {
    const cleaned = current
      .map((ex) => ({ ...ex, sets: ex.sets.filter(hasValue) }))
      .filter((ex) => ex.sets.length > 0);
    if (cleaned.length === 0) {
      clearWorkoutDraft();
      end();
      return;
    }
    const endTs = Date.now();
    const durationSec = (endTs - startTs) / 1000;
    // From the whole list (unticked rows included), so the warm-up block is
    // the same one the clock at the top used.
    // A continued workout keeps the warm-up of its first part.
    const warmupSec = resume ? resume.warmupSec : warmupSecOf(current, startTs, endTs);
    setFinishing(true);
    let id: Id<"sessions">;
    if (resume) {
      await updateStrengthSession({
        id: resume.sessionId,
        exercises: withoutTickTimes(cleaned),
        unfinished: [],
        durationSec,
        notes,
      });
      id = resume.sessionId;
    } else {
      id = await finishStrengthSession({
        routineId,
        routineName,
        exercises: withoutTickTimes(cleaned),
        durationSec,
        warmupSec,
        ts: startTs,
      });
    }
    clearWorkoutDraft();
    setExercises(cleaned);
    setFinishedDurationSec(durationSec);
    setFinishedWarmupSec(warmupSec);
    setSessionId(id);
    setFinishing(false);
    setPhase("summary");
  }

  function handleFinish() {
    if (finishing) return;
    // Warn whenever any set across the whole workout is left unchecked, so a
    // routine can't be finished with sets silently skipped.
    const realSets = exercises.flatMap((ex) => ex.sets.filter(hasValue).map((s) => ({ ex, s })));
    const anyUnchecked = realSets.some(({ s }) => !s.done);
    const anyIncompleteData = realSets.some(({ ex, s }) => hasIncompleteData(ex, s));
    const incomplete = anyUnchecked || anyIncompleteData;
    if (incomplete) {
      setConfirmFinish(true);
      return;
    }
    proceedFinish(exercises);
  }

  function commitNotes() {
    if (sessionId) updateSessionNotes({ id: sessionId, notes });
  }

  if (phase === "summary") {
    // Assisted exercises count body weight minus the help (shared/lib/volume).
    const volume = computeSessionVolume(exercises, volumeOptions.at(startTs));
    let setCount = 0;
    exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        if (s.warmup) return;
        if (ex.cardio) {
          if ((Number(s.min) || 0) > 0) setCount++;
        } else if (ex.timed) {
          if ((Number(s.sec) || 0) > 0) setCount++;
        } else {
          const reps = Number(s.reps) || 0;
          if (reps > 0) setCount++;
        }
      });
    });

    return (
      <WorkoutSummaryScreen
        sessionId={sessionId}
        title={routineName ?? "Training"}
        startTs={resume?.ts ?? startTs}
        durationSec={finishedDurationSec}
        warmupSec={finishedWarmupSec}
        volume={volume}
        workingSets={setCount}
        notes={notes}
        onNotesChange={setNotes}
        onNotesBlur={commitNotes}
        onDone={end}
      />
    );
  }

  // Real exercises 1, 2, 3 …; warm-up-only ones get "W".
  const numbers = exerciseNumbers(exercises);

  return (
    <div className="p-4" onPointerDown={markActive} onKeyDown={markActive}>
      {/* Title, buttons and the running time stay pinned at the top while
          you scroll through the exercises. */}
      <div className="sticky top-0 z-20 -mx-4 -mt-4 bg-bg px-4 pt-4 pb-3 shadow-[0_10px_14px_-12px_rgba(0,0,0,0.7)]">
        <SheetHeader
          title={routineName ?? "Training"}
          onClose={end}
          right={
            <>
              <button
                type="button"
                onClick={minimize}
                aria-label="Training minimaliseren"
                title="Minimaliseren"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-ink"
              >
                <ChevronDownIcon />
              </button>
              <button
                type="button"
                onClick={handleFinish}
                disabled={finishing}
                className="ml-1.5 text-[15px] font-semibold text-blue disabled:opacity-50"
              >
                Afronden
              </button>
            </>
          }
        />
        <WorkoutClock startTs={startTs} exercises={exercises} />
      </div>
      <div className="h-4" />

      {exercises.length === 0 && (
        <div className="py-8 text-center text-[14px] text-muted-2">
          <span className="mb-1.5 block text-lg font-semibold text-muted">
            Nog geen oefeningen.
          </span>
          Voeg er een toe om te beginnen.
        </div>
      )}

      {exercises.map((ex, i) => (
        <LoggingSetBlock
          key={i}
          number={numbers[i]}
          exercise={ex}
          skipSessionId={resume?.sessionId}
          onChange={(next) => updateExercise(i, next)}
          onRemove={() => removeExercise(i)}
          onOpenDetail={() =>
            push("exercise-detail", <ExerciseDetailTabs name={ex.name} onBack={pop} />)
          }
        />
      ))}

      <button
        type="button"
        onClick={openPicker}
        className="w-full rounded-[6px] bg-surface py-4 text-[15.5px] font-semibold text-blue"
      >
        + Oefening toevoegen
      </button>

      <ConfirmDialog
        open={confirmFinish}
        message="Niet alle sets zijn afgevinkt, of er mist een gewicht of aantal reps. Toch afronden?"
        onCancel={() => setConfirmFinish(false)}
        onConfirm={() => {
          setConfirmFinish(false);
          proceedFinish(exercises);
        }}
      />
    </div>
  );
}

/** Wraps SetBlock with its own bounded exercise-history subscription, so
 * "last time" data loads per exercise without breaking rules-of-hooks when
 * exercises are added/removed from the list above. */
function LoggingSetBlock({
  number,
  exercise,
  skipSessionId,
  onChange,
  onRemove,
  onOpenDetail,
}: {
  number: number | null;
  exercise: DraftExercise;
  /** When continuing a saved workout: "last time" is the one before it. */
  skipSessionId?: Id<"sessions">;
  onChange: (next: DraftExercise) => void;
  onRemove: () => void;
  onOpenDetail: () => void;
}) {
  const history = useExerciseHistory(exercise.name);
  const bests = useQuery(api.exercises.getExerciseBests, exercise.cardio ? "skip" : { names: [exercise.name] });
  const record = bests?.[exercise.name];
  const previousSets = exercise.cardio
    ? undefined
    : history === undefined
      ? undefined
      : (history.matches.find((m) => m.sessionId !== skipSessionId)?.sets ?? null);

  return (
    <SetBlock
      exercise={exercise}
      number={number}
      mode="log"
      previousSets={previousSets}
      record={record}
      onChange={onChange}
      onRemove={onRemove}
      onOpenDetail={onOpenDetail}
      tickTimes
    />
  );
}
