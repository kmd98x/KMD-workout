"use client";

import { formatMonthTitle } from "@/shared/lib/date";

export function MonthNav({
  monthStartTs,
  offset,
  onOffsetChange,
}: {
  monthStartTs: number;
  offset: number;
  onOffsetChange: (next: number) => void;
}) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <button
        type="button"
        aria-label="Vorige maand"
        onClick={() => onOffsetChange(offset - 1)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-base font-semibold text-ink active:bg-surface-2"
      >
        &#8592;
      </button>
      <div className="text-[13.5px] font-semibold text-ink">{formatMonthTitle(monthStartTs)}</div>
      <button
        type="button"
        aria-label="Volgende maand"
        disabled={offset >= 0}
        onClick={() => onOffsetChange(offset + 1)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-base font-semibold text-ink disabled:opacity-30 active:bg-surface-2"
      >
        &#8594;
      </button>
    </div>
  );
}
