"use client";

import { usePaginatedQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { intensityLabel } from "@/features/logging/lib/intensity";
import { formatDate, formatDuration, formatTimeRange } from "@/shared/lib/date";
import { CardioIcon, StrengthIcon } from "@/shared/ui/icons";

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

  return (
    <div className="overflow-hidden rounded-card bg-surface">
      {results.map((s) => (
        <SessionRow key={s._id} session={s} />
      ))}
      {status === "CanLoadMore" && (
        <button
          type="button"
          onClick={() => loadMore(20)}
          className="w-full py-3.5 text-[14px] font-medium text-blue"
        >
          Meer laden
        </button>
      )}
      {status === "LoadingMore" && (
        <div className="h-12 animate-pulse bg-surface-2" />
      )}
    </div>
  );
}

function SessionRow({ session }: { session: Doc<"sessions"> }) {
  const isStrength = session.type === "strength";
  const title = isStrength
    ? (session.routineName ?? "Training")
    : (session.cardioType ?? "Cardio");

  // When it was: the day and from–to time ("Gisteren · 18:05–19:17").
  const when = [formatDate(session.ts), formatTimeRange(session.ts, session.durationSec)].filter(Boolean).join(" · ");

  let desc: string;
  if (isStrength) {
    const exercises = session.exercises ?? [];
    const setCount = exercises.reduce(
      (sum, ex) => sum + ex.sets.filter((s) => !s.warmup).length,
      0
    );
    desc = [
      session.durationSec ? formatDuration(session.durationSec) : null,
      `${exercises.length} ${exercises.length === 1 ? "oefening" : "oefeningen"}`,
      `${setCount} ${setCount === 1 ? "set" : "sets"}`,
    ]
      .filter(Boolean)
      .join(" · ");
  } else {
    desc = `${session.duration} min · ${intensityLabel(session.intensity, true)}`;
  }

  return (
    <Link
      href={`/sessions/${session._id}`}
      className="flex items-center gap-3.5 border-b border-line/70 px-5 py-3.5 last:border-b-0"
    >
      <div
        className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${
          isStrength ? "bg-blue-dim text-blue" : "bg-orange/[0.15] text-orange"
        }`}
      >
        <span className="h-5 w-5 [&_svg]:h-5 [&_svg]:w-5">
          {isStrength ? <StrengthIcon /> : <CardioIcon />}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <div className="min-w-0 truncate text-[14.5px] font-semibold text-ink">{title}</div>
          <div className="shrink-0 text-[12px] text-muted tabular-nums">{when}</div>
        </div>
        <div className="truncate text-[12px] text-muted-2">{desc}</div>
      </div>
      <span className="text-lg text-muted-2">&rsaquo;</span>
    </Link>
  );
}
