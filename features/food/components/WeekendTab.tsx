"use client";

import { useMutation, useQuery } from "convex/react";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Skeleton } from "@/shared/ui/Skeleton";
import { useSheet } from "@/shared/ui/SheetHost";
import { todayDayKey } from "../lib/days";
import {
  FOOD_GROUPS,
  MOMENT_KEYS,
  MOMENT_LABEL,
  NUTRIENT_KEYS,
  emptyNutrients,
  formatAmount,
  sumNutrients,
  type Nutrients,
} from "../lib/food";
import { saturdayOf, shiftDay, weekendDays } from "../lib/weekend";
import { EntrySheet } from "./EntrySheet";
import { NutritionTable } from "./NutritionTable";
import { QuickEntrySheet } from "./QuickEntrySheet";
import { WeekendAddSheet, type WeekendEntry } from "./WeekendAddSheet";

const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const dayOfMonth = (day: string) => Number(day.slice(8, 10));
const monthOf = (day: string) => MONTHS[Number(day.slice(5, 7)) - 1];

/** "12–13 dec" or, across a month, "31 jan – 1 feb". */
function weekendLabel(saturday: string): string {
  const [sat, sun] = weekendDays(saturday);
  return monthOf(sat) === monthOf(sun)
    ? `${dayOfMonth(sat)}–${dayOfMonth(sun)} ${monthOf(sun)}`
    : `${dayOfMonth(sat)} ${monthOf(sat)} – ${dayOfMonth(sun)} ${monthOf(sun)}`;
}

/** Card behind a table: edge to edge on a phone, like the diary. */
const TABLE_CARD = "-mx-5 bg-surface px-4.5 pt-5 pb-1.5 md:mx-0 md:rounded-card md:px-6";

/**
 * The weekend estimates: Saturday and Sunday aren't weighed, so those days
 * are estimated (mostly by Claude through the connector) and kept here,
 * apart from the weighed days in the diary. Per day the rows per eetmoment
 * with a subtotal, the day total next to the daily limits, and at the
 * bottom the weekend total and the average per day.
 */
