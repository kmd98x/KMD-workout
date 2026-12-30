"use client";

import { useMutation, usePreloadedQuery, useQuery, type Preloaded } from "convex/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { MusclePanel } from "@/features/exercises/components/MusclePanel";
import { SessionEditorSheet } from "@/features/logging/editors/SessionEditorSheet";
import { formatDuration, formatLongDate, formatTimeRange } from "@/shared/lib/date";
import { computeSessionVolume } from "@/shared/lib/volume";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { TrashIcon } from "@/shared/ui/icons";
import { useSheet } from "@/shared/ui/SheetHost";
import { SetTable } from "@/shared/ui/SetTable";
import { intensityLabel } from "../lib/intensity";
import { AppHeader } from "@/shared/ui/AppHeader";
import { TimeSplit } from "./TimeSplit";
import { useVolumeOptions } from "../lib/useVolumeOptions";
import { BackBar } from "@/shared/ui/BackBar";
import { exerciseNumbers } from "@/shared/lib/exerciseNumber";
import { ExerciseNumber } from "@/shared/ui/ExerciseNumber";
import { useActiveWorkout } from "../context/ActiveWorkoutContext";
import { hasUnfinished, mergeUnfinished, unfinishedSetCount } from "../lib/unfinished";
import { ActiveStrengthScreen } from "./ActiveStrengthScreen";

export function SessionDetail({
  preloaded,
}: {
  preloaded: Preloaded<typeof api.logging.getSession>;
}) {
  const volumeOptions = useVolumeOptions();
  const session = usePreloadedQuery(preloaded);
  const customExercises = useQuery(api.exercises.listCustomExercises) ?? [];
  const deleteSession = useMutation(api.logging.deleteSession);
  const router = useRouter();
  const { push } = useSheet();
  const { start, isActive } = useActiveWorkout();

  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!session) {
    return (
      <div className="pt-10 text-center text-sm text-muted-2">
        Training niet gevonden.
      </div>
    );
  }

  const customByName = Object.fromEntries(
    customExercises.map((c) => [c.name, { primaryMuscle: c.primaryMuscle }])
  );
  const title =
    session.type === "strength"
      ? (session.routineName ?? "Training")
      : (session.cardioType ?? "Cardio");
  const hasMuscleData =
    session.type === "strength" &&
    (session.exercises ?? []).some((ex) => !ex.cardio);
  const numbers = exerciseNumbers(session.exercises ?? []);
  const volume =
    session.type === "strength"
      ? computeSessionVolume(session.exercises ?? [], volumeOptions.at(session.ts))
      : 0;

  // Stopped by itself with sets still to do: pick it up again, with the
  // clock going on from the time already trained.
  const canContinue = session.type === "strength" && hasUnfinished(session.unfinished);
  function continueWorkout() {
    if (!session || session.type !== "strength") return;
    const startTs = Date.now() - session.durationSec * 1000;
    start(
      { title, startTs },
      <ActiveStrengthScreen
        routineId={session.routineId}
        routineName={session.routineName}
        startTs={startTs}
        initialExercises={mergeUnfinished(session.exercises ?? [], session.unfinished)}
        initialNotes={session.notes}
        initialLastActiveTs={Date.now()}
        resume={{ sessionId: session._id, ts: session.ts, warmupSec: session.warmupSec }}
      />
    );
  }

  return (
    <div className="pt-2">
      <AppHeader />
      <BackBar onBack={() => router.back()} />

      <div className="mb-1 flex items-center justify-between gap-3">
        <h1 className="text-[26px] leading-tight font-medium tracking-[-0.03em]">{title}</h1>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => push("session-editor", <SessionEditorSheet session={session} />)}
            className="rounded-[6px] px-2 py-2 text-sm font-semibold text-blue cursor-pointer"
          >
            Bewerken
          </button>
          <button
            type="button"
            aria-label="Training verwijderen"
            onClick={() => setConfirmingDelete(true)}
            className="rounded-[6px] p-3 text-muted cursor-pointer hover:text-ink"
          >
            <TrashIcon />
          </button>
        </div>
      </div>
      <div className="mb-5 text-[13px] text-muted-2">
        {formatLongDate(session.ts)}
        {formatTimeRange(session.ts, session.durationSec) ? ` · ${formatTimeRange(session.ts, session.durationSec)}` : ""}
        {session.durationSec ? ` · ${formatDuration(session.durationSec)}` : ""}
        {volume > 0 ? ` · ${Math.round(volume * 10) / 10} kg volume` : ""}
      </div>

      {canContinue && (
        <div className="mb-7 rounded-card bg-surface px-4.5 pt-4 pb-4.5">
          <p className="text-[14px] leading-relaxed text-muted">
            Vanzelf gestopt. Nog niet afgevinkt: {unfinishedSetCount(session.unfinished)}{" "}
            {unfinishedSetCount(session.unfinished) === 1 ? "set" : "sets"}. Je tijd telt door vanaf{" "}
            {formatDuration(session.durationSec)}.
          </p>
          <button
            type="button"
            onClick={continueWorkout}
            disabled={isActive}
            className="mt-3.5 w-full rounded-[6px] bg-beige py-3.5 text-[15px] font-medium text-bg disabled:opacity-50"
          >
            {isActive ? "Er loopt al een training" : "Verder met training"}
          </button>
        </div>
      )}

      {session.warmupSec !== undefined && session.warmupSec < session.durationSec && (
        <TimeSplit
          startTs={session.ts}
          durationSec={session.durationSec}
          warmupSec={session.warmupSec}
          className="-mt-1 mb-6"
        />
      )}

      {session.type === "strength" ? (
        (session.exercises ?? []).map((ex, i) => (
          <div key={i} className="mb-6">
            <button
              type="button"
              onClick={() => router.push(`/exercises/${encodeURIComponent(ex.name)}`)}
              className="mb-2 flex items-center gap-3"
            >
              <ExerciseNumber number={numbers[i]} />
              <span className="text-left text-[15.5px] font-semibold tracking-tight">
                {ex.name}
              </span>
            </button>
            {ex.notes && (
              <p className="mb-2 text-[12.5px] text-muted-2">{ex.notes}</p>
            )}
            <SetTable sets={ex.sets} cardio={ex.cardio} />
          </div>
        ))
      ) : (
        <div className="mb-6 rounded-card bg-surface p-4">
          <button
            type="button"
            onClick={() =>
              router.push(`/exercises/${encodeURIComponent(session.cardioType ?? "")}`)
            }
            className="mb-2 flex items-center gap-3"
          >
            <span className="text-[15.5px] font-semibold tracking-tight">
              {session.cardioType}
            </span>
          </button>
          <div className="text-[14px] text-ink">
            {session.duration} min ·{" "}
            {intensityLabel(session.intensity, true)}
          </div>
        </div>
      )}

      {session.notes && (
        <>
          <div className="mb-3 text-[17px] font-medium tracking-tight text-ink">
            Notitie
          </div>
          <p className="mb-6 text-[14px] leading-snug text-muted">
            {session.notes}
          </p>
        </>
      )}

      {hasMuscleData && (
        <>
          <div className="mb-4 text-[19px] font-medium tracking-tight text-ink">
            Getrainde spieren
          </div>
          <MusclePanel
            exercises={session.exercises ?? []}
            customExercisesByName={customByName}
          />
        </>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        danger
        message={`"${title}" verwijderen?`}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={async () => {
          setConfirmingDelete(false);
          await deleteSession({ id: session._id });
          router.back();
        }}
      />
    </div>
  );
}

