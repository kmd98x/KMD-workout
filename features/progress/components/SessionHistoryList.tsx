"use client";

import { usePaginatedQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { intensityLabel } from "@/features/logging/lib/intensity";
import { formatDuration, formatMonthTitle, formatTimeRange } from "@/shared/lib/date";
import { realExerciseCount } from "@/shared/lib/exerciseNumber";

const WEEKDAY = ["zo", "ma", "di", "wo", "do", "vr", "za"];

/**
 * "Recente trainingen": per month a quiet card, and per training a square
 * date tile on the left (weekday above the day of the month), then the name, when (from–to and how
 * long) and what was done. Lots of air on purpose (Martina: luxe is
 * belangrijk).
 */
export function SessionHistoryList() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.logging.listRecentSessions,
    {},
    { initialNumItems: 20 }
  );

  if (status === "LoadingFirstPage") {
    return <div className="h-32 animate-pulse rounded-card bg-surface" />;
  }

  if (results.length === 0) {
    return (
      <div className="py-8 text-center text-[14px] text-muted-2">
        Nog geen trainingen.
      </div>
    );
  }

  // Newest first, grouped by month.
  const months: { key: string; title: string; sessions: Doc<"sessions">[] }[] = [];
  for (const s of results) {
    const d = new Date(s.ts);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const last = months[months.length - 1];
    if (last?.key === key) last.sessions.push(s);
    else months.push({ key, title: formatMonthTitle(s.ts), sessions: [s] });
  }

  return (
    <div>
      {months.map((m, i) => (
        <section key={m.key} className={i > 0 ? "mt-10" : ""} aria-label={m.title}>
          <h3 className="mb-3.5 px-1 text-[13px] text-muted">{m.title}</h3>
          <div className="rounded-card bg-surface px-6">
            {m.sessions.map((s, j) => (
              <SessionRow key={s._id} session={s} first={j === 0} />
            ))}
          </div>
        </section>
      ))}
      {status === "CanLoadMore" && (
        <button
          type="button"
          onClick={() => loadMore(20)}
          className="mt-6 w-full py-3 text-[14px] text-muted hover:text-ink"
        >
          Meer laden
        </button>
      )}
      {status === "LoadingMore" && <div className="mt-6 h-24 animate-pulse rounded-card bg-surface" />}
    </div>
  );
}

function SessionRow({ session, first }: { session: Doc<"sessions">; first: boolean }) {
  const isStrength = session.type === "strength";
  const title = isStrength
    ? (session.routineName ?? "Training")
    : (session.cardioType ?? "Cardio");
  const d = new Date(session.ts);

  const durationSec = session.durationSec || (session.duration ? session.duration * 60 : 0);
  const when = [formatTimeRange(session.ts, durationSec), durationSec ? formatDuration(durationSec) : ""].filter(
    Boolean,
  );

  let what: string[];
  if (isStrength) {
    const exercises = session.exercises ?? [];
    const setCount = exercises.reduce((sum, ex) => sum + ex.sets.filter((s) => !s.warmup).length, 0);
    // Warm-up-only exercises don't count (Martina: 8 exercises with 3
    // warm-ups are 5 exercises).
    const exerciseCount = realExerciseCount(exercises);
    what = [
      `${exerciseCount} ${exerciseCount === 1 ? "oefening" : "oefeningen"}`,
      `${setCount} ${setCount === 1 ? "set" : "sets"}`,
    ];
  } else {
    what = [intensityLabel(session.intensity, true)];
  }

  return (
    <Link
      href={`/sessions/${session._id}`}
      className={`flex items-center gap-5 py-6 ${first ? "" : "border-t border-line/60"}`}
    >
      <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-[14px] bg-surface-2">
        <div className="text-[11.5px] leading-none text-muted">{WEEKDAY[d.getDay()]}</div>
        <div className="mt-1.5 text-[21px] leading-none font-light text-ink tabular-nums">{d.getDate()}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[16px] leading-tight font-medium tracking-tight text-ink">{title}</div>
        {when.length > 0 && <div className="mt-2 text-[13px] text-muted tabular-nums">{dotted(when)}</div>}
        <div className="mt-1 text-[12.5px] text-muted-2">{dotted(what)}</div>
        {session.warmupSec !== undefined && session.warmupSec < durationSec && (
          <MiniSplit warmupSec={session.warmupSec} durationSec={durationSec} />
        )}
      </div>
    </Link>
  );
}

/** Warm-up and training as one thin bar, like after a workout but small:
 * the warm-up minutes on the left, the training on the right. */
function MiniSplit({ warmupSec, durationSec }: { warmupSec: number; durationSec: number }) {
  const share = Math.min(92, Math.max(8, (warmupSec / durationSec) * 100));
  return (
    <div className="mt-3 max-w-56">
      <div aria-hidden="true" className="flex h-0.75 gap-0.5">
        <span className="rounded-full bg-muted-2/55" style={{ width: `${share}%` }} />
        <span className="flex-1 rounded-full bg-beige/80" />
      </div>
      <div className="mt-1.5 flex justify-between text-[11.5px] text-muted-2 tabular-nums">
        <span>Warming-up {formatDuration(warmupSec)}</span>
        <span>Training {formatDuration(durationSec - warmupSec)}</span>
      </div>
    </div>
  );
}

/** Parts with a quiet, roomy dot between them. */
function dotted(parts: string[]) {
  return parts.map((p, i) => (
    <span key={i}>
      {i > 0 && <span className="mx-2 text-muted-2/70">·</span>}
      {p}
    </span>
  ));
}