export function WeekendTab({
  saturday,
  onSaturdayChange,
}: {
  saturday: string;
  onSaturdayChange: (saturday: string) => void;
}) {
  const weekend = useQuery(api.food.getWeekend, { saturday });
  const limits = useQuery(api.food.getLimits);
  const settings = useQuery(api.food.getSettings);
  const setInOverview = useMutation(api.food.setWeekendInOverview);
  const deleteEntry = useMutation(api.food.deleteEntry);
  const { push } = useSheet();
  const [pendingDelete, setPendingDelete] = useState<Doc<"foodEntries"> | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const days = weekendDays(saturday);
  const entries = weekend?.entries;
  const perDay = days.map((date) => (entries ?? []).filter((e) => e.date === date));
  const filledDays = perDay.filter((rows) => rows.length > 0).length;
  const total = sumNutrients(entries ?? []);
  const average = emptyNutrients();
  for (const k of NUTRIENT_KEYS) average[k] = filledDays > 0 ? total[k] / filledDays : 0;
  const inOverview = settings?.weekendInOverview === true;

  const dayName = (date: string) => (date === days[0] ? "zaterdag" : "zondag");
  // A note without values yet: only what it was and how much. Rows that
  // have values (from Claude or the product list) open in the full editor.
  const open = (entry: WeekendEntry) =>
    entry.productId
      ? push("food-entry", <EntrySheet day={entry.date} entry={entry} />)
      : entry.valuesMissing
        ? push("food-weekend-note", <WeekendAddSheet day={entry.date} dayName={dayName(entry.date)} entry={entry} />)
        : push("food-quick", <QuickEntrySheet day={entry.date} entry={entry} />);

  return (
    <div>
      <WeekendNav saturday={saturday} onChange={onSaturdayChange} />
      {deleteError && <p className="mb-6 text-sm text-danger">{deleteError}</p>}

      {entries === undefined || limits === undefined ? (
        [0, 1].map((i) => <Skeleton key={i} className="mb-10 h-48 w-full rounded-card" />)
      ) : (
        <>
          {entries.length === 0 && (
            <p className="mb-10 px-1 text-[14px] leading-relaxed text-muted">
              Hier komen de dagen die je niet weegt. Stuur in Claude je lijstje en foto&apos;s van het weekend;
              wat Claude schat, staat daarna hier. Je kunt ook alvast intypen wat je at: de voedingswaarden vult
              Claude in.
            </p>
          )}

          {days.map((date, i) => (
            <DaySection
              key={date}
              date={date}
              name={i === 0 ? "Zaterdag" : "Zondag"}
              entries={perDay[i]}
              limits={limits}
              onAdd={() => push("food-weekend-note", <WeekendAddSheet day={date} dayName={dayName(date)} />)}
              onOpen={open}
              onDelete={(entry) => {
                setDeleteError(null);
                setPendingDelete(entry);
              }}
            />
          ))}

          <section className="mt-16" aria-label="Weekendtotaal">
            <h2 className="mb-4 px-1 text-[19px] font-medium tracking-tight">Het hele weekend</h2>
            <div className={TABLE_CARD}>
              <NutritionTable
                firstLabel="Dag"
                alignWithActions
                rows={days.map((date, i) => ({
                  key: date,
                  title: i === 0 ? "Zaterdag" : "Zondag",
                  values: sumNutrients(perDay[i]),
                  quiet: perDay[i].length === 0,
                }))}
                total={{ label: "Weekendtotaal", values: total }}
                extra={[
                  { key: "avg", label: "Gemiddeld per dag", values: average },
                  { key: "limit", label: "Daglimiet", values: limits, quiet: true },
                ]}
              />
            </div>
            {filledDays === 1 && (
              <p className="mt-4 px-1 text-[13px] leading-snug text-muted">
                Er is één dag ingevuld, dus het gemiddelde is die dag.
              </p>
            )}
          </section>

          <div className="mt-10 flex items-center gap-4 rounded-card bg-surface px-6 py-5">
            <div className="min-w-0 flex-1">
              <div className="text-[14.5px] font-medium">Meetellen in je overzichten</div>
              <div className="mt-0.5 text-[12.5px] leading-snug text-muted">
                {inOverview
                  ? "Je schattingen tellen mee in Overzicht, Diëtist en op home."
                  : "Je schattingen staan alleen hier, los van je gewogen dagen."}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={inOverview}
              aria-label="Weekendschattingen meetellen in je overzichten"
              disabled={settings === undefined}
              onClick={() => void setInOverview({ value: !inOverview })}
              className={`relative h-7.5 w-12.5 shrink-0 rounded-full transition-colors ${
                inOverview ? "bg-green" : "bg-surface-2"
              }`}
            >
              <span
                className={`absolute top-0.75 h-6 w-6 rounded-full transition-all ${
                  inOverview ? "left-5.75 bg-wine" : "left-0.75 bg-muted"
                }`}
              />
            </button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        danger
        message={`"${pendingDelete?.productName}" verwijderen uit ${
          pendingDelete ? MOMENT_LABEL[pendingDelete.moment].toLowerCase() : ""
        }?`}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          const entry = pendingDelete;
          setPendingDelete(null);
          if (!entry) return;
          try {
            await deleteEntry({ id: entry._id });
          } catch {
            setDeleteError("Verwijderen is niet gelukt. Controleer je verbinding en probeer het opnieuw.");
          }
        }}
      />
    </div>
  );
}

/** Weekend switcher: the two dates in the middle, an arrow on each side. */
function WeekendNav({ saturday, onChange }: { saturday: string; onChange: (saturday: string) => void }) {
  const current = saturdayOf(todayDayKey());
  const isCurrent = saturday === current;
  const arrow = "flex h-11 w-11 items-center justify-center rounded-[4px] text-ink hover:bg-surface";
  const hint = isCurrent
    ? "Dit weekend"
    : saturday === shiftDay(current, -7)
      ? "Vorig weekend"
      : "Tik voor dit weekend";
  return (
    <div className="mb-10 flex h-19.5 items-center justify-between rounded-card bg-surface px-2">
      <button type="button" aria-label="Vorig weekend" onClick={() => onChange(shiftDay(saturday, -7))} className={arrow}>
        <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
      </button>
      <button
        type="button"
        onClick={() => onChange(current)}
        disabled={isCurrent}
        className="text-center"
        aria-label={isCurrent ? undefined : "Terug naar dit weekend"}
      >
        <div className="text-[16px] font-medium tracking-tight text-ink">Weekend {weekendLabel(saturday)}</div>
        <div className="mt-2 text-[12.5px] text-muted">{hint}</div>
      </button>
      <button
        type="button"
        aria-label="Volgend weekend"
        onClick={() => onChange(shiftDay(saturday, 7))}
        className={arrow}
      >
        <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
      </button>
    </div>
  );
}

