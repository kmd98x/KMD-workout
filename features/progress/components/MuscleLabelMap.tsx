"use client";

import { useQuery } from "convex/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { api } from "@/convex/_generated/api";
import { FigureHead, OUTLINE_CLIP } from "@/features/exercises/components/FigureHead";
import {
  FEMALE_BACK,
  FEMALE_BACK_OUTLINE,
  FEMALE_FRONT,
  FEMALE_FRONT_OUTLINE,
} from "@/features/exercises/library/femaleBody";
import { startOfWeek } from "@/shared/lib/date";
import { useSheet } from "@/shared/ui/SheetHost";
import { MuscleExercisesSheet } from "./MuscleExercisesSheet";

/** Where each muscle shape sits on the drawing (centre of the left and right
 * shape, in the drawing's own units), so a label line can point at it. */
const ANCHORS: Record<"front" | "back", Record<string, { L: [number, number]; R: [number, number] }>> = {
  front: {
    "trapezius": { L: [263.4, 287.2], R: [377.6, 287.2] },
    "deltoids": { L: [200.8, 326.9], R: [440.3, 326.8] },
    "chest": { L: [266.3, 376.1], R: [374.7, 376.1] },
    "biceps": { L: [181.0, 430.0], R: [459.9, 430.1] },
    "triceps": { L: [186.6, 463.6], R: [454.4, 463.5] },
    "obliques": { L: [246.9, 510.2], R: [394.0, 510.2] },
    "abs": { L: [286.8, 556.5], R: [354.1, 556.5] },
    "forearm": { L: [121.9, 580.3], R: [519.0, 580.3] },
    "adductors": { L: [264.6, 725.2], R: [376.3, 725.4] },
    "quadriceps": { L: [236.8, 816.0], R: [404.1, 816.1] },
    "calves": { L: [266.8, 1179.3], R: [374.1, 1179.4] },
  },
  back: {
    "trapezius": { L: [1086.8, 343.5], R: [1198.8, 343.4] },
    "deltoids": { L: [1024.4, 330.0], R: [1262.1, 330.0] },
    "upper-back": { L: [1086.8, 439.8], R: [1198.7, 439.8] },
    "lower-back": { L: [1102.5, 563.1], R: [1183.0, 563.0] },
    "triceps": { L: [1003.4, 427.6], R: [1282.0, 427.7] },
    "forearm": { L: [946.8, 568.3], R: [1338.7, 568.4] },
    "gluteal": { L: [1071.8, 693.3], R: [1213.7, 693.4] },
    "adductors": { L: [1111.7, 864.6], R: [1173.8, 864.8] },
    "hamstring": { L: [1062.6, 881.3], R: [1222.9, 881.2] },
    "calves": { L: [1088.2, 1158.4], R: [1197.3, 1158.5] },
  },
};

/** The drawing's own coordinate box per side. */
const VIEW = {
  front: { x: -50, y: -40, w: 734, h: 1538 },
  back: { x: 756, y: 0, w: 774, h: 1448 },
} as const;

type Label = { ids: string[]; label: string; slug: string; side: "L" | "R" };

/** Which muscles get a label on each view, which shape the line points at,
 * and on which side of the figure the label goes. */
const LABELS: Record<"front" | "back", Label[]> = {
  front: [
    { ids: ["shoulders_front", "shoulders_side"], label: "Schouders", slug: "deltoids", side: "L" },
    { ids: ["chest"], label: "Borst", slug: "chest", side: "L" },
    { ids: ["biceps"], label: "Biceps", slug: "biceps", side: "L" },
    { ids: ["abs"], label: "Buikspieren", slug: "abs", side: "L" },
    { ids: ["quadriceps"], label: "Quadriceps", slug: "quadriceps", side: "L" },
    { ids: ["calves"], label: "Kuiten", slug: "calves", side: "L" },
    { ids: ["traps"], label: "Trapezius", slug: "trapezius", side: "R" },
    { ids: ["triceps"], label: "Triceps", slug: "triceps", side: "R" },
    { ids: ["obliques"], label: "Schuine buik", slug: "obliques", side: "R" },
    { ids: ["forearms"], label: "Onderarmen", slug: "forearm", side: "R" },
    { ids: ["adductors"], label: "Adductoren", slug: "adductors", side: "R" },
  ],
  back: [
    { ids: ["traps"], label: "Trapezius", slug: "trapezius", side: "L" },
    { ids: ["shoulders_rear"], label: "Achterste schouder", slug: "deltoids", side: "L" },
    { ids: ["lats"], label: "Brede rugspier", slug: "upper-back", side: "L" },
    { ids: ["lower_back"], label: "Onderrug", slug: "lower-back", side: "L" },
    { ids: ["hamstrings"], label: "Hamstrings", slug: "hamstring", side: "L" },
    { ids: ["upper_back"], label: "Bovenrug", slug: "upper-back", side: "R" },
    { ids: ["triceps"], label: "Triceps", slug: "triceps", side: "R" },
    { ids: ["glutes", "abductors"], label: "Billen", slug: "gluteal", side: "R" },
    { ids: ["calves"], label: "Kuiten", slug: "calves", side: "R" },
  ],
};

