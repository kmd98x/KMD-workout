"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, formatDay, formatLongDay, todayDayKey } from "../lib/days";

/** Day switcher: the day in the middle, a quiet arrow on each side. */
export function DayNav({ day, onChange }: { day: string; onChange: (day: string) => void }) {
  const isToday = day === todayDayKey();
  const arrow = "flex h-11 w-11 items-center justify-center rounded-[4px] text-ink hover:bg-surface";
  return (
    <div className="mb-6 flex h-19.5 items-center justify-between rounded-card bg-surface px-2">
      <button type="button" aria-label="Vorige dag" onClick={() => onChange(addDays(day, -1))} className={arrow}>
        <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
      </button>
      <button
        type="button"
        onClick={() => onChange(todayDayKey())}
        disabled={isToday}
        className="text-center"
        aria-label={isToday ? undefined : "Terug naar vandaag"}
      >
        <div className="text-[16px] font-medium tracking-tight text-ink">{formatDay(day)}</div>
        <div className="mt-2 text-[12.5px] text-muted">{isToday ? formatLongDay(day) : "Tik voor vandaag"}</div>
      </button>
      <button type="button" aria-label="Volgende dag" onClick={() => onChange(addDays(day, 1))} className={arrow}>
        <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
      </button>
    </div>
  );
}