/** One weekend day: per eetmoment a table with a subtotal, then the day
 * total with the daily limits under it. */
function DaySection({
  date,
  name,
  entries,
  limits,
  onAdd,
  onOpen,
  onDelete,
}: {
  date: string;
  name: string;
  entries: WeekendEntry[];
  limits: Nutrients;
  onAdd: () => void;
  onOpen: (entry: WeekendEntry) => void;
  onDelete: (entry: Doc<"foodEntries">) => void;
}) {
  const moments = MOMENT_KEYS.filter((m) => entries.some((e) => e.moment === m));
  const missing = entries.filter((e) => e.valuesMissing).length;
  return (
    <section className="mb-16" aria-label={name}>
      <div className="mb-6 flex items-end justify-between gap-3 px-1">
        <h2 className="text-[23px] leading-none font-light tracking-tight">
          {name}
          <span className="ml-2.5 text-[14px] font-normal tracking-normal text-muted">
            {dayOfMonth(date)} {monthOf(date)}
          </span>
        </h2>
        <button
          type="button"
          onClick={onAdd}
          aria-label={`Eten toevoegen aan ${name.toLowerCase()}`}
          className="flex items-center gap-1.5 py-1 text-[14px] text-blue"
        >
          <Plus className="h-4 w-4" strokeWidth={1.8} />
          Toevoegen
        </button>
      </div>

      {entries.length === 0 ? (
        <p className="rounded-card bg-surface px-6 py-7 text-[14px] text-muted-2">
          Nog niets geschat voor {name.toLowerCase()}.
        </p>
      ) : (
        <>
          {moments.map((m) => {
            const rows = entries.filter((e) => e.moment === m);
            return (
              <div key={m} className="mb-9" role="group" aria-label={`${name} ${MOMENT_LABEL[m].toLowerCase()}`}>
                <h3 className="mb-3 px-1 text-[16px] font-medium tracking-tight">{MOMENT_LABEL[m]}</h3>
                <div className={TABLE_CARD}>
                  <NutritionTable
                    firstLabel="Product"
                    rows={rows.map((e) => ({
                      key: e._id,
                      title: e.productName,
                      // "ca." = the amount was estimated, not weighed or read
                      // off the pack.
                      amount:
                        e.grams > 0
                          ? `${e.estimated ? "ca. " : ""}${formatAmount(e.grams, 1)} ${
                              e.group ? FOOD_GROUPS[e.group].unit : "g"
                            }`
                          : e.photoIds?.length
                            ? `schatten van ${e.photoIds.length === 1 ? "foto" : "foto's"}`
                            : "nog schatten",
                      values: e,
                      missing: !!e.valuesMissing,
                      trailing: (
                        <span className="ml-auto flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => onOpen(e)}
                            aria-label={`${e.productName} bewerken`}
                            title="Bewerken"
                            className="flex h-10 w-9 items-center justify-center text-muted hover:text-ink"
                          >
                            <Pencil className="h-4 w-4" strokeWidth={1.6} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(e)}
                            aria-label={`${e.productName} verwijderen`}
                            title="Verwijderen"
                            className="flex h-10 w-9 items-center justify-center text-muted-2 hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                          </button>
                        </span>
                      ),
                    }))}
                    total={{ label: "Subtotaal", values: sumNutrients(rows) }}
                  />
                </div>
              </div>
            );
          })}

          <div className={TABLE_CARD} role="group" aria-label={`Dagtotaal ${name.toLowerCase()}`}>
            <NutritionTable
              firstLabel={name}
              alignWithActions
              rows={[]}
              total={{ label: "Dagtotaal", values: sumNutrients(entries), limits }}
              extra={[{ key: "limit", label: "Daglimiet", values: limits, quiet: true }]}
            />
          </div>
          {missing > 0 && (
            <p className="mt-4 px-1 text-[13px] leading-snug text-orange">
              {missing === 1 ? "1 regel heeft" : `${missing} regels hebben`} nog geen voedingswaarden en{" "}
              {missing === 1 ? "telt" : "tellen"} nog niet mee. Zeg in Claude: &ldquo;vul mijn weekend aan&rdquo;.
            </p>
          )}
        </>
      )}
    </section>
  );
}