/** App muscle id → the shapes it lights up (same as BodyMap). */
const SHAPES: Record<string, { front?: string[]; back?: string[] }> = {
  chest: { front: ["chest"] },
  shoulders_front: { front: ["deltoids"] },
  shoulders_side: { front: ["deltoids"], back: ["deltoids"] },
  shoulders_rear: { back: ["deltoids"] },
  biceps: { front: ["biceps"] },
  triceps: { front: ["triceps"], back: ["triceps"] },
  forearms: { front: ["forearm"], back: ["forearm"] },
  traps: { front: ["trapezius"], back: ["trapezius"] },
  lats: { back: ["upper-back"] },
  upper_back: { back: ["upper-back"] },
  lower_back: { back: ["lower-back"] },
  abs: { front: ["abs"] },
  obliques: { front: ["obliques"] },
  glutes: { back: ["gluteal"] },
  abductors: { back: ["gluteal"] },
  adductors: { front: ["adductors"], back: ["adductors"] },
  quadriceps: { front: ["quadriceps"] },
  hamstrings: { back: ["hamstring"] },
  calves: { front: ["calves"], back: ["calves"] },
};

/** What a tap on a shape opens: the muscle group it belongs to. */
const TAP: Record<"front" | "back", Record<string, { label: string; ids: string[] }>> = {
  front: {
    deltoids: { label: "Schouders", ids: ["shoulders_front", "shoulders_side"] },
    chest: { label: "Borst", ids: ["chest"] },
    biceps: { label: "Biceps", ids: ["biceps"] },
    triceps: { label: "Triceps", ids: ["triceps"] },
    forearm: { label: "Onderarmen", ids: ["forearms"] },
    trapezius: { label: "Trapezius", ids: ["traps"] },
    abs: { label: "Buikspieren", ids: ["abs"] },
    obliques: { label: "Schuine buik", ids: ["obliques"] },
    quadriceps: { label: "Quadriceps", ids: ["quadriceps"] },
    adductors: { label: "Adductoren", ids: ["adductors"] },
    calves: { label: "Kuiten", ids: ["calves"] },
  },
  back: {
    trapezius: { label: "Trapezius", ids: ["traps"] },
    deltoids: { label: "Achterste schouder", ids: ["shoulders_rear"] },
    "upper-back": { label: "Rug", ids: ["lats", "upper_back"] },
    "lower-back": { label: "Onderrug", ids: ["lower_back"] },
    triceps: { label: "Triceps", ids: ["triceps"] },
    forearm: { label: "Onderarmen", ids: ["forearms"] },
    gluteal: { label: "Billen", ids: ["glutes", "abductors"] },
    hamstring: { label: "Hamstrings", ids: ["hamstrings"] },
    adductors: { label: "Adductoren", ids: ["adductors"] },
    calves: { label: "Kuiten", ids: ["calves"] },
  },
};

const BOX_W = 346;
const FIG_H = 520;
const CHIP_H = 26;
const CHIP_GAP = 34;

type Period = "week" | "month" | "all";
const PERIODS: { id: Period; label: string }[] = [
  { id: "week", label: "Week" },
  { id: "month", label: "Maand" },
  { id: "all", label: "Alles" },
];

function range(period: Period): { fromTs: number; toTs: number } {
  const now = new Date();
  if (period === "week") {
    const from = startOfWeek().getTime();
    return { fromTs: from, toTs: from + 7 * 24 * 60 * 60 * 1000 };
  }
  if (period === "month") {
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    const to = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return { fromTs: from.getTime(), toTs: to.getTime() };
  }
  return { fromTs: 0, toTs: Date.now() + 24 * 60 * 60 * 1000 };
}

