"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { ExerciseHistoryMatch } from "@/convex/exercises";
import { BarChart } from "@/shared/charts/BarChart";
import { formatFullDate, formatShortDate } from "@/shared/lib/date";
import {
  EPLEY_MAX_REPS,
  estimated1RM,
  formatKg,
  isBetter,
  workingSets,
  type TopSet,
} from "@/shared/lib/records";
import { Chip } from "@/shared/ui/Chip";
import { BackIcon } from "@/shared/ui/icons";
import { SetTable } from "@/shared/ui/SetTable";
import { exInfo } from "../library/exInfo";
import { CARDIO, muscleLabel, nl } from "../library/library";
import { BodyMap } from "./BodyMap";
import { ExerciseDemo } from "./ExerciseDemo";
import { ExerciseThumb } from "./ExerciseThumb";

type Tab = "summary" | "history";
const TABS: { id: Tab; label: string }[] = [
  { id: "summary", label: "Overzicht" },
  { id: "history", label: "Geschiedenis" },
];

/** How many past sessions of one exercise the page looks at. */
const HISTORY_LIMIT = 200;

/**
 * Exercise page: muscles, records and progress (Overview) and every past
 * session (History). Used both as the `/exercises/[name]` route and pushed
 * as a sheet from inside a workout — then `onBack` is the sheet's `pop`.
 */
