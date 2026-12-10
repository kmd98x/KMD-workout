"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { BMI_CATEGORY_LABEL, bmiCategoryForAdult, calculateAdultBmi } from "@/shared/lib/bmi";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  SCALE_FIELDS,
  TAPE_FIELDS,
  dateLong,
  dayMonth,
  fmt,
  latestOf,
  series,
  type MeasureDef,
} from "../lib/measurements";
import { HistorySheet } from "./HistorySheet";
import { MeasurementSheet } from "./MeasurementSheet";

const SCALE_KEYS = SCALE_FIELDS.map((f) => f.key);
const TAPE_KEYS = TAPE_FIELDS.map((f) => f.key);
const hasAny = (e: Doc<"measurements">, keys: string[]) =>
  keys.some((k) => typeof e[k as keyof typeof e] === "number");

/** The "Lichaam" tab: a measurement report in the style of a gym body scan,
 * BMI on the WHO scale, and tape measurements with their history. */
export function BodyScreen() {
  const entries = useQuery(api.measurements.list);
  const { push } = useSheet();

  const openNew = () => push("measure-new", <MeasurementSheet entries={entries ?? []} />);

  return (
    <div className="pt-2">
      <div className="flex items-center justify-between pt-6.5 pb-4.5">
        <h1 className="text-[26px] font-extrabold tracking-tight">Lichaam</h1>
        <button
          type="button"
          onClick={openNew}
          className="rounded-full bg-blue px-4.5 py-2.75 text-[14.5px] font-bold text-white"
        >
          + Meting
        </button>
      </div>

      {entries === undefined ? (
        <div className="h-120 animate-pulse rounded-card bg-surface" />
      ) : entries.length === 0 ? (
        <div className="rounded-card bg-surface px-5 py-8 text-center">
          <div className="mb-1.5 text-lg font-bold">Nog geen metingen</div>
          <p className="mb-5 text-[14px] leading-snug text-muted">
            Voer je gewicht, je scan van de sportschool of je omtrekmaten in. Dan zie je hier hoe je lichaam
            verandert.
          </p>
          <button type="button" onClick={openNew} className="rounded-xl bg-blue px-5 py-3 text-[14.5px] font-bold text-white">
            Eerste meting invoeren
          </button>
        </div>
      ) : (
        <Report entries={entries} onHistory={() => push("measure-history", <HistorySheet />)} />
      )}
    </div>
  );
}

function Report({ entries, onHistory }: { entries: Doc<"measurements">[]; onHistory: () => void }) {
  const scaleEntries = entries.filter((e) => hasAny(e, SCALE_KEYS));
  const latestScale = scaleEntries[0] ?? null; // list is newest first
  const tapeEntries = entries.filter((e) => hasAny(e, TAPE_KEYS));
  const latestTape = tapeEntries[0] ?? null;
  const weight = latestOf(entries, "weight");

  return (
    <div className="md:grid md:grid-cols-2 md:items-start md:gap-4">
      <div>
        {latestScale && (
          <div className="mb-3 rounded-card border border-line bg-surface px-4 py-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Meetrapport</div>
            <div className="mt-0.5 text-[18px] font-extrabold tracking-tight">{dateLong(latestScale.ts)}</div>
            <div className="text-[12.5px] text-muted">
              Meting {scaleEntries.length} · verschillen t.o.v. je vorige meting
            </div>
          </div>
        )}

        {weight && (
          <div className="mb-3 rounded-card bg-surface p-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <Cap>Gewicht</Cap>
                <div className="mt-1">
                  <span className="text-[40px] leading-none font-extrabold tracking-tight tabular-nums">
                    {fmt(weight.latest.value)}
                  </span>
                  <span className="ml-1 text-[16px] text-muted">kg</span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted tabular-nums">
                  {weight.previous ? <Change def={SCALE_FIELDS[0]} diff={weight.latest.value - weight.previous.value} /> : <FirstChip />}
                  {weight.count > 2 && (
                    <span>
                      sinds {dayMonth(weight.first.ts)} {signedKg(weight.latest.value - weight.first.value)}
                    </span>
                  )}
                </div>
              </div>
              <Spark points={series(entries, "weight").slice(-10).map((p) => p.value)} />
            </div>
          </div>
        )}

        {latestScale && (
          <div className="mb-3 grid grid-cols-2 gap-3">
            {SCALE_FIELDS.slice(1).map((def) => (
              <ScaleTile key={def.key} def={def} info={latestOf(entries, def.key)} />
            ))}
          </div>
        )}

        <BmiCard entries={entries} />
      </div>

      <div>
        <div className="mb-3 overflow-hidden rounded-card bg-surface">
          <div className="flex items-baseline justify-between px-4 pt-3.5 pb-2.5">
            <Cap>Omtrekmaten</Cap>
            <span className="text-[12.5px] text-muted">
              {latestTape ? `${dayMonth(latestTape.ts)} · in cm` : "in cm"}
            </span>
          </div>
          {latestTape ? (
            <>
              <div className="grid grid-cols-[1fr_56px_72px] border-t border-line px-4 py-2 text-[10.5px] font-bold uppercase tracking-wider text-muted">
                <span>Plek</span>
                <span className="text-right">Nu</span>
                <span className="text-right">Verschil</span>
              </div>
              {TAPE_FIELDS.map((def) => {
                const info = latestOf(entries, def.key);
                if (!info) return null;
                return (
                  <div
                    key={def.key}
                    className="grid grid-cols-[1fr_56px_72px] items-center border-t border-line px-4 py-2.75 text-[14.5px]"
                  >
                    <span>{def.label}</span>
                    <span className="text-right font-bold tabular-nums">{fmt(info.latest.value)}</span>
                    <span className="text-right text-[13.5px] text-muted tabular-nums">
                      {info.previous ? signedPlain(info.latest.value - info.previous.value) : "eerste"}
                    </span>
                  </div>
                );
              })}
            </>
          ) : (
            <p className="border-t border-line px-4 py-3.5 text-[13.5px] text-muted">
              Nog geen omtrekmaten. Meet bijvoorbeeld je taille en heupen met een meetlint.
            </p>
          )}
          <button
            type="button"
            onClick={onHistory}
            className="w-full border-t border-line py-3.5 text-[14.5px] font-bold text-blue"
          >
            Bekijk het verloop van alle metingen
          </button>
        </div>
      </div>
    </div>
  );
}

