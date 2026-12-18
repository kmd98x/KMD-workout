"use client";

import { GripVertical, Trophy } from "lucide-react";
import { beatsWeight, formatKg, num } from "@/shared/lib/records";
import { forwardRef, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ExerciseThumb } from "@/features/exercises/components/ExerciseThumb";
import { CheckIcon, ClockIcon } from "./icons";
import { Confetti } from "./Confetti";
import { SwipeToDelete } from "./SwipeToDelete";

/** How long the "Nieuw record" notice stays (matches the CSS animation). */
const RECORD_NOTICE_MS = 4200;

export type DraftSet = {
  weight?: string;
  reps?: string;
  /** Seconds, for an exercise done on time (e.g. a 30 s wall sit). */
  sec?: string;
  min?: string;
  done?: boolean;
  /** When the set was ticked during a running workout (ms). Only kept in
   * the workout itself, to tell warm-up time from training time; it is
   * not saved with the session. */
  doneAt?: number;
  warmup?: boolean;
};
export type DraftExercise = {
  name: string;
  cardio: boolean;
  /** Sets are done on time (seconds) instead of repetitions. */
  timed?: boolean;
  sets: DraftSet[];
  notes?: string;
};

/**
 * Shared set-editing block: per-exercise thumbnail/name/remove header, an
 * optional notes field, a grid of set rows (weight+reps, weight+seconds for
 * an exercise done on time, or minutes for cardio) each swipeable-left to delete, a done-toggle per row, and "+ Set".
 * Used unmodified by both the routine editor ("routine" mode: target sets,
 * no "last time" reference or notes) and live logging ("log" mode: actual
 * sets, "last time" reference from the most recent past session with this
 * exercise, and a per-exercise note). Pure prop-driven — no data fetching —
 * so it has no feature of its own and lives in shared/ui.
 */
export const SetBlock = forwardRef<
  HTMLDivElement,
  {
    exercise: DraftExercise;
    mode: "routine" | "log";
    /** Most recent completed sets for this exercise, for the "last time"
     * reference line and input placeholders. `null` = checked, no history
     * yet. `undefined` = not applicable (e.g. routine editor). */
    previousSets?: DraftSet[] | null;
    /** This exercise's 1-based position among its siblings — shown as a
     * small number badge. Only meaningful where exercises have a stable,
     * user-visible order (the routine editor); omitted elsewhere. */
    position?: { index: number };
    onChange: (next: DraftExercise) => void;
    onRemove: () => void;
    onOpenDetail?: () => void;
    /** Press-and-hold the grip handle to start dragging this row to
     * reorder it. Presence of this prop is what shows the handle. */
    onDragHandlePointerDown?: (e: React.PointerEvent) => void;
    /** True for every row while a reorder is in progress anywhere in the
     * list — collapses each row to just its header so all rows share a
     * uniform height, which keeps the drag math (and the dragged row's
     * position under the pointer) exact regardless of how many sets each
     * exercise has. */
    collapsed?: boolean;
    /** True while this row is the one currently being dragged — lifts it
     * above its siblings and applies the drag transform. */
    dragging?: boolean;
    /** Pixel offset applied via transform while dragging, so the row
     * visually follows the pointer. */
    dragOffsetY?: number;
    /** Live logging only: the best weight ever used for this exercise, so
     * a checked-off set that beats it is shown as a new record right away.
     * `assisted`: less weight is stronger (e.g. assisted chin-ups). */
    record?: { best: number | null; assisted: boolean };
    /** Running workout only: note when each set is ticked (`doneAt`), for
     * the warm-up and training time. */
    tickTimes?: boolean;
  }
