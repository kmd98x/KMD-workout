"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { ChevronRight, Trophy } from "lucide-react";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { DEFAULT_LIMITS, formatAmount, sumNutrients } from "@/features/food/lib/food";
import { formatNutrient } from "@/features/food/components/NutritionTable";
import { todayDayKey } from "@/features/food/lib/days";
import { ActiveStrengthScreen } from "@/features/logging/components/ActiveStrengthScreen";
import { useActiveWorkout } from "@/features/logging/context/ActiveWorkoutContext";
import { MuscleExercisesSheet } from "@/features/progress/components/MuscleExercisesSheet";
import { formatDuration, greeting, startOfWeek } from "@/shared/lib/date";
import { AppHeader } from "@/shared/ui/AppHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Copyright } from "@/shared/ui/Copyright";

const DAY = 24 * 60 * 60 * 1000;
const DAY_LABELS = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];

/** Muscle groups for "nog weinig getraind": the big groups only. */
const GROUPS: { label: string; ids: string[] }[] = [
  { label: "Borst", ids: ["chest"] },
  { label: "Schouders", ids: ["shoulders_front", "shoulders_side", "shoulders_rear"] },
  { label: "Rug", ids: ["lats", "upper_back", "lower_back"] },
  { label: "Billen", ids: ["glutes", "abductors"] },
  { label: "Quadriceps", ids: ["quadriceps"] },
  { label: "Hamstrings", ids: ["hamstrings"] },
  { label: "Buik", ids: ["abs", "obliques"] },
  { label: "Armen", ids: ["biceps", "triceps"] },
];