function Cap({ children }: { children: ReactNode }) {
  return <div className="text-[11px] font-bold uppercase tracking-wider text-muted">{children}</div>;
}

const signedKg = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmt(Math.abs(n))} kg`;
const signedPlain = (n: number) => (Math.round(n * 10) === 0 ? "gelijk" : `${n > 0 ? "+" : "−"}${fmt(Math.abs(n))}`);

function FirstChip() {
  return <span className="rounded-md bg-surface-2 px-2 py-0.5 text-[12px] font-semibold text-muted">eerste meting</span>;
}

/** A change since the previous measurement: blue when it's progress,
 * orange when it goes the wrong way, grey when neither (or no change). */
function Change({ def, diff }: { def: MeasureDef; diff: number }) {
  const r = Math.round(diff * 10 ** def.decimals) / 10 ** def.decimals;
  if (r === 0) return <span className="rounded-md bg-surface-2 px-2 py-0.5 text-[12px] font-semibold text-muted">gelijk</span>;
  const good = def.better === "none" ? null : def.better === "up" ? r > 0 : r < 0;
  const cls =
    good === null ? "bg-surface-2 text-ink" : good ? "bg-blue-dim text-[#7fb1ff]" : "bg-orange/15 text-orange";
  const Icon = r > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[12px] font-bold tabular-nums ${cls}`}>
      <Icon className="h-3 w-3" strokeWidth={2.6} aria-hidden />
      <span className="sr-only">{r > 0 ? "omhoog" : "omlaag"}</span>
      {fmt(Math.abs(r), def.decimals)} {def.unit === "jaar" ? "jaar" : def.unit}
    </span>
  );
}

function ScaleTile({ def, info }: { def: MeasureDef; info: ReturnType<typeof latestOf> }) {
  return (
    <div className="rounded-card bg-surface p-4">
      <Cap>{def.label}</Cap>
      {info ? (
        <>
          <div className="mt-1">
            <span className="text-[28px] font-extrabold tracking-tight tabular-nums">{fmt(info.latest.value, def.decimals)}</span>
            <span className="ml-1 text-[14px] text-muted">{def.unit}</span>
          </div>
          <div className="mt-1.5">{info.previous ? <Change def={def} diff={info.latest.value - info.previous.value} /> : <FirstChip />}</div>
        </>
      ) : (
        <div className="mt-2 text-[13px] text-muted-2">Nog niet gemeten</div>
      )}
    </div>
  );
}

