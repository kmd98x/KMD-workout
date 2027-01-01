"use client";

import { useQuery } from "convex/react";
import { ArrowUp, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { startOfWeek } from "@/shared/lib/date";
import { formatKg } from "@/shared/lib/records";
import { Segmented } from "@/shared/ui/Segmented";
import { SetsTab } from "@/features/stats/components/SetsTab";
import { TrendsTab } from "@/features/stats/components/TrendsTab";
import { MuscleLabelMap } from "./MuscleLabelMap";
import { RhythmChart } from "./RhythmChart";
import { SessionHistoryList } from "./SessionHistoryList";
import { StrengthPerExerciseChart } from "./StrengthPerExerciseChart";
import { AppHeader } from "@/shared/ui/AppHeader";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const DAYS = ["zo", "ma", "di", "wo", "do", "vr", "za"];
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

type Tab = "history" | "overview" | "strength" | "muscles";
// "Historie" first: Martina wants to see her trainings first.
const TABS: { id: Tab; label: string }[] = [
  { id: "history", label: "Historie" },
  { id: "overview", label: "Overzicht" },
  { id: "strength", label: "Kracht" },
  { id: "muscles", label: "Spiergroepen" },
];

/** "Prestaties": the trainings done (first), this week at a glance,
 * strength over time, and sets per muscle group. */
export function ProgressScreen() {
  const [tab, setTab] = useState<Tab>("history");
  const [weekOffset, setWeekOffset] = useState(0);
  const weekStartTs = startOfWeek().getTime() + weekOffset * WEEK_MS;

  return (
    <div>
      <AppHeader title="Prestaties" />
      {/* From tablet width up the tabs stay pinned at the top while scrolling. */}
      <div className="mb-9 md:sticky md:top-0 md:z-20 md:bg-page md:pt-3">
        <Segmented label="Prestaties" options={TABS} value={tab} onChange={setTab} />
      </div>

      {tab === "history" && <SessionHistoryList />}
      {tab === "overview" && <Overview />}
      {tab === "strength" && (
        // Phone: one column. Wider screen: the two charts side by side on top,
        // the week comparison under them.
        <div className="md:grid md:grid-cols-2 md:gap-x-6">
          <div className="md:col-start-1 md:row-start-1">
            <StrengthPerExerciseChart />
          </div>
          <div className="md:col-span-2 md:row-start-2">
            <h2 className="mt-16 mb-4 text-[19px] font-medium tracking-tight text-ink">Deze week en vorige week</h2>
            <TrendsTab />
          </div>
          <div className="mt-10 md:col-start-2 md:row-start-1 md:mt-0">
            <RhythmChart />
          </div>
        </div>
      )}
      {tab === "muscles" && (
        <>
          <MuscleLabelMap />
          <div className="mt-16" />
          <SetsTab weekStartTs={weekStartTs} offset={weekOffset} onOffsetChange={setWeekOffset} />
        </>
      )}
    </div>
  );
}

function Overview() {
  const weekStartTs = startOfWeek().getTime();
  const weekSummary = useQuery(api.logging.getThisWeekSummary, { weekStartTs });
  const totalSessions = useQuery(api.logging.getTotalSessionsCount);
  const highlights = useQuery(api.logging.getWeekHighlights, { weekStartTs });
  const loading = weekSummary === undefined || totalSessions === undefined;

  if (!loading && totalSessions === 0) {
    return (
      <div className="py-10 text-center text-[14px] text-muted-2">
        <span className="mb-1.5 block text-lg font-semibold text-muted">Nog geen gegevens.</span>
        Als je een paar trainingen hebt gedaan, zie je hier je voortgang.
      </div>
    );
  }

  return (
    <div className="md:grid md:grid-cols-2 md:items-start md:gap-6">
      <div>
        <div className="mb-5 grid grid-cols-3 divide-x divide-line/70 rounded-card bg-surface py-6">
          <StatTile value={weekSummary?.count} label="trainingen deze week" />
          <StatTile value={totalSessions} label="trainingen in totaal" />
          <StatTile value={highlights?.records} label="nieuwe records deze week" accent />
        </div>
      </div>

      <div>
        <div className="mb-4 overflow-hidden rounded-card bg-surface">
          <div className="px-6 pt-6 pb-5">
            <div className="text-[17px] font-medium tracking-tight">Sterker dan de vorige keer</div>
            <div className="mt-1 text-[13.5px] text-muted">Deze week, vergeleken met dezelfde training daarvoor</div>
          </div>
          {highlights === undefined ? (
            <div className="mx-4 mb-4 h-20 animate-pulse rounded-[6px] bg-surface-2" />
          ) : highlights.items.length === 0 ? (
            <p className="border-t border-line/70 px-6 py-5 text-[13.5px] text-muted">
              Nog geen vooruitgang deze week. Zwaarder tillen of meer herhalingen dan de vorige keer komt hier te
              staan.
            </p>
          ) : (
            highlights.items.map((h) => {
              const d = new Date(h.ts);
              const delta =
                h.top.weight !== h.previous.weight
                  ? `${h.assisted ? "−" : "+"}${formatKg(Math.abs(h.top.weight - h.previous.weight))} kg`
                  : `+${h.top.reps - h.previous.reps} herh.`;
              return (
                <Link
                  key={`${h.sessionId}-${h.name}`}
                  href={`/exercises/${encodeURIComponent(h.name)}`}
                  className="flex items-center gap-3.5 border-t border-line/70 px-6 py-4"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center ${
                      h.record ? "text-gold" : "text-blue"
                    }`}
                  >
                    {h.record ? <Trophy className="h-4.5 w-4.5" strokeWidth={1.6} /> : <ArrowUp className="h-4.5 w-4.5" strokeWidth={1.6} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-medium">{h.name}</div>
                    <div className="text-[12.5px] text-muted tabular-nums">
                      {formatKg(h.top.weight)} kg × {h.top.reps} · {DAYS[d.getDay()]} {d.getDate()} {MONTHS[d.getMonth()]}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[13px] tabular-nums ${
                      h.record ? "text-gold" : "text-blue"
                    }`}
                  >
                    {h.record ? `Record ${delta}` : delta}
                  </span>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function StatTile({ value, label, accent }: { value: number | undefined; label: string; accent?: boolean }) {
  return (
    <div className="px-5">
      <div className={`text-[30px] leading-none font-light tracking-[-0.03em] tabular-nums ${accent && value ? "text-gold" : ""}`}>
        {value ?? "–"}
      </div>
      <div className="mt-2.5 text-[12.5px] leading-snug text-muted">{label}</div>
    </div>
  );
}
