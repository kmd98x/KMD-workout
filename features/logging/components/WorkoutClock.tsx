"use client";

import { useEffect, useState } from "react";
import { formatDuration } from "@/shared/lib/date";
import type { DraftExercise } from "@/shared/ui/SetBlock";
import { workoutPhase } from "../lib/warmup";

/**
 * The running time at the top of a workout. Without warm-up sets it is the
 * total, as before. With them it is a small version of the split bar shown
 * after the workout (Martina chose this, 18 Dec): "Warming-up 6 min" on one
 * bar while warming up; once the last warm-up set is ticked the warm-up
 * stays as it ended and the training part grows next to it, live.
 */
export function WorkoutClock({ startTs, exercises }: { startTs: number; exercises: DraftExercise[] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const phase = workoutPhase(exercises);

  if (phase.kind === "total") {
    return (
      <div className="-mt-1 text-center">
        <span className="inline-flex rounded-[6px] bg-surface-2 px-4 py-1.5 text-[13px] font-semibold text-beige tabular-nums">
          {formatDuration((now - startTs) / 1000)}
        </span>
      </div>
    );
  }

  const warming = phase.kind === "warmup";
  const warmSec = ((warming ? now : phase.warmupEnd) - startTs) / 1000;
  const trainSec = warming ? 0 : (now - phase.warmupEnd) / 1000;
  // Keep both parts visible on the bar, however short one of them is.
  const share = warming ? 100 : Math.min(92, Math.max(8, (warmSec / (warmSec + trainSec)) * 100));

  return (
    <div className="mx-auto -mt-0.5 max-w-75 px-1 tabular-nums">
      <div className="mb-1.5 flex items-baseline justify-between text-[12.5px]">
        <span className={warming ? "text-muted" : "text-muted-2"}>
          Warming-up <span className={warming ? "font-semibold text-beige" : ""}>{formatDuration(warmSec)}</span>
        </span>
        <span className={warming ? "text-muted-2" : "text-muted"}>
          Training{!warming && <span className="font-semibold text-beige"> {formatDuration(trainSec)}</span>}
        </span>
      </div>
      <div aria-hidden="true" className="flex h-1 gap-0.75">
        <span className="rounded-full bg-muted-2/55" style={{ width: `${share}%` }} />
        {!warming && <span className="flex-1 rounded-full bg-beige" />}
      </div>
    </div>
  );
}
