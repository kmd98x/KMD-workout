"use client";

import { useEffect, useState } from "react";
import { formatDuration } from "@/shared/lib/date";
import type { DraftExercise } from "@/shared/ui/SetBlock";
import { workoutPhase } from "../lib/warmup";

/**
 * The running time at the top of a workout. Without warm-up sets it is the
 * total, as before. With them it says "Warming-up 6 min" until the last
 * warm-up set is ticked, and from then on keeps the warm-up as it ended
 * (quietly) next to the training time that is running now.
 */
export function WorkoutClock({ startTs, exercises }: { startTs: number; exercises: DraftExercise[] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const phase = workoutPhase(exercises);
  const pill = "inline-flex items-baseline gap-2 rounded-[6px] bg-surface-2 px-4 py-1.5 text-[13px] tabular-nums";

  return (
    <div className="-mt-1 text-center" aria-live="off">
      {phase.kind === "total" && (
        <span className={`${pill} font-semibold text-beige`}>{formatDuration((now - startTs) / 1000)}</span>
      )}
      {phase.kind === "warmup" && (
        <span className={pill}>
          <span className="text-muted">Warming-up</span>
          <span className="font-semibold text-beige">{formatDuration((now - startTs) / 1000)}</span>
        </span>
      )}
      {phase.kind === "training" && (
        <span className={pill}>
          <span className="mr-2 text-muted-2">Warming-up {formatDuration((phase.warmupEnd - startTs) / 1000)}</span>
          <span className="text-muted">Training</span>
          <span className="font-semibold text-beige">{formatDuration((now - phase.warmupEnd) / 1000)}</span>
        </span>
      )}
    </div>
  );
}
