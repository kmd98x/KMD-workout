"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { ExerciseHistoryMatch } from "@/convex/exercises";
import { BarChart } from "@/shared/charts/BarChart";
import { formatFullDate, formatSec, formatShortDate } from "@/shared/lib/date";
import {
  EPLEY_MAX_REPS,
  estimated1RM,
  formatKg,
  isBetter,
  num,
  workingSets,
  type TopSet,
} from "@/shared/lib/records";
import { Segmented } from "@/shared/ui/Segmented";
import { SetTable } from "@/shared/ui/SetTable";
import { exInfo } from "../library/exInfo";
import { CARDIO, muscleLabel, nl } from "../library/library";
import { BodyMap } from "./BodyMap";
import { ExerciseDemo } from "./ExerciseDemo";
import { ExerciseThumb } from "./ExerciseThumb";
import { Alternatives, ExerciseFacts, GoalSuitability, TrainingParams } from "./ExerciseInsights";
import { AppHeader } from "@/shared/ui/AppHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { bodyWeightAt, liftedKg } from "@/shared/lib/volume";
import { BackBar } from "@/shared/ui/BackBar";

type Tab = "summary" | "history" | "info";
const TABS: { id: Tab; label: string }[] = [
  { id: "summary", label: "Overzicht" },
  { id: "history", label: "Geschiedenis" },
  { id: "info", label: "Meer info" },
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
  const { push, pop } = useSheet();
  const openExercise = (n: string) => {
    if (onBack) push(`exercise-detail-${n}`, <ExerciseDetailTabs name={n} onBack={pop} />);
    else router.push(`/exercises/${encodeURIComponent(n)}`);
  };

  return (
    <div className={onBack ? "px-4 pt-3 pb-6" : "pt-2"}>
      {!onBack && <AppHeader />}
      <BackBar onBack={() => (onBack ? onBack() : router.back())} inSheet={Boolean(onBack)} />

      <div className="mb-7 flex items-center gap-3.5">
        <ExerciseThumb name={name} />
        <h1 className="text-[26px] leading-tight font-medium tracking-[-0.03em]">{name}</h1>
      </div>

      <div className="mb-9">
        <Segmented label="Oefening" options={isCardio ? TABS.filter((t) => t.id !== "info") : TABS} value={tab} onChange={setTab} />
      </div>

      {tab === "summary" &&
        (isCardio ? (
          <CardioSummary matches={history?.matches} />
        ) : (
          <div className="md:grid md:grid-cols-2 md:items-start md:gap-6">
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
      {tab === "info" && !isCardio && (
        // What the exercise is and how to start with it: from the exercise
        // catalog, kept apart from the user's own records on "Overzicht".
        <div className="md:grid md:grid-cols-2 md:items-start md:gap-6">
          <div>
            <ExerciseFacts name={name} />
            <GoalSuitability key={`g-${name}`} name={name} />
          </div>
          <div>
            <TrainingParams key={`p-${name}`} name={name} />
            <Alternatives name={name} onOpen={openExercise} />
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mb-5 rounded-card bg-surface ${className}`}>{children}</div>;
}

function Row({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-line/70 px-6 py-4 text-[14.5px]">
      <span>{label}</span>
      <span className="text-right">
        <span className="tabular-nums">{value}</span>
        {note && <span className="text-[12.5px] text-muted tabular-nums"> · {note}</span>}
      </span>
    </div>
  );
}

function MuscleCard({ name, customByName }: { name: string; customByName: Record<string, { primaryMuscle: string }> }) {
  const info = exInfo(name, customByName);
  if (!info) {
    return (
      <Card className="px-6 py-5 text-[13.5px] text-muted">
        Voor deze oefening zijn nog geen spiergegevens bekend.
      </Card>
    );
  }
  return (
    <Card className="px-6 py-6">
      <div className="flex items-center gap-3.5">
        <BodyMap mode="roles" primary={info.p} secondary={info.s} size="sm" />
        <div className="min-w-0 flex-1 text-[13.5px] leading-normal">
          <div className="text-[13px] font-medium text-muted">Hoofdspier</div>
          {info.p.map((id) => (
            <Legend key={id} color="var(--color-muscle)" label={muscleLabel(id)} />
          ))}
          {info.s.length > 0 && (
            <>
              <div className="mt-2.5 text-[13px] font-medium text-muted">Hulpspieren</div>
              {info.s.map((id) => (
                <Legend key={id} color="color-mix(in srgb, var(--color-muscle) 45%, transparent)" label={muscleLabel(id)} />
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
  /** Best estimate of the first and of the latest session, with its set. */
  first1rm: { value: number; set: TopSet; ts: number } | null;
  latest1rm: { value: number; set: TopSet; ts: number } | null;
};

function computeStats(
  matchesDesc: ExerciseHistoryMatch[],
  assisted: boolean,
  weighings: { ts: number; weight?: number }[] = []
): Stats {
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
    // With help: what she really lifted, body weight minus the help.
    const bodyWeight = assisted ? bodyWeightAt(weighings, m.ts) : null;
    let volume = 0;
    let session1rm: { value: number; set: TopSet } | null = null;
    for (const set of sets) {
      if (!s.heaviest || isBetter(set, s.heaviest.set, assisted)) s.heaviest = { set, ts: m.ts };
      if (!s.mostReps || set.reps > s.mostReps.set.reps) s.mostReps = { set, ts: m.ts };
      const kg = liftedKg(set.weight, assisted, bodyWeight);
      if (kg !== null) volume += kg * set.reps;
      if (!assisted) {
        if (!s.bestSet || set.weight * set.reps > s.bestSet.set.weight * s.bestSet.set.reps) s.bestSet = { set, ts: m.ts };
        const orm = estimated1RM(set.weight, set.reps);
        if (orm !== null) {
          if (!s.best1rm || orm > s.best1rm.value) s.best1rm = { value: orm, set, ts: m.ts };
          if (session1rm === null || orm > session1rm.value) session1rm = { value: orm, set };
        }
      }
      const prev = byReps.get(set.reps);
      if (!prev || (assisted ? set.weight < prev.weight : set.weight > prev.weight)) {
        byReps.set(set.reps, { weight: set.weight, ts: m.ts });
      }
    }
    if (sets.length > 0 && (!assisted || bodyWeight !== null)) {
      s.volumes.push({ ts: m.ts, volume });
      if (!s.bestSession || volume > s.bestSession.volume) s.bestSession = { volume, ts: m.ts };
    }
    if (session1rm !== null) {
      if (!s.first1rm) s.first1rm = { ...session1rm, ts: m.ts };
      s.latest1rm = { ...session1rm, ts: m.ts };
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

/** Exercises where a machine or band can take part of your weight off. */
function canBeAssisted(name: string): boolean {
  return /chin|pull[\s-]?up|dip|optrek|assist/i.test(name);
}

function StrengthSummary({ name, matches }: { name: string; matches: ExerciseHistoryMatch[] | undefined }) {
  const pref = useQuery(api.exercises.getExercisePref, { name });
  const setAssisted = useMutation(api.exercises.setExerciseAssisted);
  const measurements = useQuery(api.measurements.list);

  if (matches === undefined || pref === undefined) return <div className="h-60 animate-pulse rounded-card bg-surface" />;
  const assisted = pref.assisted;
  const s = computeStats(matches, assisted, measurements ?? []);
  const held = longestHold(matches);
  const bodyWeight = measurements?.find((m) => m.weight !== undefined)?.weight ?? null;

  // "Met hulpgewicht" only makes sense for exercises done with help, like
  // chin-ups, pull-ups and dips. A setting that is already on stays visible.
  const toggle = !(assisted || canBeAssisted(name)) ? null : (
    <Card className="flex items-center gap-3 px-6 py-5">
      <div className="min-w-0 flex-1">
        <div className="text-[14.5px] font-medium">Met hulpgewicht</div>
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
    if (held) {
      return (
        <>
          <HoldRecords held={held} />
          {toggle}
        </>
      );
    }
    return (
      <>
        <Card className="px-6 py-10 text-center text-[14px] text-muted">
          <span className="mb-1 block text-[16px] font-semibold text-ink">Nog geen records</span>
          Doe deze oefening een paar keer, dan verschijnen je persoonlijke records hier.
        </Card>
        {toggle}
      </>
    );
  }

  const recent = s.volumes.slice(-8);

  return (
    <>
      {recent.length >= 2 && (
        <Card className="px-6 pt-6 pb-5">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-[17px] font-medium tracking-tight">Sessievolume</span>
            <span className="text-[12.5px] text-muted">
              {assisted ? "(lichaamsgewicht − hulp) × herh." : "gewicht × herhalingen"}
            </span>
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
        <div className="px-6 pt-6 pb-4 text-[17px] font-medium tracking-tight">Persoonlijke records</div>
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
            {s.bestSession && <Row label="Beste sessievolume" value={`${formatKg(s.bestSession.volume)} kg`} />}
          </>
        ) : (
          <>
            <Row label="Zwaarste gewicht" value={`${formatKg(s.heaviest.set.weight)} kg`} note={formatShortDate(s.heaviest.ts)} />
            {s.best1rm && (
              <Row
                label="Geschat maximum"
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
        <div className="flex items-baseline justify-between border-t border-line/70 px-6 py-4 text-[14.5px]">
          <span>Keer gedaan</span>
          <span className="tabular-nums">{s.times}</span>
        </div>
      </Card>

      {s.repRecords.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-6 pt-6 pb-4 text-[17px] font-medium tracking-tight">Records per aantal herhalingen</div>
          <div className="flex justify-between border-t border-line/70 px-6 py-3 text-[12.5px] text-muted">
            <span>Herhalingen</span>
            <span>{assisted ? "Minste hulpgewicht" : "Zwaarste gewicht"}</span>
          </div>
          {s.repRecords.map((r) => (
            <div key={r.reps} className="flex items-baseline justify-between border-t border-line/70 px-6 py-4 text-[14.5px]">
              <span className="tabular-nums">{r.reps}</span>
              <span className="tabular-nums">
                <span>{formatKg(r.weight)} kg</span>
                <span className="text-[12px] text-muted"> · {formatShortDate(r.ts)}</span>
              </span>
            </div>
          ))}
        </Card>
      )}

      {!assisted && s.best1rm && <SelfComparison s={s} bodyWeight={bodyWeight} />}

      {held && <HoldRecords held={held} />}
      {toggle}
    </>
  );
}

type Held = { sec: number; weight: number; ts: number; times: number; totalSec: number };

/** For exercises done on time (wall sit, plank …): the longest set ever,
 * and how often and how long in total. Warm-ups don't count. */
function longestHold(matches: ExerciseHistoryMatch[]): Held | null {
  let best: Held | null = null;
  let times = 0;
  let totalSec = 0;
  for (const m of matches) {
    let any = false;
    for (const set of m.sets) {
      if (set.warmup) continue;
      const sec = num(set.sec);
      if (sec <= 0) continue;
      any = true;
      totalSec += sec;
      if (!best || sec > best.sec) best = { sec, weight: num(set.weight), ts: m.ts, times: 0, totalSec: 0 };
    }
    if (any) times++;
  }
  return best && { ...best, times, totalSec };
}

function HoldRecords({ held }: { held: Held }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-6 pt-6 pb-4 text-[17px] font-medium tracking-tight">Persoonlijke records</div>
      <Row
        label="Langste tijd"
        value={formatSec(held.sec)}
        note={`${held.weight > 0 ? `met ${formatKg(held.weight)} kg · ` : ""}${formatShortDate(held.ts)}`}
      />
      <Row label="Keer gedaan" value={`${held.times}`} />
      <Row label="Totale tijd" value={formatSec(held.totalSec)} />
    </Card>
  );
}

const kgMax = (n: number) => `${formatKg(Math.round(n * 10) / 10)} kg`;

/** "Vergeleken met jezelf": the strongest set of the latest session next to
 * that of the first session, each converted to an estimated maximum for one
 * repetition so sets with different rep counts can be compared. Every number
 * shows the set it came from. */
function SelfComparison({ s, bodyWeight }: { s: Stats; bodyWeight: number | null }) {
  const [open, setOpen] = useState(false);
  const latest = s.latest1rm;
  const first = s.first1rm;
  const best = s.best1rm;
  if (!latest || !best) return null;
  const compare = first && first.ts !== latest.ts ? first : null;
  const pct = compare ? Math.round(((latest.value - compare.value) / compare.value) * 100) : null;

  const line = (label: string, e: { value: number; set: TopSet; ts: number }) => (
    <div className="border-t border-line/70 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[14.5px]">
          {label} <span className="text-muted">· {formatShortDate(e.ts)}</span>
        </span>
        <span className="text-[14.5px] tabular-nums">
          {formatKg(e.set.weight)} kg × {e.set.reps}
        </span>
      </div>
      <div className="mt-1 text-right text-[13px] text-muted tabular-nums">
        komt neer op ± {kgMax(e.value)} voor 1 herhaling
      </div>
    </div>
  );

  return (
    <Card className="px-6 pt-6 pb-2">
      <h3 className="text-[17px] font-medium tracking-tight">Vergeleken met jezelf</h3>
      <p className="mt-1.5 mb-4 text-[13.5px] leading-snug text-muted">
        Je sterkste set van de laatste keer{compare ? ", naast die van je eerste keer" : ""}.
      </p>

      {line("Laatste keer", latest)}
      {compare && line("Eerste keer", compare)}

      {pct !== null && (
        <div className="border-t border-line/70 py-4 text-[14.5px]">
          {pct > 0 ? (
            <>
              Je bent <span className="font-medium text-green tabular-nums">{pct}% sterker</span> dan je eerste keer.
            </>
          ) : pct < 0 ? (
            <>
              Je zit <span className="tabular-nums">{Math.abs(pct)}%</span> onder je eerste keer.
            </>
          ) : (
            "Je bent even sterk als je eerste keer."
          )}
        </div>
      )}

      <div className="border-t border-line/70 py-4">
        <div className="flex items-baseline justify-between gap-3 text-[14.5px]">
          <span>Ten opzichte van je lichaamsgewicht</span>
          {bodyWeight ? (
            <span className="tabular-nums">
              {(best.value / bodyWeight).toLocaleString("nl-NL", { maximumFractionDigits: 2, minimumFractionDigits: 2 })} ×
            </span>
          ) : null}
        </div>
        <div className="mt-1 text-[13px] text-muted tabular-nums">
          {bodyWeight
            ? `Je beste schatting (${kgMax(best.value)}) gedeeld door je gewicht (${formatKg(bodyWeight)} kg).`
            : "Vul je gewicht in bij Lichaam, dan reken ik dit voor je uit."}
        </div>
      </div>

      <div className="border-t border-line/70">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full items-center justify-between py-4 text-left text-[14px] text-muted hover:text-ink"
        >
          Hoe is dit berekend?
          <span className="text-[18px] leading-none">{open ? "–" : "+"}</span>
        </button>
        {open && (
          <div className="pb-4 text-[13.5px] leading-relaxed text-muted">
            <p>
              Sets met een ander aantal herhalingen kun je niet zomaar naast elkaar leggen: {formatKg(latest.set.weight)} kg
              voor 8 herhalingen is zwaarder dan {formatKg(latest.set.weight)} kg voor 5. Daarom reken ik elke set om
              naar wat je ongeveer één keer zou kunnen tillen.
            </p>
            <p className="mt-2.5 text-ink tabular-nums">
              gewicht × (1 + herhalingen ÷ 30)
              <br />
              {formatKg(latest.set.weight)} × (1 + {latest.set.reps} ÷ 30) = {kgMax(latest.value)}
            </p>
            <p className="mt-2.5">
              Dit is een schatting (de formule van Epley), geen gemeten maximum. Ze klopt het best bij weinig
              herhalingen, dus sets met meer dan {EPLEY_MAX_REPS} herhalingen tellen hier niet mee. Je wordt alleen met
              jezelf vergeleken, niet met anderen.
            </p>
          </div>
        )}
      </div>
    </Card>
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
      <div className="px-6 pt-6 pb-4 text-[17px] font-medium tracking-tight">Totaal</div>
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
        <span className="mb-1.5 block text-lg font-semibold text-muted">Nog geen geschiedenis.</span>
        Zodra je deze oefening doet, zie je hier elke training terug.
      </div>
    );
  }
  return (
    <div>
      {matches.map((m) => (
        <Link key={`${m.sessionId}-${m.ts}`} href={`/sessions/${m.sessionId}`} className="mb-4 block">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[14.5px] font-semibold text-ink">{m.routineName ?? "Training"}</span>
            <span className="text-[12px] text-muted-2">{formatFullDate(m.ts)}</span>
          </div>
          <SetTable sets={m.sets} cardio={m.cardio} />
        </Link>
      ))}
    </div>
  );
}
