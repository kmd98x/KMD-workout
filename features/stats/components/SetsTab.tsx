"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { DEFAULT_TARGETS, GROUP_ORDER, nl } from "@/features/exercises/library/library";
import { TargetEditDialog } from "./TargetEditDialog";
import { WeekNav } from "./WeekNav";

const STATUS_LABEL = { Under: "Te weinig", "On track": "Op schema", Over: "Te veel" } as const;

export function SetsTab({
  weekStartTs,
  offset,
  onOffsetChange,
}: {
  weekStartTs: number;
  offset: number;
  onOffsetChange: (next: number) => void;
}) {
  const data = useQuery(api.stats.getWeekSets, { weekStartTs });
  const targets = useQuery(api.stats.getTargets);
  const [editingGroup, setEditingGroup] = useState<string | null>(null);
  const loading = data === undefined || targets === undefined;

  return (
    <div>
      <WeekNav weekStartTs={weekStartTs} offset={offset} onOffsetChange={onOffsetChange} />

      {loading ? (
        <div className="h-105 animate-pulse rounded-card bg-surface" />
      ) : (
        <>
          <div className="mb-10 flex gap-3">
            <StatTile label="sets totaal" value={data.totalSets} />
            <StatTile label="reps totaal" value={data.totalReps} />
          </div>

          <div className="mb-4 text-[19px] font-medium tracking-tight text-ink">
            Sets per spiergroep
          </div>

          <div className="overflow-hidden rounded-card bg-surface">
            {GROUP_ORDER.map((grp) => {
              const sets = Math.round((data.groups[grp] ?? 0) * 10) / 10;
              const reps = Math.round(data.reps[grp] ?? 0);
              const fallback = DEFAULT_TARGETS[grp];
              const target = targets[grp] ?? { min: fallback[0], max: fallback[1] };
              const status = sets < target.min ? "Under" : sets > target.max ? "Over" : "On track";
              const statusColor =
                status === "Over" ? "text-danger" : status === "On track" ? "text-green" : "text-muted-2";
              const barColor = status === "Over" ? "bg-danger" : status === "On track" ? "bg-green" : "bg-blue";
              const pct = target.max ? Math.min(100, Math.round((sets / target.max) * 100)) : 0;

              return (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setEditingGroup(grp)}
                  aria-label={`${nl(grp)}: doel aanpassen`}
                  className="block w-full border-b border-line/70 px-5 py-4 text-left last:border-b-0"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[15.5px] font-medium text-ink">{nl(grp)}</span>
                    <span className={`text-[12.5px] font-medium ${statusColor}`}>{STATUS_LABEL[status]}</span>
                  </span>
                  <span className="mt-1 block text-[13px] text-muted tabular-nums">
                    {formatSets(sets)} van {target.min}&ndash;{target.max} sets · {reps} reps
                  </span>
                  <span className="mt-3.5 block h-[3px] overflow-hidden rounded-full bg-surface-2">
                    <span className={`block h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 px-1 text-[12.5px] leading-snug text-muted-2">
            Tik op een spiergroep om je doel aan te passen. Een hulpspier telt als een halve set.
          </p>
        </>
      )}

      {editingGroup &&
        (() => {
          const fallback = DEFAULT_TARGETS[editingGroup];
          const target = targets?.[editingGroup] ?? { min: fallback[0], max: fallback[1] };
          return (
            <TargetEditDialog
              group={editingGroup}
              initialMin={target.min}
              initialMax={target.max}
              onClose={() => setEditingGroup(null)}
            />
          );
        })()}
    </div>
  );
}

const formatSets = (n: number) => String(n).replace(".", ",");

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex-1 rounded-card bg-surface p-6">
      <div className="text-[28px] leading-none font-light tracking-[-0.03em]">{value}</div>
      <div className="mt-1 text-[12px] text-muted-2">{label}</div>
    </div>
  );
}