>(function SetBlock(
  {
    exercise,
    mode,
    previousSets,
    position,
    onChange,
    onRemove,
    onOpenDetail,
    onDragHandlePointerDown,
    collapsed,
    dragging,
    dragOffsetY,
    record,
    tickTimes = false,
  },
  ref
) {
  // A new record shows as a short, quiet notice that goes away by itself.
  const [recordNotice, setRecordNotice] = useState<{ kg: number; n: number } | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    },
    []
  );

  function updateSet(i: number, patch: Partial<DraftSet>) {
    const sets = exercise.sets.map((s, idx) =>
      idx === i ? { ...s, ...patch } : s
    );
    // Only announce when this change makes the record better than it was a
    // moment ago, so the notice appears once per improvement.
    const next = bestRecordOf(sets);
    if (next !== null && (bestRecord === null || (assisted ? next < bestRecord : next > bestRecord))) {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      setRecordNotice((prev) => ({ kg: next, n: (prev?.n ?? 0) + 1 }));
      noticeTimer.current = setTimeout(() => setRecordNotice(null), RECORD_NOTICE_MS);
    }
    onChange({ ...exercise, sets });
  }
  function removeSet(i: number) {
    onChange({ ...exercise, sets: exercise.sets.filter((_, idx) => idx !== i) });
  }
  function addSet() {
    const blank: DraftSet = exercise.cardio
      ? { min: "", ...(mode === "log" ? { done: false } : {}) }
      : { weight: "", ...(timed ? { sec: "" } : { reps: "" }), ...(mode === "log" ? { done: false } : {}) };
    onChange({ ...exercise, sets: [...exercise.sets, blank] });
  }
  /** Switch between repetitions and time; a number already typed moves
   * along to the other column. */
  function setTimed(next: boolean) {
    if (next === timed) return;
    const sets = exercise.sets.map(({ reps, sec, ...rest }) =>
      next ? { ...rest, sec: sec || reps || "" } : { ...rest, reps: reps || sec || "" }
    );
    onChange({ ...exercise, timed: next, sets });
  }
  function toggleDone(i: number) {
    const done = !exercise.sets[i].done;
    if (!tickTimes) return updateSet(i, { done });
    if (done) return updateSet(i, { done, doneAt: Date.now() });
    // Unticked: forget the time, so ticking it again counts from then.
    const sets = exercise.sets.map((s, idx) => {
      if (idx !== i) return s;
      const open = { ...s, done: false };
      delete open.doneAt;
      return open;
    });
    onChange({ ...exercise, sets });
  }
  function toggleWarmup(i: number) {
    updateSet(i, { warmup: !exercise.sets[i].warmup });
  }

  // A checked-off working set that beats the all-time best is a record.
  const isRecordSet = (st: DraftSet) =>
    Boolean(
      record &&
        !exercise.cardio &&
        st.done &&
        !st.warmup &&
        num(st.reps) >= 1 &&
        (st.weight ?? "").trim() !== "" &&
        beatsWeight(num(st.weight), record.best, record.assisted)
    );
  const assisted = record?.assisted ?? false;
  const timed = Boolean(exercise.timed);
  const bestRecordOf = (sets: DraftSet[]) =>
    sets.filter(isRecordSet).reduce<number | null>((best, st) => {
      const w = num(st.weight);
      if (best === null) return w;
      return assisted ? Math.min(best, w) : Math.max(best, w);
    }, null);
  const bestRecord = bestRecordOf(exercise.sets);
  // The trophy stays on one set: the first one with the record weight.
  const trophyIndex =
    bestRecord === null ? -1 : exercise.sets.findIndex((st) => isRecordSet(st) && num(st.weight) === bestRecord);

  const checkButtonClass = (done?: boolean) =>
    `flex h-8 w-8 items-center justify-center rounded-full ${
      done ? "bg-beige text-wine" : "bg-surface-2 text-transparent"
    }`;

  // Working sets are numbered on their own — warm-ups don't take a number,
  // so the first real set always starts at 1 regardless of how many
  // warm-ups come before it.
  let workingCount = 0;
  const workingSetNumber = exercise.sets.map((s) => (s.warmup ? null : ++workingCount));

  // A "Previous" column (this session's set N vs. the same slot last time)
  // only makes sense once there's history to show — live logging and
  // editing a past session, not the routine editor's target sets.
  const showPrevious = mode === "log" && !exercise.cardio && previousSets !== undefined;
  // A routine (template) has no tick column: the kg and reps boxes take the
  // full width instead of leaving an empty space on the right.
  const setCols = showPrevious
    ? "grid-cols-[24px_1fr_1fr_1fr_32px]"
    : mode === "log"
      ? "grid-cols-[24px_1fr_1fr_32px]"
      : "grid-cols-[24px_1fr_1fr]";
  const cardioCols = mode === "log" ? "grid-cols-[24px_1fr_32px]" : "grid-cols-[24px_1fr]";

  return (
    <div
      ref={ref}
      style={
        dragging
          ? { transform: `translateY(${dragOffsetY ?? 0}px)`, position: "relative", zIndex: 30 }
          : undefined
      }
      className={`mb-3 rounded-card bg-surface p-4 ${dragging ? "shadow-lg" : ""}`}
    >
      <div className="mb-2 flex items-center gap-3">
        {onDragHandlePointerDown && (
          <button
            type="button"
            onPointerDown={onDragHandlePointerDown}
            aria-label={`${exercise.name} verplaatsen`}
            className="touch-none p-1 text-muted-2 active:cursor-grabbing"
          >
            <GripVertical className="h-4.5 w-4.5" strokeWidth={2} />
          </button>
        )}
        {position && (
          <span className="flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-muted-2">
            {position.index + 1}
          </span>
        )}
        <button
          type="button"
          onClick={onOpenDetail}
          disabled={!onOpenDetail}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <ExerciseThumb name={exercise.name} />
          <span className="truncate text-[15.5px] font-semibold tracking-tight">
            {exercise.name}
          </span>
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="px-1.5 text-[19px] leading-none text-muted-2"
          aria-label={`${exercise.name} verwijderen`}
        >
          &times;
        </button>
      </div>

      {recordNotice &&
        createPortal(
          <div key={recordNotice.n}>
            <Confetti />
            <div
              role="status"
              className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+14px)] z-[200] flex justify-center px-6"
            >
              <div className="record-notice flex max-w-full items-center gap-3.5 rounded-[6px] bg-float py-3.5 pr-6 pl-3.5 text-ink shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-champagne-dim">
                  <Trophy className="h-5 w-5 text-champagne" strokeWidth={1.7} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-champagne">Nieuw record!</span>
                  <span className="block truncate text-[13.5px] text-ink">
                    {exercise.name} · <span className="tabular-nums">{formatKg(recordNotice.kg)} kg</span>
                  </span>
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}

      {!collapsed && assisted && mode === "log" && (
        <div className="mb-2 text-[12.5px] text-muted">Met hulpgewicht: minder kg is sterker</div>
      )}

      {!collapsed && mode === "log" && (
        <textarea
          rows={1}
          placeholder="Notitie toevoegen…"
          value={exercise.notes ?? ""}
          onChange={(e) => onChange({ ...exercise, notes: e.target.value })}
          className="mb-2.5 w-full resize-none bg-transparent text-base text-muted outline-none placeholder:text-muted-2"
        />
      )}

      {!collapsed && (exercise.cardio ? (
        <>
          <div className={`mb-1.5 grid ${cardioCols} gap-2 px-0.5 text-[11.5px] font-medium text-muted-2`}>
            <span className="text-center">Set</span>
            <span className="text-center">Minuten</span>
            {mode === "log" && <span />}
          </div>
          {exercise.sets.map((s, i) => (
            <SwipeToDelete key={i} onDelete={() => removeSet(i)} className="mb-1.5 rounded-[6px]">
              <div
                className={`grid ${cardioCols} items-center gap-2 rounded-[6px] bg-surface px-1.5 py-1.5`}
              >
                <div className="text-center text-xs font-semibold text-muted-2">
                  {i + 1}
                </div>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder="min"
                  value={s.min ?? ""}
                  onChange={(e) => updateSet(i, { min: e.target.value })}
                  className={`w-full min-w-0 rounded-[6px] border border-transparent bg-surface-2 px-2 py-2.5 text-center text-base text-ink outline-none focus:border-beige/60 ${
                    s.done ? "font-semibold" : ""
                  }`}
                />
                {mode === "log" ? (
                  <button
                    type="button"
                    onClick={() => toggleDone(i)}
                    aria-label={s.done ? "Set weer openzetten" : "Set afvinken"}
                    aria-pressed={!!s.done}
                    className={checkButtonClass(s.done)}
                  >
                    <CheckIcon />
                  </button>
                ) : null}
              </div>
            </SwipeToDelete>
          ))}
          {exercise.name === "StairMaster" && (
            <div className="mt-3 flex gap-3 rounded-card border border-transparent bg-surface p-4 text-[13.5px] leading-snug text-muted">
              <ClockIcon />
              <span>
                Zo&rsquo;n 20–30 minuten in een tempo waarin je nog kunt praten
                houdt de stress laag. Voel je je eerder opgefokt dan moe? Dan
                mag je ook eerder stoppen.
              </span>
            </div>
          )}
        </>
      ) : (
        <>
          <div
            className={`mb-1.5 grid ${setCols} gap-2 px-0.5 text-[11.5px] font-medium text-muted-2`}
          >
            <span className="text-center">Set</span>
            {showPrevious && <span className="text-center">Vorige</span>}
            <span className="text-center">{assisted ? "−kg" : "kg"}</span>
            <span
              role="radiogroup"
              aria-label="Herhalingen of tijd"
              className="mx-auto flex rounded-full bg-surface-2 p-0.5"
            >
              {([false, true] as const).map((t) => (
                <button
                  key={String(t)}
                  type="button"
                  role="radio"
                  aria-checked={timed === t}
                  aria-label={t ? "Tijd in seconden" : "Herhalingen"}
                  onClick={() => setTimed(t)}
                  className={`rounded-full px-2 py-0.5 ${timed === t ? "bg-beige text-wine" : "text-muted-2 hover:text-ink"}`}
                >
                  {t ? "Sec" : "Herh."}
                </button>
              ))}
            </span>
            {mode === "log" && <span />}
          </div>
          {exercise.sets.map((s, i) => {
            const prevS = previousSets?.[i];
            const isRecord = i === trophyIndex;
            return (
              <SwipeToDelete key={i} onDelete={() => removeSet(i)} className="mb-1.5 rounded-[6px]">
                <div
                  className={`grid ${setCols} items-center gap-2 rounded-[6px] px-1.5 py-1.5 ${
                    isRecord ? "bg-champagne-dim" : "bg-surface"
                  } ${s.warmup ? "opacity-60" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => toggleWarmup(i)}
                    className={`text-center text-xs font-semibold ${
                      s.warmup ? "text-orange" : "text-muted-2"
                    }`}
                    aria-label={
                      s.warmup
                        ? "Warming-upset — tik om er een gewone set van te maken"
                        : `Set ${workingSetNumber[i]}${isRecord ? ", je nieuwe record" : ""} — tik om als warming-up te markeren`
                    }
                  >
                    {s.warmup ? (
                      "W"
                    ) : isRecord ? (
                      <Trophy className="mx-auto h-4 w-4 text-champagne" strokeWidth={1.8} />
                    ) : (
                      workingSetNumber[i]
                    )}
                  </button>
                  {showPrevious && (
                    <span className="truncate text-center text-[13px] text-muted-2">
                      {!prevS
                        ? "–"
                        : timed
                          ? prevS.sec
                            ? `${prevS.weight ? `${prevS.weight}kg · ` : ""}${prevS.sec}s`
                            : "–"
                          : `${prevS.weight || 0}kg × ${prevS.reps || 0}`}
                    </span>
                  )}
                  <input
                    type="number"
                    min={0}
                    inputMode="decimal"
                    placeholder={prevS?.weight ?? "–"}
                    value={s.weight ?? ""}
                    onChange={(e) => updateSet(i, { weight: e.target.value })}
                    className={`w-full min-w-0 rounded-[6px] border border-transparent bg-surface-2 px-2 py-2.5 text-center text-base text-ink outline-none focus:border-beige/60 ${
                      s.done ? "font-semibold" : ""
                    }`}
                  />
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    aria-label={timed ? `Set ${i + 1}: seconden` : `Set ${i + 1}: herhalingen`}
                    placeholder={
                      timed
                        ? (prevS?.sec ?? (mode === "routine" ? "30" : "–"))
                        : (prevS?.reps ?? (mode === "routine" ? "10" : "–"))
                    }
                    value={(timed ? s.sec : s.reps) ?? ""}
                    onChange={(e) => updateSet(i, timed ? { sec: e.target.value } : { reps: e.target.value })}
                    className={`w-full min-w-0 rounded-[6px] border border-transparent bg-surface-2 px-2 py-2.5 text-center text-base text-ink outline-none focus:border-beige/60 ${
                      s.done ? "font-semibold" : ""
                    }`}
                  />
                  {mode === "log" ? (
                    <button
                      type="button"
                      onClick={() => toggleDone(i)}
                      aria-label={s.done ? "Set weer openzetten" : "Set afvinken"}
                      aria-pressed={!!s.done}
                      className={checkButtonClass(s.done)}
                    >
                      <CheckIcon />
                    </button>
                  ) : null}
                </div>
              </SwipeToDelete>
            );
          })}
        </>
      ))}

      {!collapsed && (
        <button
          type="button"
          onClick={addSet}
          className="mt-1 w-full rounded-[6px] py-3 text-left text-[13.5px] font-medium text-ink"
        >
          + Set toevoegen
        </button>
      )}
    </div>
  );
});
SetBlock.displayName = "SetBlock";