export function ExerciseDetailTabs({ name, onBack }: { name: string; onBack?: () => void }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("summary");
  const history = useQuery(api.exercises.getExerciseHistory, { name, limit: HISTORY_LIMIT });
  const customExercises = useQuery(api.exercises.listCustomExercises) ?? [];
  const customByName = Object.fromEntries(customExercises.map((c) => [c.name, { primaryMuscle: c.primaryMuscle }]));
  const isCardio = CARDIO.includes(name);

  return (
    <div className={onBack ? "px-4 pt-3 pb-6" : "pt-2"}>
      <button
        type="button"
        onClick={() => (onBack ? onBack() : router.back())}
        className="mb-2 -ml-1.5 flex items-center gap-1 rounded-lg px-1.5 py-2 text-[15px] font-semibold text-muted"
      >
        <BackIcon />
        Terug
      </button>

      <div className="mb-4 flex items-center gap-3">
        <ExerciseThumb name={name} />
        <h1 className="text-[22px] font-extrabold tracking-tight">{name}</h1>
      </div>

      <div className="mb-4 flex gap-2">
        {TABS.map((t) => (
          <Chip key={t.id} small active={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </Chip>
        ))}
      </div>

      {tab === "summary" &&
        (isCardio ? (
          <CardioSummary matches={history?.matches} />
        ) : (
          <div className="md:grid md:grid-cols-2 md:items-start md:gap-4">
            <div>
              <ExerciseDemo name={name} />
              <MuscleCard name={name} customByName={customByName} />
            </div>
            <div>
              <StrengthSummary name={name} matches={history?.matches} />
            </div>
          </div>
        ))}
      {tab === "history" && <HistoryTab matches={history?.matches} />}
    </div>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mb-3 rounded-card bg-surface ${className}`}>{children}</div>;
}

function Row({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-line px-4 py-3 text-[14px]">
      <span>{label}</span>
      <span className="text-right">
        <b className="text-[#7fb1ff] tabular-nums">{value}</b>
        {note && <span className="text-[12px] text-muted tabular-nums"> · {note}</span>}
      </span>
    </div>
  );
}

function MuscleCard({ name, customByName }: { name: string; customByName: Record<string, { primaryMuscle: string }> }) {
  const info = exInfo(name, customByName);
  if (!info) {
    return (
      <Card className="px-4 py-3.5 text-[13.5px] text-muted">
        Voor deze oefening zijn nog geen spiergegevens bekend.
      </Card>
    );
  }
  return (
    <Card className="px-4 py-3.5">
      <div className="flex items-center gap-3.5">
        <BodyMap mode="roles" primary={info.p} secondary={info.s} size="sm" />
        <div className="min-w-0 flex-1 text-[13.5px] leading-normal">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Hoofdspier</div>
          {info.p.map((id) => (
            <Legend key={id} color="#2f80ff" label={muscleLabel(id)} />
          ))}
          {info.s.length > 0 && (
            <>
              <div className="mt-2.5 text-[11px] font-bold uppercase tracking-wider text-muted">Hulpspieren</div>
              {info.s.map((id) => (
                <Legend key={id} color="#2a5ca8" label={muscleLabel(id)} />
              ))}
            </>
          )}
          {info.region !== "Custom" && (
            <div className="mt-2.5 text-[12px] text-muted">
              {nl(info.region)} · {nl(info.mv)}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />
      {label}
    </div>
  );
}

type Stats = {
  times: number;
  heaviest: { set: TopSet; ts: number } | null;
  best1rm: { value: number; set: TopSet; ts: number } | null;
  bestSet: { set: TopSet; ts: number } | null;
  bestSession: { volume: number; ts: number } | null;
  mostReps: { set: TopSet; ts: number } | null;
  repRecords: { reps: number; weight: number; ts: number }[];
  volumes: { ts: number; volume: number }[];
  first1rm: { value: number; ts: number } | null;
  latest1rm: { value: number; ts: number } | null;
};

function computeStats(matchesDesc: ExerciseHistoryMatch[], assisted: boolean): Stats {
  const asc = [...matchesDesc].reverse();
  const s: Stats = {
    times: asc.length,
    heaviest: null,
    best1rm: null,
    bestSet: null,
    bestSession: null,
    mostReps: null,
    repRecords: [],
    volumes: [],
    first1rm: null,
    latest1rm: null,
  };
  const byReps = new Map<number, { weight: number; ts: number }>();
  for (const m of asc) {
    const sets = workingSets(m.sets, assisted);
    let volume = 0;
    let session1rm: number | null = null;
    for (const set of sets) {
      if (!s.heaviest || isBetter(set, s.heaviest.set, assisted)) s.heaviest = { set, ts: m.ts };
      if (!s.mostReps || set.reps > s.mostReps.set.reps) s.mostReps = { set, ts: m.ts };
      if (!assisted) {
        volume += set.weight * set.reps;
        if (!s.bestSet || set.weight * set.reps > s.bestSet.set.weight * s.bestSet.set.reps) s.bestSet = { set, ts: m.ts };
        const orm = estimated1RM(set.weight, set.reps);
        if (orm !== null) {
          if (!s.best1rm || orm > s.best1rm.value) s.best1rm = { value: orm, set, ts: m.ts };
          if (session1rm === null || orm > session1rm) session1rm = orm;
        }
      }
      const prev = byReps.get(set.reps);
      if (!prev || (assisted ? set.weight < prev.weight : set.weight > prev.weight)) {
        byReps.set(set.reps, { weight: set.weight, ts: m.ts });
      }
    }
    if (!assisted && sets.length > 0) {
      s.volumes.push({ ts: m.ts, volume });
      if (!s.bestSession || volume > s.bestSession.volume) s.bestSession = { volume, ts: m.ts };
    }
    if (session1rm !== null) {
      if (!s.first1rm) s.first1rm = { value: session1rm, ts: m.ts };
      s.latest1rm = { value: session1rm, ts: m.ts };
    }
  }
  // Only rep counts that are a real record: no set with MORE reps used the
  // same or a better weight (otherwise that set beats this one too).
  const reps = [...byReps.keys()].sort((a, b) => b - a);
  let bestSoFar: number | null = null;
  for (const r of reps) {
    const { weight, ts } = byReps.get(r)!;
    if (bestSoFar === null || (assisted ? weight < bestSoFar : weight > bestSoFar)) {
      s.repRecords.unshift({ reps: r, weight, ts });
      bestSoFar = weight;
    }
  }
  return s;
}

function StrengthSummary({ name, matches }: { name: string; matches: ExerciseHistoryMatch[] | undefined }) {
  const pref = useQuery(api.exercises.getExercisePref, { name });
  const setAssisted = useMutation(api.exercises.setExerciseAssisted);
  const measurements = useQuery(api.measurements.list);

  if (matches === undefined || pref === undefined) return <div className="h-60 animate-pulse rounded-card bg-surface" />;
  const assisted = pref.assisted;
  const s = computeStats(matches, assisted);
  const bodyWeight = measurements?.find((m) => m.weight !== undefined)?.weight ?? null;

  const toggle = (
    <Card className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[14.5px] font-semibold">Met hulpgewicht</div>
        <div className="text-[12.5px] text-muted">Zoals een chin-up met hulp: minder kg is sterker</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={assisted}
        aria-label="Oefening met hulpgewicht"
        onClick={() => setAssisted({ name, assisted: !assisted })}
        className={`relative h-7.5 w-12.5 shrink-0 rounded-full transition-colors ${assisted ? "bg-green" : "bg-surface-2"}`}
      >
        <span
          className={`absolute top-0.75 h-6 w-6 rounded-full bg-white transition-all ${assisted ? "left-5.75" : "left-0.75"}`}
        />
      </button>
    </Card>
  );

  if (s.times === 0 || !s.heaviest) {
    return (
      <>
        <Card className="px-4 py-6 text-center text-[14px] text-muted">
          <span className="mb-1 block text-[16px] font-bold text-ink">Nog geen records</span>
          Doe deze oefening een paar keer, dan verschijnen je persoonlijke records hier.
        </Card>
        {toggle}
      </>
    );
  }

  const recent = s.volumes.slice(-8);

  return (
    <>
      {!assisted && recent.length >= 2 && (
        <Card className="px-4 pt-3.5 pb-3">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-[15.5px] font-bold">Sessievolume</span>
            <span className="text-[12.5px] text-muted">gewicht × herhalingen</span>
          </div>
          <BarChart
            points={recent.map((v, i) => ({
              label: formatShortDate(v.ts),
              value: Math.round(v.volume * 10) / 10,
              highlighted: i === recent.length - 1,
            }))}
            formatValue={(v) => formatKg(v)}
          />
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="px-4 pt-3.5 pb-2.5 text-[15.5px] font-bold">Persoonlijke records</div>
        {assisted ? (
          <>
            <Row
              label="Minste hulpgewicht"
              value={`${formatKg(s.heaviest.set.weight)} kg`}
              note={`${s.heaviest.set.reps} herh. · ${formatShortDate(s.heaviest.ts)}`}
            />
            {s.mostReps && (
              <Row
                label="Meeste herhalingen"
                value={`${s.mostReps.set.reps}`}
                note={`met ${formatKg(s.mostReps.set.weight)} kg`}
              />
            )}
          </>
        ) : (
          <>
            <Row label="Zwaarste gewicht" value={`${formatKg(s.heaviest.set.weight)} kg`} note={formatShortDate(s.heaviest.ts)} />
            {s.best1rm && (
              <Row
                label="Geschatte 1RM"
                value={`${formatKg(s.best1rm.value)} kg`}
                note={`${formatKg(s.best1rm.set.weight)} × ${s.best1rm.set.reps}`}
              />
            )}
            {s.bestSet && (
              <Row
                label="Beste set"
                value={`${formatKg(s.bestSet.set.weight)} kg × ${s.bestSet.set.reps}`}
                note={`${formatKg(s.bestSet.set.weight * s.bestSet.set.reps)} kg`}
              />
            )}
            {s.bestSession && <Row label="Beste sessievolume" value={`${formatKg(s.bestSession.volume)} kg`} />}
          </>
        )}
        <div className="flex items-baseline justify-between border-t border-line px-4 py-3 text-[14px]">
          <span>Keer gedaan</span>
          <b className="tabular-nums">{s.times}</b>
        </div>
      </Card>

      {s.repRecords.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-4 pt-3.5 pb-2.5 text-[15.5px] font-bold">Records per aantal herhalingen</div>
          <div className="flex justify-between border-t border-line px-4 py-2 text-[10.5px] font-bold uppercase tracking-wider text-muted">
            <span>Herhalingen</span>
            <span>{assisted ? "Minste hulpgewicht" : "Zwaarste gewicht"}</span>
          </div>
          {s.repRecords.map((r) => (
            <div key={r.reps} className="flex items-baseline justify-between border-t border-line px-4 py-2.75 text-[14px]">
              <span className="tabular-nums">{r.reps}</span>
              <span className="tabular-nums">
                <b>{formatKg(r.weight)} kg</b>
                <span className="text-[12px] text-muted"> · {formatShortDate(r.ts)}</span>
              </span>
            </div>
          ))}
        </Card>
      )}

      {!assisted && s.best1rm && (
        <Card className="px-4 pt-3.5 pb-4">
          <div className="text-[15.5px] font-bold">Vergeleken met jezelf</div>
          <div className="mt-3 grid grid-cols-2">
            <div>
              <div className="text-[12.5px] text-muted">Geschatte 1RM nu</div>
              <div className="text-[22px] font-extrabold tabular-nums">{formatKg(s.latest1rm?.value ?? s.best1rm.value)} kg</div>
              {s.first1rm && s.latest1rm && s.latest1rm.ts !== s.first1rm.ts && (
                <div className="text-[12px] text-muted tabular-nums">
                  eerste keer {formatKg(s.first1rm.value)} kg ({formatShortDate(s.first1rm.ts)})
                </div>
              )}
            </div>
            <div className="border-l border-line pl-3.5">
              <div className="text-[12.5px] text-muted">Relatieve kracht</div>
              {bodyWeight ? (
                <>
                  <div className="text-[22px] font-extrabold tabular-nums">
                    {(s.best1rm.value / bodyWeight).toLocaleString("nl-NL", { maximumFractionDigits: 2, minimumFractionDigits: 2 })} ×
                  </div>
                  <div className="text-[12px] text-muted">je lichaamsgewicht ({formatKg(bodyWeight)} kg)</div>
                </>
              ) : (
                <div className="mt-1 text-[12.5px] text-muted">Vul je gewicht in bij Lichaam</div>
              )}
            </div>
          </div>
          {s.first1rm && s.latest1rm && s.latest1rm.ts !== s.first1rm.ts && (
            <ProgressLine first={s.first1rm.value} latest={s.latest1rm.value} />
          )}
          <p className="mt-3 text-[11.5px] leading-snug text-muted-2">
            1RM = geschat maximum voor 1 herhaling, met de Epley-formule: gewicht × (1 + herhalingen ÷ 30). Alleen sets
            tot {EPLEY_MAX_REPS} herhalingen tellen mee, omdat de schatting daarboven onbetrouwbaar wordt. Je wordt alleen
            met jezelf vergeleken.
          </p>
        </Card>
      )}

      {toggle}
    </>
  );
}

function ProgressLine({ first, latest }: { first: number; latest: number }) {
  const pct = Math.round(((latest - first) / first) * 100);
  const text =
    pct > 0 ? `${pct}% sterker dan je eerste keer` : pct < 0 ? `${Math.abs(pct)}% minder dan je eerste keer` : "Even sterk als je eerste keer";
  return (
    <div
      className={`mt-3 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold ${
        pct > 0 ? "bg-blue-dim text-[#7fb1ff]" : "bg-surface-2 text-muted"
      }`}
    >
      {text}
    </div>
  );
}

function CardioSummary({ matches }: { matches: ExerciseHistoryMatch[] | undefined }) {
  if (matches === undefined) return <div className="h-32 animate-pulse rounded-card bg-surface" />;
  let longest = 0;
  let totalMin = 0;
  for (const m of matches) {
    for (const s of m.sets) {
      const min = Number(s.min) || 0;
      if (min > longest) longest = min;
      totalMin += min;
    }
  }
  return (
    <Card className="overflow-hidden">
      <div className="px-4 pt-3.5 pb-2.5 text-[15.5px] font-bold">Totaal</div>
      <Row label="Keer gedaan" value={`${matches.length}`} />
      <Row label="Langste sessie" value={longest ? `${longest} min` : "–"} />
      <Row label="Totale tijd" value={totalMin ? `${totalMin} min` : "–"} />
    </Card>
  );
}

function HistoryTab({ matches }: { matches: ExerciseHistoryMatch[] | undefined }) {
  if (matches === undefined) return <div className="h-32 animate-pulse rounded-card bg-surface" />;
  if (matches.length === 0) {
    return (
      <div className="py-8 text-center text-[14px] text-muted-2">
        <span className="mb-1.5 block text-lg font-bold text-muted">Nog geen geschiedenis.</span>
        Zodra je deze oefening doet, zie je hier elke training terug.
      </div>
    );
  }
  return (
    <div>
      {matches.map((m) => (
        <Link key={`${m.sessionId}-${m.ts}`} href={`/sessions/${m.sessionId}`} className="mb-4 block">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[14.5px] font-bold text-ink">{m.routineName ?? "Training"}</span>
            <span className="text-[12px] text-muted-2">{formatFullDate(m.ts)}</span>
          </div>
          <SetTable sets={m.sets} cardio={m.cardio} />
        </Link>
      ))}
    </div>
  );
}
