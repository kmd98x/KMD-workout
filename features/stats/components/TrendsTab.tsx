"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { nl } from "@/features/exercises/library/library";
import { startOfWeek } from "@/shared/lib/date";

const formatSets = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

/** This week next to last week: four totals, then sets per muscle group as
 * paired bars (blue this week, grey last week). */
export function TrendsTab() {
  const currentWeekStartTs = startOfWeek().getTime();
  const data = useQuery(api.stats.getWeekTrends, { currentWeekStartTs });

  if (data === undefined) {
    return <div className="h-120 animate-pulse rounded-card bg-surface" />;
  }

  const groups = data.radar.axes.map((key) => ({
    label: nl(key),
    current: data.radar.current[key] ?? 0,
    previous: data.radar.previous[key] ?? 0,
  }));
  const max = Math.max(1, ...groups.map((g) => Math.max(g.current, g.previous)));
  const width = (n: number) => `${Math.round((n / max) * 100)}%`;

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <TrendCard label="Trainingen" current={data.current.workouts} previous={data.previous.workouts} />
        <TrendCard
          label="Duur"
          current={Math.round(data.current.durationSec / 60)}
          previous={Math.round(data.previous.durationSec / 60)}
          unit=" min"
        />
        <TrendCard
          label="Volume"
          current={Math.round(data.current.volume)}
          previous={Math.round(data.previous.volume)}
          unit=" kg"
        />
        <TrendCard label="Sets" current={data.current.sets} previous={data.previous.sets} />
      </div>

      <div className="mt-4 rounded-card bg-surface p-6">
        <h3 className="text-[15.5px] font-medium">Sets per spiergroep</h3>
        <p className="mt-1 text-[13px] leading-snug text-muted">
          Hoeveel sets je per spiergroep deed. Een hulpspier telt als een halve set.
        </p>
        <div className="mt-3.5 flex gap-4 text-[12.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-blue" />
            Deze week
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-muted-2" />
            Vorige week
          </span>
        </div>
        <ul className="mt-2">
          {groups.map((g) => (
            <li key={g.label} className="border-t border-line/70 py-3 first:border-t-0">
              <div className="mb-2 text-[14px] font-medium">{g.label}</div>
              <div className="grid grid-cols-[1fr_32px] items-center gap-x-3 gap-y-1.5 text-right text-[13px] tabular-nums">
                <span className="h-[3px] overflow-hidden rounded-full bg-surface-2">
                  <span className="block h-full rounded-full bg-blue" style={{ width: width(g.current) }} />
                </span>
                <span className="font-medium">{formatSets(g.current)}</span>
                <span className="h-[3px] overflow-hidden rounded-full bg-surface-2">
                  <span className="block h-full rounded-full bg-muted-2" style={{ width: width(g.previous) }} />
                </span>
                <span className="text-muted">{formatSets(g.previous)}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function TrendCard({
  label,
  current,
  previous,
  unit = "",
}: {
  label: string;
  current: number;
  previous: number;
  unit?: string;
}) {
  const diff = current - previous;
  const arrow = diff > 0 ? "↑" : diff < 0 ? "↓" : "";
  const color = diff > 0 ? "text-green" : diff < 0 ? "text-danger" : "text-muted-2";

  return (
    <div className="rounded-card bg-surface p-6">
      <div className="text-[13px] text-muted">{label}</div>
      <div className="mt-1.5 text-[24px] font-light tracking-[-0.03em] text-ink tabular-nums">
        {current}
        {unit}
      </div>
      <div className="mt-1 text-[12.5px] text-muted-2 tabular-nums">
        {arrow && <span className={`mr-1 font-medium ${color}`}>{arrow}</span>}
        vorige week {previous}
        {unit}
      </div>
    </div>
  );
}
