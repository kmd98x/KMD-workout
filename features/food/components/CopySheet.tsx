"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { Chip } from "@/shared/ui/Chip";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { formatAmount, MOMENT_KEYS, MOMENT_LABEL, type MomentKey } from "../lib/food";
import { addDays, formatDay, todayDayKey } from "../lib/days";

const inputClass =
  "w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue";
const labelClass = "mb-1.5 block text-[12.5px] font-medium text-muted";

type Target = "today" | "tomorrow" | "other";

/**
 * Copy a meal, or the whole day, to another day (Martina: "zet het ontbijt
 * van gisteren ook op vandaag"). She picks the day, and for a meal also
 * the moment it goes in; then the diary jumps to that day.
 */
export function CopySheet({
  fromDay,
  moment,
  count,
  kcal,
  onCopied,
}: {
  fromDay: string;
  /** The meal to copy; left out = the whole day. */
  moment?: MomentKey;
  count: number;
  kcal: number;
  onCopied: (toDay: string) => void;
}) {
  const { pop } = useSheet();
  const copyEntries = useMutation(api.food.copyEntries);
  const today = todayDayKey();
  // From today it usually goes to tomorrow; from any other day, to today.
  const [target, setTarget] = useState<Target>(fromDay === today ? "tomorrow" : "today");
  const [otherDay, setOtherDay] = useState(addDays(today, 1));
  const [toMoment, setToMoment] = useState<MomentKey | undefined>(moment);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toDay = target === "today" ? today : target === "tomorrow" ? addDays(today, 1) : otherDay;
  const what = moment ? MOMENT_LABEL[moment] : "Hele dag";
  // "vandaag", "morgen" or "ma 28 dec".
  const dayLabel = toDay === today ? "vandaag" : toDay === addDays(today, 1) ? "morgen" : formatDay(toDay).toLowerCase();

  async function copy() {
    if (busy || !toDay) return;
    setBusy(true);
    setError(null);
    try {
      await copyEntries({ fromDate: fromDay, toDate: toDay, moment, toMoment: moment ? toMoment : undefined });
      pop();
      onCopied(toDay);
    } catch {
      setError("Kopiëren is niet gelukt. Controleer je verbinding en probeer het opnieuw.");
      setBusy(false);
    }
  }

  return (
    <div className={`p-4 ${FULL_HEIGHT_SHEET}`}>
      <SheetHeader title={`${what} kopiëren`} onClose={pop} />
      <p className="mb-6 text-center text-[12.5px] text-muted-2 tabular-nums">
        {count} {count === 1 ? "product" : "producten"} · {formatAmount(kcal, 0)} kcal · van{" "}
        {formatDay(fromDay).toLowerCase()}
      </p>

      <div className={labelClass}>Naar welke dag?</div>
      <div className="mb-3 flex flex-wrap gap-2">
        <Chip small active={target === "today"} onClick={() => setTarget("today")}>
          Vandaag
        </Chip>
        <Chip small active={target === "tomorrow"} onClick={() => setTarget("tomorrow")}>
          Morgen
        </Chip>
        <Chip small active={target === "other"} onClick={() => setTarget("other")}>
          Andere dag
        </Chip>
      </div>
      {target === "other" && (
        <input
          id="copy-day"
          type="date"
          value={otherDay}
          onChange={(e) => setOtherDay(e.target.value)}
          className={`${inputClass} mb-3`}
          aria-label="Andere dag"
        />
      )}

      {moment && (
        <>
          <div className={`${labelClass} mt-5`}>In welk moment?</div>
          <div className="mb-3 flex flex-wrap gap-2">
            {MOMENT_KEYS.map((m) => (
              <Chip key={m} small active={toMoment === m} onClick={() => setToMoment(m)}>
                {MOMENT_LABEL[m]}
              </Chip>
            ))}
          </div>
        </>
      )}

      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      <button
        type="button"
        onClick={copy}
        data-enter-save
        disabled={busy || !toDay}
        className="mt-6 w-full rounded-[6px] bg-beige py-3.5 text-[15.5px] font-semibold text-bg disabled:opacity-50"
      >
        {busy ? "Kopiëren…" : `Kopiëren naar ${dayLabel}`}
      </button>
    </div>
  );
}
