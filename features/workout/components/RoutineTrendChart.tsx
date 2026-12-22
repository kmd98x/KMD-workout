"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { LineChart } from "@/shared/charts/LineChart";
import { useVolumeOptions } from "@/features/logging/lib/useVolumeOptions";
import { computeSessionVolume, type VolumeOptions } from "@/shared/lib/volume";
import { Chip } from "@/shared/ui/Chip";

type Metric = "volume" | "reps" | "duration";

const METRICS: { id: Metric; label: string }[] = [
  { id: "volume", label: "Volume" },
  { id: "reps", label: "Reps" },
  { id: "duration", label: "Duur" },
];

type TargetSets = {
  cardio: boolean;
  sets: { weight?: string; reps?: string; warmup?: boolean }[];
}[];

function totalReps(exercises: TargetSets) {
  let r = 0;
  for (const ex of exercises) {
    if (ex.cardio) continue;
    for (const s of ex.sets) {
      if (s.warmup) continue;
      const reps = Number(s.reps) || 0;
      if (reps > 0) r += reps;
    }
  }
  return r;
}

function formatValue(metric: Metric, v: number) {
  const rounded = Math.round(v * 10) / 10;
  if (metric === "volume") return `${rounded} kg`;
  if (metric === "duration") return `${rounded} min`;
  return `${rounded}`;
}

function valueOf(metric: Metric, session: Doc<"sessions">, volume: (ts: number) => VolumeOptions) {
  if (metric === "duration") return session.durationSec / 60;
  const exercises = session.exercises ?? [];
  return metric === "reps" ? totalReps(exercises) : computeSessionVolume(exercises, volume(session.ts));
}

/** Routine detail's "at a glance" trend: metric switcher + headline stat +
 * line chart across this routine's logged sessions (or the routine's own
 * target sets as a "planned" headline if it's never been logged yet). */
export function RoutineTrendChart({ routine }: { routine: Doc<"routines"> }) {
  const [metric, setMetric] = useState<Metric>("volume");
  const volumeOptions = useVolumeOptions();
  const sessions = useQuery(api.logging.getRoutineSessions, {
    routineId: routine._id,
  });

  if (sessions === undefined) {
    return <div className="mb-6 h-37.5 animate-pulse rounded-card bg-surface" />;
  }

  // Query returns newest-first; the chart reads left-to-right chronologically.
  const chronological = [...sessions].reverse();
  const points = chronological.map((s) => ({ ts: s.ts, value: valueOf(metric, s, volumeOptions.at) }));

  const headline =
    sessions.length > 0
      ? formatValue(metric, points[points.length - 1].value)
      : metric === "duration"
        ? "–"
        : `${formatValue(metric, metric === "reps" ? totalReps(routine.exercises) : computeSessionVolume(routine.exercises, volumeOptions.at(Number.MAX_SAFE_INTEGER)))} gepland`;

  return (
    <div className="mb-6">
      <div className="mb-3 flex gap-2">
        {METRICS.map((m) => (
          <Chip key={m.id} small active={metric === m.id} onClick={() => setMetric(m.id)}>
            {m.label}
          </Chip>
        ))}
      </div>
      <div className="mb-1 text-[24px] font-light tracking-[-0.03em]">{headline}</div>
      {sessions.length >= 2 ? (
        <LineChart points={points} formatValue={(v) => formatValue(metric, v)} />
      ) : sessions.length === 1 ? (
        <div className="py-3 text-[13px] text-muted-2">Doe hem nog een keer om een trend te zien.</div>
      ) : null}
    </div>
  );
}
