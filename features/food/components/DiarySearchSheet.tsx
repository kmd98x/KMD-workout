"use client";

import { useQuery } from "convex/react";
import { ChevronRight, History, Search, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { parseDateInputValue } from "@/shared/lib/date";
import { Chip } from "@/shared/ui/Chip";
import { FULL_HEIGHT_SHEET, STICKY_SEARCH } from "@/shared/ui/Sheet";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { MOMENT_LABEL, formatAmount, type MomentKey } from "../lib/food";
import { formatLongDay } from "../lib/days";

const FILTERS: (MomentKey | "all")[] = [
  "all",
  "breakfast",
  "lunch",
  "dinner",
  "snack",
];
const DAYS = ["zo", "ma", "di", "wo", "do", "vr", "za"];
const MONTHS = [
  "Januari",
  "Februari",
  "Maart",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Augustus",
  "September",
  "Oktober",
  "November",
  "December",
];

/** Search every past diary entry by product name (e.g. "bami") and jump to
 * the day it was eaten. */
export function DiarySearchSheet({
  onOpenDay,
}: {
  /** `weekend`: the hit is a weekend estimate, which lives in the Weekend tab. */
  onOpenDay: (day: string, weekend: boolean) => void;
}) {
  const { pop } = useSheet();
  const [text, setText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filter, setFilter] = useState<MomentKey | "all">("all");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text]);

  const results = useQuery(
    api.food.searchEntries,
    debounced.length >= 2
      ? { text: debounced, moment: filter === "all" ? undefined : filter }
      : "skip",
  );

  const months = useMemo(() => {
    const groups: { key: string; label: string; rows: Doc<"foodEntries">[] }[] =
      [];
    for (const e of results ?? []) {
      const key = e.date.slice(0, 7);
      const last = groups[groups.length - 1];
      if (last?.key === key) last.rows.push(e);
      else {
        const [y, m] = key.split("-").map(Number);
        groups.push({ key, label: `${MONTHS[m - 1]} ${y}`, rows: [e] });
      }
    }
    return groups;
  }, [results]);

  const summary = useMemo(() => {
    if (!results || results.length === 0) return null;
    const days = new Set(results.map((e) => e.date));
    const counts = new Map<MomentKey, number>();
    for (const e of results)
      counts.set(e.moment, (counts.get(e.moment) ?? 0) + 1);
    const usual = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    return { times: days.size, last: results[0].date, usual };
  }, [results]);

  function open(day: string, weekend: boolean) {
    onOpenDay(day, weekend);
    pop();
  }

  return (
    <div className={`px-4 pb-4 ${FULL_HEIGHT_SHEET}`}>
      <div className={STICKY_SEARCH}>
        <SheetHeader title="Zoeken in je dagboek" onClose={pop} />

        <label htmlFor="food-search" className="sr-only">
          Zoek een product in je dagboek
        </label>
        <div className="flex items-center gap-2.5 rounded-[6px] border border-transparent bg-surface pr-1.5 pl-3.5 focus-within:border-blue">
          <Search
            className="h-4.5 w-4.5 shrink-0 text-muted"
            strokeWidth={2.2}
          />
          <input
            id="food-search"
            autoFocus
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Bijv. bami, kwark, kip…"
            className="min-w-0 flex-1 bg-transparent py-3.5 text-base text-ink outline-none"
          />
          {text && (
            <button
              type="button"
              onClick={() => setText("")}
              aria-label="Zoekterm wissen"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-muted"
            >
              <X className="h-4 w-4" strokeWidth={2.4} />
            </button>
          )}
        </div>
      </div>

      <div className="mt-1 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <Chip
            key={f}
            small
            active={filter === f}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "Alles" : MOMENT_LABEL[f]}
          </Chip>
        ))}
      </div>

      {debounced.length < 2 ? (
        <p className="py-10 text-center text-[14px] text-muted-2">
          Typ minstens twee letters om in al je eerdere dagen te zoeken.
        </p>
      ) : results === undefined ? (
        <div className="mt-4 h-40 animate-pulse rounded-card bg-surface" />
      ) : results.length === 0 ? (
        <p className="py-10 text-center text-[14px] text-muted-2">
          Niets gevonden voor &ldquo;{debounced}&rdquo;.
        </p>
      ) : (
        <>
          {summary && (
            <div className="mt-4 flex items-center gap-3.5 rounded-card bg-surface px-4 py-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] bg-blue-dim text-blue">
                <History className="h-5 w-5" strokeWidth={2} />
              </div>
              <div className="text-[14px] leading-snug">
                <b>
                  Op {summary.times} {summary.times === 1 ? "dag" : "dagen"}{" "}
                  gegeten
                </b>
                <div className="text-[13px] text-muted tabular-nums">
                  Laatst op {formatLongDay(summary.last)} · meestal bij{" "}
                  {MOMENT_LABEL[summary.usual].toLowerCase()}
                </div>
              </div>
            </div>
          )}

          {months.map((m) => (
            <Fragment key={m.key}>
              <div className="mt-5 mb-2 ml-1 text-[15px] font-medium text-ink">
                {m.label}
              </div>
              <div className="overflow-hidden rounded-card bg-surface">
                {m.rows.map((e) => {
                  const d = new Date(parseDateInputValue(e.date));
                  return (
                    <button
                      key={e._id}
                      type="button"
                      onClick={() => open(e.date, e.isWeekendEstimate === true)}
                      className="flex w-full items-center gap-3 border-b border-line px-3 py-2.75 text-left last:border-b-0"
                    >
                      <div className="w-12 shrink-0 text-center">
                        <div className="text-[11.5px] font-medium text-muted">
                          {DAYS[d.getDay()]}
                        </div>
                        <div className="text-[18px] font-semibold tabular-nums">
                          {d.getDate()}
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14.5px] font-medium">
                          <Highlight text={e.productName} query={debounced} />
                        </div>
                        <div className="truncate text-[12.5px] text-muted tabular-nums">
                          {MOMENT_LABEL[e.moment]} · {formatAmount(e.grams, 1)}{" "}
                          g · {formatAmount(e.kcal)} kcal
                        </div>
                      </div>
                      <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted-2" />
                    </button>
                  );
                })}
              </div>
            </Fragment>
          ))}
          {results.length >= 200 && (
            <p className="mt-3 px-1 text-[12.5px] text-muted-2">
              Alleen de eerste 200 treffers. Maak je zoekwoord specifieker om
              meer te vinden.
            </p>
          )}
          <p className="mt-4 mb-2 px-1 text-[12.5px] leading-snug text-muted-2">
            Tik op een regel om naar die dag in je dagboek te gaan.
          </p>
        </>
      )}
    </div>
  );
}

/** Highlights each searched word inside the product name. */
function Highlight({ text, query }: { text: string; query: string }) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return <>{text}</>;
  const lower = text.toLowerCase();
  const marks: [number, number][] = [];
  for (const w of words) {
    let i = lower.indexOf(w);
    while (i !== -1) {
      marks.push([i, i + w.length]);
      i = lower.indexOf(w, i + w.length);
    }
  }
  if (marks.length === 0) return <>{text}</>;
  marks.sort((a, b) => a[0] - b[0]);
  const parts: React.ReactNode[] = [];
  let pos = 0;
  marks.forEach(([s, e], idx) => {
    if (s < pos) return;
    if (s > pos) parts.push(text.slice(pos, s));
    parts.push(
      <mark key={idx} className="rounded-[3px] bg-blue-dim px-0.5 text-blue">
        {text.slice(s, e)}
      </mark>,
    );
    pos = e;
  });
  if (pos < text.length) parts.push(text.slice(pos));
  return <>{parts}</>;
}
