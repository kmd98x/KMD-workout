"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { startOfWeek } from "@/shared/lib/date";
import { BarChart } from "@/shared/charts/BarChart";

function weekLabel(weekStartTs: number) {
  const d = new Date(weekStartTs);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export function RhythmChart() {
  const currentWeekStartTs = startOfWeek().getTime();
  const weeks = useQuery(api.progress.weeklyRhythm, { currentWeekStartTs });

  return (
    // On a computer it sits next to the strength chart and fills the same height.
    <div className="md:flex md:h-full md:flex-col">
      <div className="mb-4 text-[19px] font-medium tracking-tight text-ink">
        Trainingen per week
      </div>
      {weeks === undefined ? (
        <div className="h-44.25 animate-pulse rounded-card bg-surface" />
      ) : (
        <div className="rounded-card bg-surface p-6 md:flex md:flex-1 md:flex-col">
          <BarChart
            className="md:h-auto md:min-h-32.5 md:flex-1"
            points={weeks.map((w, i) => ({
              label: weekLabel(w.weekStartTs),
              value: w.count,
              highlighted: i === weeks.length - 1,
            }))}
          />
        </div>
      )}
    </div>
  );
}
