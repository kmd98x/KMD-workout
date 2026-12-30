"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { ExerciseDetailTabs } from "@/features/exercises/components/ExerciseDetailTabs";
import { ExercisePickerSheet } from "@/features/exercises/components/ExercisePickerSheet";
import { CARDIO } from "@/features/exercises/library/library";
import { AlertDialog } from "@/shared/ui/AlertDialog";
import { Chip } from "@/shared/ui/Chip";
import { SetBlock, type DraftExercise, type DraftSet } from "@/shared/ui/SetBlock";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { intensityLabel, INTENSITIES } from "../lib/intensity";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";
import { blankSet, timedByDefault } from "@/features/exercises/library/timed";
import { exerciseNumbers } from "@/shared/lib/exerciseNumber";
import { hasUnfinished, mergeUnfinished, splitDone } from "../lib/unfinished";


function hasValue(s: DraftSet): boolean {
  return Boolean(s.reps || s.weight || s.sec || s.min);
}

/** Edits an already-saved session in place — reuses the same `SetBlock` and
 * `ExercisePickerSheet` the live logging flow and routine editor use, but
 * saves via `updateStrengthSession`/`updateCardioSession` instead of
 * inserting a new session. */
export function SessionEditorSheet({ session }: { session: Doc<"sessions"> }) {
  const { push, pop } = useSheet();
  const updateStrengthSession = useMutation(api.logging.updateStrengthSession);
  const updateCardioSession = useMutation(api.logging.updateCardioSession);

  // A workout that stopped by itself also shows what wasn't ticked yet;
  // ticked sets count, the rest stays "nog te doen" (lib/unfinished).
  const withOpen = hasUnfinished(session.unfinished);
  const [exercises, setExercises] = useState<DraftExercise[]>(() =>
    mergeUnfinished(session.exercises ?? [], session.unfinished)
  );
  const [cardioType, setCardioType] = useState(session.cardioType ?? CARDIO[0]);
  const [duration, setDuration] = useState(String(session.duration ?? ""));
  const [intensity, setIntensity] = useState(session.intensity ?? INTENSITIES[0]);
  const [notes, setNotes] = useState(session.notes ?? "");
  const [alert, setAlert] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
          const sets: DraftSet[] = [blankSet(cardio, timed, false)];
          setExercises((exs) => [...exs, { name, cardio, ...(timed ? { timed } : {}), sets }]);
        }}
      />
    );
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      if (session.type === "strength") {
        if (withOpen) {
          const { done, open } = splitDone(exercises);
          if (done.length === 0) {
            setAlert("Vink minstens één set af.");
            return;
          }
          await updateStrengthSession({ id: session._id, exercises: done, unfinished: open, notes });
        } else {
          const cleaned = exercises
            .map((ex) => ({ ...ex, sets: ex.sets.filter(hasValue) }))
            .filter((ex) => ex.sets.length > 0);
          if (cleaned.length === 0) {
            setAlert("Voeg minstens één set toe.");
            return;
          }
          await updateStrengthSession({ id: session._id, exercises: cleaned, notes });
        }
      } else {
        await updateCardioSession({
          id: session._id,
          cardioType,
          duration: Number(duration) || 0,
          intensity,
          notes,
        });
      }
      pop();
    } finally {
      setSaving(false);
    }
  }

  const numbers = exerciseNumbers(exercises);

  return (
    <div className={`p-4 ${FULL_HEIGHT_SHEET}`}>
      <SheetHeader title="Training bewerken" onClose={pop} />

      {session.type === "strength" ? (
        <>
          {exercises.length === 0 && (
            <div className="py-8 text-center text-[14px] text-muted-2">
              <span className="mb-1.5 block text-lg font-semibold text-muted">
                Nog geen oefeningen.
              </span>
              Voeg er een toe om te beginnen.
            </div>
          )}

          {exercises.map((ex, i) => (
            <SetBlock
              key={i}
              exercise={ex}
              number={numbers[i]}
              mode="log"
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
        </>
      ) : (
        <>
          <div className="mb-4">
            <label className="mb-2 block text-[12.5px] font-medium text-muted">
              Wat ga je doen?
            </label>
            <div className="flex flex-wrap gap-2">
              {CARDIO.map((c) => (
                <Chip key={c} active={c === cardioType} onClick={() => setCardioType(c)}>
                  {c}
                </Chip>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <label className="mb-1.5 block text-[12.5px] font-medium text-muted">
              Duur (minuten)
            </label>
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
            />
          </div>

          <div className="mb-4">
            <label className="mb-2 block text-[12.5px] font-medium text-muted">
              Intensiteit
            </label>
            <div className="flex flex-wrap gap-2">
              {INTENSITIES.map((l) => (
                <Chip key={l} small active={l === intensity} onClick={() => setIntensity(l)}>
                  {intensityLabel(l)}
                </Chip>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="mt-2 mb-4">
        <label className="mb-1.5 block text-[12.5px] font-medium text-muted">
          Notitie (optioneel)
        </label>
        <textarea
          placeholder="Hoe ging het? Schrijf een notitie…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="min-h-18.5 w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
        />
      </div>

      <button
        type="button"
        onClick={save}
        data-enter-save
        disabled={saving}
        className="w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg disabled:opacity-50"
      >
        Opslaan
      </button>

      <AlertDialog open={alert !== null} message={alert ?? ""} onClose={() => setAlert(null)} />
    </div>
  );
}
