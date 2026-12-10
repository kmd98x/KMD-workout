"use client";

import { useQuery } from "convex/react";
import { ArrowUp, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { startOfWeek } from "@/shared/lib/date";
import { formatKg } from "@/shared/lib/records";
import { Chip } from "@/shared/ui/Chip";
import { BodyTab } from "@/features/stats/components/BodyTab";
import { SetsTab } from "@/features/stats/components/SetsTab";
import { TrendsTab } from "@/features/stats/components/TrendsTab";
import { RhythmChart } from "./RhythmChart";
import { SessionHistoryList } from "./SessionHistoryList";
import { StrengthPerExerciseChart } from "./StrengthPerExerciseChart";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const DAYS = ["zo", "ma", "di", "wo", "do", "vr", "za"];
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

type Tab = "overview" | "strength" | "muscles";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overzicht" },
  { id: "strength", label: "Kracht" },
  { id: "muscles", label: "Spiergroepen" },
];

/** "Prestaties": how training is going — this week at a glance, strength
 * over time, and sets per muscle group. */
export function ProgressScreen() {
  const [tab, setTab] = useState<Tab>("overview");
  const [weekOffset, setWeekOffset] = useState(0);
  const weekStartTs = startOfWeek().getTime() + weekOffset * WEEK_MS;

  return (
    <div className="pt-2">
      <h1 className="pt-6.5 pb-4.5 text-[26px] font-extrabold tracking-tight">Prestaties</h1>
      <div className="mb-5 flex gap-2">
        {TABS.map((t) => (
          <Chip key={t.id} active={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </Chip>
        ))}
      </div>

      {tab === "overview" && <Overview />}
      {tab === "strength" && (
        <>
          <StrengthPerExerciseChart />
          <div className="mb-3 text-[12.5px] font-bold uppercase tracking-wide text-muted">
            Deze week vs. vorige week
          </div>
          <TrendsTab />
          <div className="mt-6">
            <RhythmChart />
          </div>
        </>
      )}
      {tab === "muscles" && (
        <>
          <SetsTab weekStartTs={weekStartTs} offset={weekOffset} onOffsetChange={setWeekOffset} />
          <div className="mt-6 mb-1 text-[12.5px] font-bold uppercase tracking-wide text-muted">
            Spierkaart van deze week
          </div>
          <BodyTab weekStartTs={weekStartTs} offset={weekOffset} onOffsetChange={setWeekOffset} hideNav />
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
        <span className="mb-1.5 block text-lg font-bold text-muted">Nog geen gegevens.</span>
        Als je een paar trainingen hebt gedaan, zie je hier je voortgang.
      </div>
    );
  }

  return (
    <div className="md:grid md:grid-cols-2 md:items-start md:gap-6">
      <div>
        <div className="mb-4 grid grid-cols-3 gap-2.5">
          <StatTile value={weekSummary?.count} label="trainingen deze week" />
          <StatTile value={totalSessions} label="trainingen in totaal" />
          <StatTile value={highlights?.records} label="nieuwe records deze week" accent />
        </div>

        <div className="mb-6 overflow-hidden rounded-card bg-surface">
          <div className="px-4 pt-3.5 pb-3">
            <div className="text-[16px] font-bold">Sterker dan de vorige keer</div>
            <div className="text-[12.5px] text-muted">Deze week, vergeleken met dezelfde training daarvoor</div>
          </div>
          {highlights === undefined ? (
            <div className="mx-4 mb-4 h-20 animate-pulse rounded-xl bg-surface-2" />
          ) : highlights.items.length === 0 ? (
            <p className="border-t border-line px-4 py-3.5 text-[13.5px] text-muted">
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
                  className="flex items-center gap-3 border-t border-line px-4 py-3"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      h.record ? "bg-[#ffd60a]/15 text-[#ffd60a]" : "bg-blue-dim text-blue"
                    }`}
                  >
                    {h.record ? <Trophy className="h-4.5 w-4.5" strokeWidth={2.2} /> : <ArrowUp className="h-4.5 w-4.5" strokeWidth={2.4} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-semibold">{h.name}</div>
                    <div className="text-[12.5px] text-muted tabular-nums">
                      {formatKg(h.top.weight)} kg × {h.top.reps} · {DAYS[d.getDay()]} {d.getDate()} {MONTHS[d.getMonth()]}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-2 py-1 text-[12px] font-bold tabular-nums ${
                      h.record ? "bg-[#ffd60a]/15 text-[#ffd60a]" : "bg-blue-dim text-[#7fb1ff]"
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

      <div>
        <div className="mb-3 text-[12.5px] font-bold uppercase tracking-wide text-muted">Recente trainingen</div>
        <SessionHistoryList />
      </div>
    </div>
  );
}

function StatTile({ value, label, accent }: { value: number | undefined; label: string; accent?: boolean }) {
  return (
    <div className="rounded-card bg-surface px-3 py-3.5">
      <div className={`text-[26px] font-extrabold tracking-tight tabular-nums ${accent && value ? "text-[#ffd60a]" : ""}`}>
        {value ?? "–"}
      </div>
      <div className="mt-0.5 text-[11.5px] leading-tight text-muted">{label}</div>
    </div>
  );
}
