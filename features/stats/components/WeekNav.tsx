"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatWeekRange } from "@/shared/lib/date";

export function WeekNav({
  weekStartTs,
  offset,
  onOffsetChange,
}: {
  weekStartTs: number;
  offset: number;
  onOffsetChange: (next: number) => void;
}) {
  const title =
    offset === 0 ? "Deze week" : offset === -1 ? "Vorige week" : `${Math.abs(offset)} weken geleden`;

  return (
    <div className="mb-8 flex items-center justify-between">
      <button
        type="button"
        aria-label="Vorige week"
        onClick={() => onOffsetChange(offset - 1)}
        className="-ml-2.5 flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-ink active:bg-surface"
      >
        <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
      </button>
      <div className="text-center">
        <div className="text-[16px] font-medium tracking-tight text-ink">{title}</div>
        <div className="mt-0.5 text-[12.5px] text-muted-2">{formatWeekRange(weekStartTs)}</div>
      </div>
      <button
        type="button"
        aria-label="Volgende week"
        disabled={offset >= 0}
        onClick={() => onOffsetChange(offset + 1)}
        className="-mr-2.5 flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-ink disabled:opacity-30 active:bg-surface"
      >
        <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
      </button>
    </div>
  );
}
