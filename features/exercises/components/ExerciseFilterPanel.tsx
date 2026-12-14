"use client";

import { useState } from "react";
import { Chip } from "@/shared/ui/Chip";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { FILTER_CHOICES, NO_FILTERS, type Filters } from "../library/browse";

type ListKey = "region" | "group" | "muscle" | "equipment" | "type" | "movement" | "goal" | "side";

const SECTIONS: { key: ListKey; label: string; hint?: string }[] = [
  { key: "goal", label: "Trainingsdoel", hint: "Oefeningen die hier geschikt of zeer geschikt voor zijn." },
  { key: "region", label: "Lichaamsdeel" },
  { key: "group", label: "Spiergroep" },
  { key: "equipment", label: "Materiaal" },
  { key: "type", label: "Soort oefening" },
  { key: "side", label: "Uitvoering" },
  { key: "movement", label: "Beweging" },
];

const MUSCLE_PREVIEW = 18;

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

/** Filter choices for the exercise picker, shown in the picker itself. */
export function FilterPanel({
  value,
  resultCount,
  onChange,
  onDone,
}: {
  value: Filters;
  resultCount: number;
  onChange: (f: Filters) => void;
  onDone: () => void;
}) {
  const [muscleQuery, setMuscleQuery] = useState("");
  const mq = muscleQuery.trim().toLowerCase();
  const muscles = FILTER_CHOICES.muscle.filter(
    (m) => value.muscle.includes(m.key) || (mq ? `${m.key} ${m.label}`.toLowerCase().includes(mq) : true),
  );
  const shownMuscles = mq ? muscles : muscles.slice(0, MUSCLE_PREVIEW);

  return (
    <div className="flex min-h-[92dvh] flex-col px-4 md:min-h-[88dvh]">
      <SheetHeader title="Filters" onClose={onDone} closeIcon="back" />
      <div className="flex-1 pb-28">
        {SECTIONS.map((s) => (
          <section key={s.key} className="mb-6">
            <h3 className="mb-1 text-[14px] font-medium text-ink">{s.label}</h3>
            {s.hint && <p className="mb-2 text-[12.5px] leading-snug text-muted-2">{s.hint}</p>}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {FILTER_CHOICES[s.key].map((c) => (
                <Chip
                  key={c.key}
                  small
                  active={(value[s.key] as string[]).includes(c.key)}
                  onClick={() => onChange({ ...value, [s.key]: toggle(value[s.key] as string[], c.key) })}
                >
                  {c.label}
                </Chip>
              ))}
            </div>
          </section>
        ))}

        <section className="mb-6">
          <h3 className="mb-2 text-[14px] font-medium text-ink">Spier</h3>
          <input
            type="search"
            value={muscleQuery}
            onChange={(e) => setMuscleQuery(e.target.value)}
            placeholder="Zoek een spier, bv. gluteus medius"
            className="mb-2.5 w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-blue"
          />
          <div className="flex flex-wrap gap-1.5">
            {shownMuscles.map((m) => (
              <Chip
                key={m.key}
                small
                active={value.muscle.includes(m.key)}
                onClick={() => onChange({ ...value, muscle: toggle(value.muscle, m.key) })}
              >
                {m.label}
              </Chip>
            ))}
          </div>
          <label className="mt-3 flex items-center gap-2.5 text-[13.5px] text-muted">
            <input
              type="checkbox"
              checked={value.primaryOnly}
              onChange={(e) => onChange({ ...value, primaryOnly: e.target.checked })}
              className="h-4.5 w-4.5 accent-[var(--color-beige)]"
            />
            Alleen als hoofdspier
          </label>
        </section>

        <section className="mb-6">
          <h3 className="mb-1 text-[14px] font-medium text-ink">Specialistisch</h3>
          <p className="mb-2 text-[12.5px] leading-snug text-muted-2">
            Oefeningen voor revalidatie, handen, nek, ademhaling, bekkenbodem en rotator cuff. Bij klachten liefst met
            begeleiding van een fysiotherapeut.
          </p>
          <Chip small active={value.specialist} onClick={() => onChange({ ...value, specialist: !value.specialist })}>
            Toon specialistische oefeningen
          </Chip>
        </section>
      </div>

      <div className="sticky bottom-0 -mx-4 flex gap-2 bg-bg px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => onChange(NO_FILTERS)}
          className="h-12 rounded-[6px] bg-surface px-4 text-[14.5px] text-muted"
        >
          Wis alles
        </button>
        <button
          type="button"
          onClick={onDone}
          className="h-12 flex-1 rounded-[6px] bg-beige text-[15px] font-medium text-bg"
        >
          Toon {resultCount} {resultCount === 1 ? "oefening" : "oefeningen"}
        </button>
      </div>
    </div>
  );
}

/** The active filters as removable chips. */
export function filterChipLabels(f: Filters): { id: string; label: string; remove: (f: Filters) => Filters }[] {
  const out: { id: string; label: string; remove: (f: Filters) => Filters }[] = [];
  const keys: ListKey[] = ["goal", "region", "group", "muscle", "equipment", "type", "side", "movement"];
  for (const k of keys) {
    for (const v of f[k] as string[]) {
      const label =
        (FILTER_CHOICES[k] as { key: string; label: string }[]).find((c) => c.key === v)?.label ?? v;
      out.push({
        id: `${k}:${v}`,
        label: k === "muscle" && f.primaryOnly ? `${label} (hoofdspier)` : label,
        remove: (cur) => ({ ...cur, [k]: (cur[k] as string[]).filter((x) => x !== v) }),
      });
    }
  }
  if (f.specialist) out.push({ id: "sp", label: "Specialistisch", remove: (cur) => ({ ...cur, specialist: false }) });
  return out;
}
