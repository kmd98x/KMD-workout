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
import { BackIcon, TrashIcon } from "@/shared/ui/icons";
import { useSheet } from "@/shared/ui/SheetHost";
import { SetTable } from "@/shared/ui/SetTable";
import { intensityLabel } from "../lib/intensity";
import { AppHeader } from "@/shared/ui/AppHeader";
import { TimeSplit } from "./TimeSplit";

export function SessionDetail({
  preloaded,
}: {
  preloaded: Preloaded<typeof api.logging.getSession>;
}) {
  const session = usePreloadedQuery(preloaded);
  const customExercises = useQuery(api.exercises.listCustomExercises) ?? [];
  const deleteSession = useMutation(api.logging.deleteSession);
  const router = useRouter();
  const { push } = useSheet();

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
  const volume =
    session.type === "strength"
      ? computeSessionVolume(session.exercises ?? [])
      : 0;

  return (
    <div className="pt-2">
      <AppHeader />
      <button
        type="button"
        onClick={() => router.back()}
        className="mb-2 -ml-1.5 flex items-center gap-1 rounded-[6px] px-1.5 py-2 text-[15px] font-medium text-muted"
      >
        <BackIcon />
        Terug
      </button>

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
            className="rounded-[6px] p-3 text-danger cursor-pointer"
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

      {session.warmupSec !== undefined && session.warmupSec < session.durationSec && (
        <TimeSplit
          startTs={session.ts}
          durationSec={session.durationSec}
          warmupSec={session.warmupSec}
          className="-mt-1 mb-6"
        />
      )}

      {session.type === "strength" ? (
        (session.exercises ?? []).map((ex, i, all) => (
          <div key={i} className="mb-6">
            <button
              type="button"
              onClick={() => router.push(`/exercises/${encodeURIComponent(ex.name)}`)}
              className="mb-2 flex items-center gap-3"
            >
              <ExerciseNumber number={exerciseNumber(all, i)} />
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

/** Which exercise this is, counting only real exercises: one with only
 * warm-up sets (the first few stretches, say) gets no number, so "1" is
 * the first exercise with a working set. Squats with warm-up sets and
 * working sets do count. Null for a warm-up-only exercise. */
function exerciseNumber(exercises: { sets: { warmup?: boolean }[] }[], index: number): number | null {
  const isReal = (ex: { sets: { warmup?: boolean }[] }) => ex.sets.some((set) => !set.warmup);
  if (!isReal(exercises[index])) return null;
  return exercises.slice(0, index + 1).filter(isReal).length;
}

/** The number in a small square in front of the exercise name ("W" for a
 * warm-up-only exercise, in the warm-up colour of the set rows). */
function ExerciseNumber({ number }: { number: number | null }) {
  return (
    <span
      aria-label={number === null ? "Warming-up" : `Oefening ${number}`}
      className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-[6px] bg-surface-2 text-[15px] tabular-nums"
    >
      {number === null ? <span className="font-semibold text-orange opacity-70">W</span> : <span className="font-medium text-ink">{number}</span>}
    </span>
  );
}
