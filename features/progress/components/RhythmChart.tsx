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
    <div>
      <div className="mb-3.5 text-[17px] font-semibold tracking-tight text-ink">
        Trainingen per week
      </div>
      {weeks === undefined ? (
        <div className="h-44.25 animate-pulse rounded-card bg-surface" />
      ) : (
        <div className="rounded-card bg-surface p-5">
          <BarChart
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