/**
 * The muscle map with labels: each trained muscle gets its share of this
 * period's work (sets for the main muscles count fully, for helping muscles
 * half), with a thin line to where it sits on the body. The more a muscle
 * did, the lighter it shows.
 */
export function MuscleLabelMap() {
  const [period, setPeriod] = useState<Period>("week");
  const [side, setSide] = useState<"front" | "back">("front");
  // Recompute the range once per choice, so the query args stay stable.
  const { fromTs, toTs } = useMemo(() => range(period), [period]);
  const data = useQuery(api.stats.getMuscleLoadRange, { fromTs, toTs });
  const { push } = useSheet();
  const clipId = useId();
  const periodText = period === "week" ? "deze week" : period === "month" ? "deze maand" : "tot nu toe";

  const total = data ? Object.values(data.fine).reduce((a, b) => a + b, 0) : 0;
  const share = (ids: string[]) =>
    total > 0 ? ids.reduce((a, id) => a + (data?.fine[id] ?? 0), 0) / total : 0;

  const vb = VIEW[side];
  const s = FIG_H / vb.h;
  const figW = vb.w * s;
  const x0 = (BOX_W - figW) / 2;
  const toBox = ([x, y]: [number, number]) => [x0 + (x - vb.x) * s, (y - vb.y) * s] as const;

  // Shape brightness: the strongest muscle in this view is the lightest.
  const slugShare = new Map<string, number>();
  for (const [id, shapes] of Object.entries(SHAPES)) {
    const v = total > 0 ? (data?.fine[id] ?? 0) / total : 0;
    for (const slug of shapes[side] ?? []) slugShare.set(slug, Math.max(slugShare.get(slug) ?? 0, v));
  }
  const maxShare = Math.max(0.0001, ...slugShare.values());
  const fill = (slug: string) => {
    const v = slugShare.get(slug) ?? 0;
    return v > 0
      ? `color-mix(in srgb, var(--color-ink) ${Math.round(14 + 50 * (v / maxShare))}%, transparent)`
      : "color-mix(in srgb, var(--color-ink) 6%, transparent)";
  };

  // Labels with at least 1 %, stacked per side so they never overlap.
  const placed: { l: Label; pct: number; ax: number; ay: number; y: number; w: number }[] = [];
  for (const which of ["L", "R"] as const) {
    let lastY = -Infinity;
    LABELS[side]
      .filter((l) => l.side === which)
      .map((l) => {
        const [ax, ay] = toBox(ANCHORS[side][l.slug][which]);
        return { l, pct: Math.round(share(l.ids) * 100), ax, ay };
      })
      .filter((x) => x.pct >= 1)
      .sort((a, b) => a.ay - b.ay)
      .forEach((x) => {
        const y = Math.min(FIG_H - CHIP_H / 2, Math.max(CHIP_H / 2, x.ay, lastY + CHIP_GAP));
        lastY = y;
        const w = Math.round(24 + (x.l.label.length + String(x.pct).length + 1) * 6.7);
        placed.push({ ...x, y, w });
      });
  }

  const openMuscle = (label: string, ids: string[]) => {
    const pct = Math.round(share(ids) * 100);
    push(
      "muscle-exercises",
      <MuscleExercisesSheet
        label={label}
        ids={ids}
        share={pct >= 1 ? `${pct}% van je sets ${periodText}` : null}
      />
    );
  };
  const onKey = (e: KeyboardEvent, label: string, ids: string[]) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openMuscle(label, ids);
    }
  };

  const parts = side === "front" ? FEMALE_FRONT : FEMALE_BACK;
  const outline = side === "front" ? FEMALE_FRONT_OUTLINE : FEMALE_BACK_OUTLINE;
  const viewBox = `${vb.x} ${vb.y} ${vb.w} ${vb.h}`;
  const summary =
    placed.length > 0
      ? placed
          .slice()
          .sort((a, b) => b.pct - a.pct)
          .map((p) => `${p.l.label} ${p.pct}%`)
          .join(", ")
      : "nog geen sets";

  return (
    <section aria-labelledby="spierkaart-titel">
      <h2 id="spierkaart-titel" className="sr-only">
        Spierkaart
      </h2>
      <div role="tablist" aria-label="Periode" className="grid grid-cols-3 gap-1 rounded-card bg-surface p-1">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={period === p.id}
            onClick={() => setPeriod(p.id)}
            className={`h-9 rounded-[4px] text-[12.5px] ${
              period === p.id ? "bg-surface-2 font-medium text-ink" : "text-muted"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between text-[11px]">
        <span className="text-muted">Deel van je sets {periodText}</span>
        <button
          type="button"
          onClick={() => setSide(side === "front" ? "back" : "front")}
          className="flex items-center gap-1 text-ink"
        >
          {side === "front" ? (
            <>
              Achterkant <ChevronRight size={14} strokeWidth={1.6} />
            </>
          ) : (
            <>
              <ChevronLeft size={14} strokeWidth={1.6} /> Voorkant
            </>
          )}
        </button>
      </div>

      <p className="sr-only">
        Spierkaart {side === "front" ? "voorkant" : "achterkant"}: {summary}. Kies een spier om oefeningen te zien.
      </p>
      <div className="relative mx-auto mt-5" style={{ width: BOX_W, height: FIG_H }}>
        <svg
          viewBox={viewBox}
          width={figW}
          height={FIG_H}
          className="absolute top-0"
          style={{ left: x0 }}
        >
          <defs>
            <clipPath id={clipId}>
              <path clipRule="evenodd" d={OUTLINE_CLIP[side]} />
            </clipPath>
          </defs>
          <path
            d={outline}
            aria-hidden="true"
            clipPath={`url(#${clipId})`}
            fill="none"
            stroke="color-mix(in srgb, var(--color-ink) 28%, transparent)"
            strokeWidth={3}
          />
          {parts.filter((p) => p.slug !== "head").map((p) => {
            const tap = TAP[side][p.slug];
            if (!tap) return p.d.map((d, j) => <path key={`${p.slug}-${j}`} d={d} fill={fill(p.slug)} aria-hidden="true" />);
            return (
              <g
                key={p.slug}
                role="button"
                tabIndex={0}
                aria-label={`${tap.label}: oefeningen bekijken`}
                onClick={() => openMuscle(tap.label, tap.ids)}
                onKeyDown={(e) => onKey(e, tap.label, tap.ids)}
                className="cursor-pointer outline-none [&:focus-visible>path]:stroke-ink [&:focus-visible>path]:stroke-[4] [&:hover>path]:brightness-125"
              >
                {p.d.map((d, j) => (
                  <path key={j} d={d} fill={fill(p.slug)} />
                ))}
              </g>
            );
          })}
          <FigureHead
            side={side}
            skin="color-mix(in srgb, var(--color-ink) 6%, transparent)"
            hair="color-mix(in srgb, var(--color-ink) 16%, transparent)"
            stroke="color-mix(in srgb, var(--color-ink) 28%, transparent)"
            strokeWidth={3}
          />
        </svg>
        <svg aria-hidden="true" width={BOX_W} height={FIG_H} className="pointer-events-none absolute top-0 left-0 overflow-visible">
          {placed.map((p) => {
            const ex = p.l.side === "L" ? p.w : BOX_W - p.w;
            return (
              <g key={p.l.label}>
                <line x1={ex} y1={p.y} x2={p.ax} y2={p.ay} stroke="color-mix(in srgb, var(--color-ink) 50%, transparent)" strokeWidth={1} />
                <circle cx={p.ax} cy={p.ay} r={2.6} fill="var(--color-ink)" />
              </g>
            );
          })}
        </svg>
        {placed.map((p) => (
          <button
            type="button"
            key={p.l.label}
            onClick={() => openMuscle(p.l.label, p.l.ids)}
            aria-label={`${p.l.label}, ${p.pct}%: oefeningen bekijken`}
            className="absolute flex items-center justify-center gap-1 rounded-[4px] bg-chip text-[12px] whitespace-nowrap text-ink backdrop-blur-sm"
            style={{
              top: p.y - CHIP_H / 2,
              height: CHIP_H,
              width: p.w,
              ...(p.l.side === "L" ? { left: 0 } : { right: 0 }),
            }}
          >
            <b className="font-semibold">{p.pct}%</b>
            {p.l.label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-[13px] text-muted">
        {data && total === 0 ? "Nog geen sets in deze periode. " : ""}Tik op een spier voor oefeningen die hem trainen.
      </p>
    </section>
  );
}
