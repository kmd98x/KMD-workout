import { daysInMonth, todayKey } from "@/shared/lib/date";

const DAY_LABELS = ["M", "D", "W", "D", "V", "Z", "Z"];

/** Calendar grid for one month, Monday-first, mirroring `WeekStrip`'s
 * done/today/neither dot styling per day. `doneDays` holds
 * `todayKey()`-formatted dates that have a logged session. */
export function MonthGrid({
  monthStartTs,
  doneDays,
}: {
  monthStartTs: number;
  doneDays: Set<string>;
}) {
  const monthStart = new Date(monthStartTs);
  const total = daysInMonth(monthStart);
  const leadingBlanks = (monthStart.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const today = todayKey();

  const cells: (number | null)[] = [
    ...Array(leadingBlanks).fill(null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];

  return (
    <div>
      <div
        style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}
        className="pb-1.5 text-center text-[11.5px] font-medium text-muted-2"
      >
        {DAY_LABELS.map((label, i) => (
          <span key={i}>{label}</span>
        ))}
      </div>
      <div
        style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}
        className="gap-y-4 gap-x-0"
      >
        {cells.map((day, i) => {
          if (day === null) return <div key={i} />;
          const key = todayKey(new Date(monthStart.getFullYear(), monthStart.getMonth(), day));
          const done = doneDays.has(key);
          const isToday = key === today;
          return (
            <div key={i} className="flex items-center justify-center">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-[12.5px] tabular-nums transition-colors ${
                  done
                    ? "bg-blue font-medium text-bg"
                    : isToday
                      ? "text-ink ring-1 ring-muted-2"
                      : "text-muted-2"
                }`}
              >
                {day}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