function Spark({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const w = 110;
  const h = 46;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const xy = points.map((v, i) => [(i / (points.length - 1)) * (w - 6) + 3, h - 4 - ((v - min) / range) * (h - 8)]);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="mt-2 shrink-0">
      <path
        d={xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke="var(--color-blue)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={xy[xy.length - 1][0]} cy={xy[xy.length - 1][1]} r={3.5} fill="var(--color-blue)" />
    </svg>
  );
}

/** WHO adult BMI scale from 15 to 35 with the 18,5 / 25 / 30 cut-offs. */
const SCALE_MIN = 15;
const SCALE_MAX = 35;
const pos = (bmi: number) => ((Math.min(SCALE_MAX, Math.max(SCALE_MIN, bmi)) - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100;

function BmiCard({ entries }: { entries: Doc<"measurements">[] }) {
  const profile = useQuery(api.profile.get);
  const setHeight = useMutation(api.profile.setHeight);
  const [editing, setEditing] = useState(false);
  const [heightInput, setHeightInput] = useState("");
  const weight = latestOf(entries, "weight");
  const height = profile?.heightCm;

  if (profile === undefined || !weight) return null;

  const bmi = height ? calculateAdultBmi(weight.latest.value, height) : null;
  const prevBmi = height && weight.previous ? calculateAdultBmi(weight.previous.value, height) : null;
  const category = bmi !== null ? bmiCategoryForAdult(bmi) : null;

  async function saveHeight() {
    const n = Number(heightInput.replace(",", "."));
    if (!Number.isFinite(n) || n < 100 || n > 230) return;
    await setHeight({ heightCm: n });
    setEditing(false);
  }

  return (
    <div className="mb-3 rounded-card bg-surface p-4">
      <div className="flex items-baseline justify-between">
        <Cap>BMI</Cap>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setHeightInput(height ? String(height) : "");
              setEditing(true);
            }}
            className="text-[12.5px] text-muted"
          >
            {height ? `lengte ${fmt(height, 0)} cm · wijzig` : "vul je lengte in"}
          </button>
        )}
      </div>

      {editing || !height ? (
        <div className="mt-3 flex items-center gap-2">
          <label htmlFor="bmi-height" className="sr-only">
            Lengte in cm
          </label>
          <input
            id="bmi-height"
            type="text"
            inputMode="decimal"
            value={heightInput}
            onChange={(e) => setHeightInput(e.target.value)}
            placeholder="Lengte, bijv. 164"
            className="min-w-0 flex-1 rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-base outline-none focus:border-blue"
          />
          <span className="text-[14px] text-muted">cm</span>
          <button type="button" onClick={saveHeight} className="rounded-xl bg-blue px-4 py-2.75 text-[14px] font-bold text-white">
            Opslaan
          </button>
        </div>
      ) : (
        bmi !== null &&
        category && (
          <>
            <div className="mt-1 flex items-center gap-2.5">
              <span className="text-[34px] font-extrabold tracking-tight tabular-nums">{fmt(bmi)}</span>
              {prevBmi !== null && (
                <Change def={{ key: "weight", label: "BMI", unit: "", decimals: 1, better: "none" }} diff={bmi - prevBmi} />
              )}
              <span className="ml-auto text-[14px] font-semibold text-[#7fb1ff]">{BMI_CATEGORY_LABEL[category]}</span>
            </div>
            <div className="relative mt-3 h-2 rounded-full bg-surface-2">
              <div
                className="absolute inset-y-0 rounded-full bg-blue"
                style={{ left: `${pos(18.5)}%`, width: `${pos(25) - pos(18.5)}%` }}
              />
              <div
                className="absolute -top-1.5 h-5 w-1 -translate-x-1/2 rounded-full bg-ink"
                style={{ left: `${pos(bmi)}%` }}
                aria-hidden
              />
            </div>
            <div className="relative mt-2 h-4 text-[11.5px] text-muted tabular-nums">
              {[15, 18.5, 25, 30, 35].map((t) => (
                <span
                  key={t}
                  className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
                  style={{ left: `${pos(t)}%` }}
                >
                  {fmt(t)}
                </span>
              ))}
            </div>
            <p className="mt-3 text-[11.5px] leading-snug text-muted-2">
              BMI = gewicht ÷ lengte². Indeling volgens de WHO voor volwassenen: onder 18,5 ondergewicht, 18,5 tot 25
              gezond, 25 tot 30 overgewicht. BMI zegt niets over spieren of vet; kijk daarvoor naar je vetpercentage.
            </p>
          </>
        )
      )}
    </div>
  );
}