function Card({ title, href, children }: { title: string; href?: string; children: ReactNode }) {
  return (
    <section className="rounded-card bg-surface px-5 pt-4.5 pb-5">
      <div className="mb-3.5 flex items-center justify-between">
        <h2 className="text-[13px] font-medium text-muted">{title}</h2>
        {href && (
          <Link href={href} className="-mr-1 flex items-center gap-0.5 text-[13px] text-muted-2 hover:text-ink">
            Bekijk <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.8} />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function Bar({ pct, over }: { pct: number; over?: boolean }) {
  return (
    <div className="h-[3px] overflow-hidden rounded-full bg-surface-2">
      <div
        className={`h-full rounded-full ${over ? "bg-danger" : "bg-beige"}`}
        style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
      />
    </div>
  );
}

function daysAgo(ts: number): string {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const d = Math.round((start.getTime() - new Date(ts).setHours(0, 0, 0, 0)) / DAY);
  if (d <= 0) return "vandaag";
  if (d === 1) return "gisteren";
  return `${d} dagen geleden`;
}

function longToday(): string {
  return new Date().toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });
}

/** The routine that is "up next": the one done longest ago among the
 * routines you use; never-done routines only when nothing has been done. */
function nextRoutine(routines: Doc<"routines">[], sessions: Doc<"sessions">[]) {
  if (routines.length === 0) return null;
  const last = new Map<string, number>();
  for (const s of sessions) {
    if (!s.routineId) continue;
    if (!last.has(s.routineId)) last.set(s.routineId, s.ts);
  }
  const used = routines.filter((r) => last.has(r._id));
  if (used.length === 0) return { routine: routines[0], lastTs: null as number | null };
  const pick = used.reduce((a, b) => ((last.get(a._id) ?? 0) <= (last.get(b._id) ?? 0) ? a : b));
  return { routine: pick, lastTs: last.get(pick._id) ?? null };
}

/**
 * Home: what matters today at a glance, opened from the logo. This week's
 * trainings, the routine that is up next, today's food against the limits,
 * what got stronger, which muscles had little work, and the latest weight.
 */
export function HomeScreen() {
  const weekStartTs = useMemo(() => startOfWeek().getTime(), []);
  const today = useMemo(() => todayDayKey(), []);
  const { push } = useSheet();
  const { start, isActive } = useActiveWorkout();

  const week = useQuery(api.logging.getThisWeekSummary, { weekStartTs });
  const plan = useQuery(api.workout.listFoldersAndRoutines);
  const recent = usePaginatedQuery(api.logging.listRecentSessions, {}, { initialNumItems: 40 });
  const entries = useQuery(api.food.getDay, { date: today });
  const limits = useQuery(api.food.getLimits);
  const load = useQuery(api.stats.getMuscleLoadRange, { fromTs: weekStartTs, toTs: weekStartTs + 7 * DAY });
  const highlights = useQuery(api.logging.getWeekHighlights, { weekStartTs });
  const measurements = useQuery(api.measurements.list);

  // Week dots
  const trainedDays = new Set(week?.days ?? []);
  const todayIndex = (new Date().getDay() + 6) % 7;
  const dayKeys = DAY_LABELS.map((_, i) => {
    const d = new Date(weekStartTs + i * DAY + 12 * 60 * 60 * 1000);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  });

  const sessions = recent.results;
  const lastSession = sessions[0];
  const next = plan && recent.status !== "LoadingFirstPage" ? nextRoutine(plan.routines, sessions) : undefined;

  const totals = entries ? sumNutrients(entries.filter((e) => !e.valuesMissing)) : null;
  const lim = limits ?? DEFAULT_LIMITS;

  const weights = (measurements ?? []).filter((m) => m.weight !== undefined);
  const latest = weights[0];
  const previous = weights[1];

  const loadTotal = load ? Object.values(load.fine).reduce((a, b) => a + b, 0) : 0;
  const lowGroups =
    load && loadTotal > 0
      ? GROUPS.map((g) => ({ ...g, v: g.ids.reduce((a, id) => a + (load.fine[id] ?? 0), 0) }))
          .sort((a, b) => a.v - b.v)
          .slice(0, 3)
      : [];

  const startRoutine = (routine: Doc<"routines">) => {
    const startTs = Date.now();
    start(
      { title: routine.name, startTs },
      <ActiveStrengthScreen
        routineId={routine._id}
        routineName={routine.name}
        startTs={startTs}
        initialExercises={routine.exercises.map((ex) => ({
          ...ex,
          sets: ex.sets.map((s) => ({ ...s, done: false })),
        }))}
      />
    );
  };

  return (
    <div className="pb-6">
      <AppHeader />
      <p className="text-[14px] text-muted first-letter:uppercase">{longToday()}</p>
      <h1 className="mt-1 mb-7 text-[30px] leading-tight font-medium tracking-[-0.03em]">{greeting()}</h1>

      <div className="flex flex-col gap-3 md:grid md:grid-cols-2 md:items-start">
        <Card title="Deze week" href="/training">
          <div className="flex justify-between">
            {DAY_LABELS.map((label, i) => {
              const done = trainedDays.has(dayKeys[i]);
              const isToday = i === todayIndex;
              return (
                <div key={label} className="flex flex-col items-center gap-2">
                  <span className={`text-[11.5px] ${isToday ? "font-semibold text-ink" : "text-muted-2"}`}>{label}</span>
                  <span
                    aria-label={`${label}${done ? ": getraind" : ""}`}
                    className={`h-7 w-7 rounded-full ${done ? "bg-beige" : "bg-surface-2"} ${
                      isToday && !done ? "ring-1 ring-beige/60" : ""
                    }`}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-4 text-[14px] text-muted">
            {week === undefined ? (
              <Skeleton className="h-4 w-40" />
            ) : week.count === 0 ? (
              "Nog geen training deze week."
            ) : (
              `${week.count} ${week.count === 1 ? "training" : "trainingen"} deze week${
                lastSession ? ` · laatste ${daysAgo(lastSession.ts)}` : ""
              }`
            )}
          </div>
        </Card>

        <Card title="Aan de beurt" href={next ? `/routines/${next.routine._id}` : "/training"}>
          {next === undefined ? (
            <Skeleton className="h-20 w-full" />
          ) : next === null ? (
            <p className="text-[14px] text-muted">Maak een schema bij Training, dan zie je hier wat je volgende training is.</p>
          ) : (
            <>
              <div className="text-[20px] leading-tight font-medium tracking-tight">{next.routine.name}</div>
              <div className="mt-1 text-[13.5px] text-muted">
                {next.routine.exercises.length} oefeningen ·{" "}
                {next.lastTs ? `laatst ${daysAgo(next.lastTs)}` : "nog niet gedaan"}
              </div>
              <button
                type="button"
                disabled={isActive}
                onClick={() => startRoutine(next.routine)}
                className="mt-4.5 w-full rounded-[6px] bg-beige py-3.5 text-[15px] font-medium text-bg disabled:opacity-50"
              >
                {isActive ? "Je bent al aan het trainen" : "Workout starten"}
              </button>
            </>
          )}
        </Card>

        <Card title="Vandaag gegeten" href="/food">
          {totals === null ? (
            <Skeleton className="h-14 w-full" />
          ) : entries && entries.length === 0 ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-[14px] text-muted">Nog niets ingevuld vandaag.</p>
              <Link href="/food" className="shrink-0 rounded-[6px] bg-surface-2 px-4 py-2.5 text-[13.5px] font-medium text-ink">
                Eten toevoegen
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-baseline gap-2">
                <span className={`text-[30px] leading-none font-light tracking-[-0.03em] tabular-nums ${totals.kcal > lim.kcal ? "text-danger" : ""}`}>
                  {formatNutrient(totals.kcal)}
                </span>
                <span className="text-[13.5px] text-muted tabular-nums">van {formatAmount(lim.kcal)} kcal</span>
              </div>
              <div className="mt-3">
                <Bar pct={(totals.kcal / lim.kcal) * 100} over={totals.kcal > lim.kcal} />
              </div>
              <div className="mt-4 flex items-baseline justify-between text-[13.5px]">
                <span className="text-muted">Eiwit</span>
                <span className="tabular-nums">
                  {formatNutrient(totals.protein)} <span className="text-muted">/ {formatAmount(lim.protein)} g</span>
                </span>
              </div>
              <div className="mt-2">
                <Bar pct={(totals.protein / lim.protein) * 100} />
              </div>
            </>
          )}
        </Card>

        {highlights && highlights.items.length > 0 && (
          <Card title="Sterker geworden deze week" href="/progress">
            <ul className="flex flex-col gap-3">
              {highlights.items.slice(0, 3).map((h) => {
                const diff = h.assisted ? h.previous.weight - h.top.weight : h.top.weight - h.previous.weight;
                return (
                  <li key={`${h.sessionId}-${h.name}`} className="flex items-center gap-3">
                    <Trophy
                      className={`h-4.5 w-4.5 shrink-0 ${h.record ? "text-beige" : "text-muted-2"}`}
                      strokeWidth={1.8}
                      aria-label={h.record ? "Record" : undefined}
                    />
                    <span className="min-w-0 flex-1 truncate text-[15px]">{h.name}</span>
                    <span className="shrink-0 text-[13.5px] text-muted tabular-nums">
                      {formatAmount(h.top.weight, 1)} kg × {h.top.reps}
                      {diff > 0 ? (
                        <span className="ml-1.5 text-ink">
                          {h.assisted ? `${formatAmount(diff, 1)} kg minder hulp` : `+${formatAmount(diff, 1)} kg`}
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {lowGroups.length > 0 && (
          <Card title="Nog weinig getraind deze week">
            <div className="flex flex-wrap gap-2">
              {lowGroups.map((g) => (
                <button
                  key={g.label}
                  type="button"
                  onClick={() =>
                    push(
                      "muscle-exercises",
                      <MuscleExercisesSheet
                        label={g.label}
                        ids={g.ids}
                        share={
                          g.v > 0
                            ? `${Math.round((g.v / loadTotal) * 100)}% van je sets deze week`
                            : null
                        }
                      />
                    )
                  }
                  className="rounded-[6px] bg-surface-2 px-4 py-2.5 text-[14px] text-ink"
                >
                  {g.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] text-muted-2">Tik voor oefeningen die deze spieren trainen.</p>
          </Card>
        )}

        <Card title="Lichaam" href="/stats">
          {measurements === undefined ? (
            <Skeleton className="h-10 w-full" />
          ) : !latest ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-[14px] text-muted">Nog geen meting.</p>
              <Link href="/stats" className="shrink-0 rounded-[6px] bg-surface-2 px-4 py-2.5 text-[13.5px] font-medium text-ink">
                + Meting
              </Link>
            </div>
          ) : (
            <div className="flex items-baseline justify-between gap-3">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[30px] leading-none font-light tracking-[-0.03em] tabular-nums">
                  {formatAmount(latest.weight ?? 0, 1)}
                </span>
                <span className="text-[13.5px] text-muted">kg</span>
              </div>
              <div className="text-right text-[13px] text-muted tabular-nums">
                {previous && previous.weight !== undefined && latest.weight !== undefined ? (
                  <>
                    {latest.weight - previous.weight === 0
                      ? "gelijk"
                      : `${latest.weight > previous.weight ? "+" : "−"}${formatAmount(Math.abs(latest.weight - previous.weight), 1)} kg`}
                    <span className="block text-muted-2">
                      sinds {new Date(previous.ts).toLocaleDateString("nl-NL", { day: "numeric", month: "short" })}
                    </span>
                  </>
                ) : (
                  <span>gemeten {daysAgo(latest.ts)}</span>
                )}
              </div>
            </div>
          )}
          {latest?.bodyFat !== undefined && (
            <div className="mt-3.5 flex gap-5 text-[13px] text-muted tabular-nums">
              <span>Vet {formatAmount(latest.bodyFat, 1)}%</span>
              {latest.muscleMass !== undefined && <span>Spieren {formatAmount(latest.muscleMass, 1)} kg</span>}
            </div>
          )}
        </Card>

        {lastSession && (
          <Link
            href={`/sessions/${lastSession._id}`}
            className="flex items-center justify-between rounded-card bg-surface px-5 py-4.5"
          >
            <span className="min-w-0">
              <span className="block text-[13px] text-muted">Laatste training</span>
              <span className="mt-0.5 block truncate text-[15.5px] font-medium">
                {lastSession.routineName ?? (lastSession.type === "cardio" ? lastSession.cardioType ?? "Cardio" : "Training")}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[13px] text-muted tabular-nums">
              {daysAgo(lastSession.ts)} · {formatDuration(lastSession.durationSec)}
              <ChevronRight className="h-4 w-4" strokeWidth={1.8} />
            </span>
          </Link>
        )}
      </div>

      <Copyright className="mt-14 mb-2" />
    </div>
  );
}
