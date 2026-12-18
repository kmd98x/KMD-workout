"use client";

import { useQuery } from "convex/react";
import { Trophy } from "lucide-react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { formatKg, type TopSet } from "@/shared/lib/records";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { formatDuration } from "@/shared/lib/date";
import { TimeSplit } from "./TimeSplit";

const WEEKDAYS = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const MONTHS = [
  "januari", "februari", "maart", "april", "mei", "juni",
  "juli", "augustus", "september", "oktober", "november", "december",
];
const longDate = (ts: number) => {
  const d = new Date(ts);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
const setText = (s: TopSet) => `${formatKg(s.weight)}×${s.reps}`;

/** Shown right after finishing a workout: the numbers, any new records,
 * and each exercise's heaviest set compared with the time before. */
export function WorkoutSummaryScreen({
  sessionId,
  title,
  startTs,
  durationSec,
  warmupSec,
  volume,
  workingSets,
  notes,
  onNotesChange,
  onNotesBlur,
  onDone,
}: {
  sessionId: Id<"sessions"> | null;
  title: string;
  startTs: number;
  durationSec: number;
  /** Seconds of warm-up at the start, when the workout had warm-up sets. */
  warmupSec?: number;
  volume: number;
  workingSets: number;
  notes: string;
  onNotesChange: (v: string) => void;
  onNotesBlur: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const report = useQuery(api.logging.getSessionReport, sessionId ? { id: sessionId } : "skip");
  const records = report?.exercises.filter((e) => e.record) ?? [];

  return (
    <div className="p-4">
      <SheetHeader title="Training opgeslagen" onClose={onDone} />
      <h2 className="text-[26px] leading-tight font-medium tracking-[-0.03em]">{title}</h2>
      <p className="mb-4 text-[13.5px] text-muted">{longDate(startTs)}</p>

      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <Tile value={formatDuration(durationSec)} label="duur" />
        <Tile value={`${Math.round(volume).toLocaleString("nl-NL")} kg`} label="volume" />
        <Tile value={String(workingSets)} label="werksets" />
      </div>

      {warmupSec !== undefined && warmupSec < durationSec && (
        <TimeSplit startTs={startTs} durationSec={durationSec} warmupSec={warmupSec} className="mb-4" />
      )}

      {report === undefined && sessionId ? (
        <div className="mb-4 h-40 animate-pulse rounded-card bg-surface" />
      ) : report ? (
        <>
          {records.length > 0 && (
            <div className="mb-4 overflow-hidden rounded-card bg-surface">
              <div className="flex items-baseline justify-between px-4 pt-3.5 pb-2.5">
                <span className="text-[15.5px] font-semibold">Records</span>
                <span className="text-[12.5px] font-medium text-gold">
                  {records.length} nieuw
                </span>
              </div>
              {records.map((r) => (
                <div key={r.name} className="flex items-center gap-3 border-t border-line px-4 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/12 text-gold">
                    <Trophy className="h-4.5 w-4.5" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-medium">{r.name}</div>
                    <div className="text-[12.5px] text-muted">
                      {r.assisted ? "Minste hulpgewicht ooit" : "Zwaarste gewicht ooit"}
                      {r.bestBefore ? ` · was ${formatKg(r.bestBefore.weight)} kg` : ""}
                    </div>
                  </div>
                  <span className="shrink-0 text-[17px] font-semibold tabular-nums">{formatKg(r.top.weight)} kg</span>
                </div>
              ))}
            </div>
          )}

          {report.exercises.length > 0 && (
            <div className="mb-4 overflow-hidden rounded-card bg-surface">
              <div className="px-4 pt-3.5 pb-2.5">
                <div className="text-[15.5px] font-semibold">Vergeleken met de vorige keer</div>
                <div className="text-[12.5px] text-muted">
                  Zwaarste werkset
                  {report.previousSessionTs ? ` · vorige ${title}: ${longDate(report.previousSessionTs)}` : ""}
                </div>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_64px_64px_68px] gap-x-1.5 border-t border-line px-4 py-2 text-[11.5px] font-medium text-muted-2">
                <span>Oefening</span>
                <span className="text-right">Vorige</span>
                <span className="text-right">Nu</span>
                <span />
              </div>
              {report.exercises.map((e) => {
                const p = e.previous?.top;
                let diff = "eerste keer";
                let good = false;
                if (p) {
                  if (p.weight !== e.top.weight) {
                    const d = e.top.weight - p.weight;
                    good = e.assisted ? d < 0 : d > 0;
                    diff = `${d > 0 ? "+" : "−"}${formatKg(Math.abs(d))} kg`;
                  } else if (p.reps !== e.top.reps) {
                    const d = e.top.reps - p.reps;
                    good = d > 0;
                    diff = `${d > 0 ? "+" : "−"}${Math.abs(d)} herh`;
                  } else diff = "gelijk";
                }
                return (
                  <div
                    key={e.name}
                    className="grid grid-cols-[minmax(0,1fr)_64px_64px_68px] items-center gap-x-1.5 border-t border-line px-4 py-2.75 text-[13.5px]"
                  >
                    <span className="truncate">{e.name}</span>
                    <span className="text-right text-muted tabular-nums">{p ? setText(p) : "–"}</span>
                    <span className="text-right font-semibold tabular-nums">{setText(e.top)}</span>
                    <span
                      className={`text-right text-[12px] font-medium tabular-nums ${good ? "text-blue" : "text-muted"}`}
                    >
                      {diff}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : null}

      <label htmlFor="workout-note" className="mb-1.5 block text-[12.5px] font-medium text-muted">
        Notitie (optioneel)
      </label>
      <textarea
        id="workout-note"
        placeholder="Hoe ging het? Schrijf een notitie…"
        value={notes}
        onChange={(e) => onNotesChange(e.target.value)}
        onBlur={onNotesBlur}
        className="mb-4 min-h-18.5 w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
      />

      <button type="button" onClick={onDone} className="w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg">
        Klaar
      </button>
      {sessionId && (
        <button
          type="button"
          onClick={() => {
            onDone();
            router.push(`/sessions/${sessionId}`);
          }}
          className="mx-auto mt-2 block px-3 py-2.5 text-[14.5px] font-medium text-blue"
        >
          Bekijk de hele training
        </button>
      )}
    </div>
  );
}

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-card bg-surface px-3 py-3">
      <div className="text-[19px] font-semibold tracking-tight tabular-nums">{value}</div>
      <div className="text-[12px] text-muted">{label}</div>
    </div>
  );
}
