"use client";

import { addDays, formatDay, formatLongDay, todayDayKey } from "../lib/days";

export function DayNav({ day, onChange }: { day: string; onChange: (day: string) => void }) {
  const isToday = day === todayDayKey();
  return (
    <div className="mb-4 flex items-center justify-between rounded-card bg-surface px-3 py-3">
      <button
        type="button"
        aria-label="Vorige dag"
        onClick={() => onChange(addDays(day, -1))}
        className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold text-ink active:bg-surface-2"
      >
        &#8592;
      </button>
      <button
        type="button"
        onClick={() => onChange(todayDayKey())}
        disabled={isToday}
        className="text-center"
        aria-label={isToday ? undefined : "Terug naar vandaag"}
      >
        <div className="text-[14px] font-bold text-ink">{formatDay(day)}</div>
        <div className="text-[12px] text-muted-2">
          {isToday ? formatLongDay(day) : "Tik voor vandaag"}
        </div>
      </button>
      <button
        type="button"
        aria-label="Volgende dag"
        onClick={() => onChange(addDays(day, 1))}
        className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold text-ink active:bg-surface-2"
      >
        &#8594;
      </button>
    </div>
  );
}
