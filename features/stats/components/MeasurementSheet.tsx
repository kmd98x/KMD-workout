"use client";

import { useMutation, useQuery } from "convex/react";
import { Ruler, Scale } from "lucide-react";
import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { calculateAdultBmi } from "@/shared/lib/bmi";
import { parseDateInputValue, toDateInputValue } from "@/shared/lib/date";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { SCALE_FIELDS, TAPE_FIELDS, fmt, type MeasureDef, type MeasureKey } from "../lib/measurements";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";

type Values = Partial<Record<MeasureKey, string>>;

const toInput = (n: number | undefined) => (n === undefined ? "" : String(n).replace(".", ","));
const parse = (s: string | undefined) => {
  if (!s || !s.trim()) return undefined;
  const n = Number(s.replace(",", ".").trim());
  return Number.isFinite(n) ? n : NaN;
};

/** Enter (or correct) one day's measurement: smart-scale values and tape
 * measurements. Everything may stay empty except at least one field. */
export function MeasurementSheet({
  entries: initialEntries,
  existing,
}: {
  entries: Doc<"measurements">[];
  existing?: Doc<"measurements">;
}) {
  const { pop } = useSheet();
  const entries = useQuery(api.measurements.list) ?? initialEntries;
  const saveDay = useMutation(api.measurements.saveDay);
  const remove = useMutation(api.measurements.remove);
  const profile = useQuery(api.profile.get);

  const [date, setDate] = useState(() => toDateInputValue(existing ? new Date(existing.ts) : new Date()));
  const [values, setValues] = useState<Values>(() => {
    const v: Values = {};
    if (existing) for (const f of [...SCALE_FIELDS, ...TAPE_FIELDS]) v[f.key] = toInput(existing[f.key]);
    return v;
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const ts = parseDateInputValue(date);
  // Another measurement already on the chosen date gets merged into.
  const sameDay = entries.find((e) => e.ts === ts && e._id !== existing?._id);

  /** The most recent value before the chosen date, for the "vorige" hint. */
  const previousOf = (key: MeasureKey) =>
    entries.find((e) => e.ts < ts && typeof e[key] === "number")?.[key] as number | undefined;

  const weight = parse(values.weight);
  const bmi = weight && profile?.heightCm && weight > 0 ? calculateAdultBmi(weight, profile.heightCm) : null;

  async function save() {
    if (saving) return;
    const out: Partial<Record<MeasureKey, number>> = {};
    for (const f of [...SCALE_FIELDS, ...TAPE_FIELDS]) {
      const n = parse(values[f.key]);
      if (n === undefined) continue;
      if (Number.isNaN(n) || n <= 0) return setError(`Controleer ${f.label.toLowerCase()}: dat is geen geldig getal.`);
      out[f.key] = n;
    }
    if (Object.keys(out).length === 0) return setError("Vul minstens één meting in.");
    if (!date || ts > Date.now()) return setError("Kies een datum van vandaag of eerder.");
    setSaving(true);
    setError(null);
    try {
      // Merge with what's already stored on that day (e.g. a weigh-in).
      const merged = sameDay
        ? Object.fromEntries(
            [...SCALE_FIELDS, ...TAPE_FIELDS]
              .filter((f) => typeof sameDay[f.key] === "number")
              .map((f) => [f.key, sameDay[f.key] as number])
          )
        : {};
      await saveDay({ ts, previousTs: existing?.ts, ...merged, ...out });
      pop();
    } catch {
      setError("Opslaan is niet gelukt. Kijk of de getallen kloppen (bijv. 64,7 en niet 647) en probeer het opnieuw.");
      setSaving(false);
    }
  }

  const field = (def: MeasureDef) => {
    const prev = previousOf(def.key);
    return (
      <div key={def.key}>
        <label htmlFor={`m-${def.key}`} className="mb-1.5 block text-[13px] font-medium text-muted">
          {def.label}
        </label>
        <div className="flex items-center rounded-[6px] border border-transparent bg-surface focus-within:border-blue">
          <input
            id={`m-${def.key}`}
            type="text"
            inputMode="decimal"
            value={values[def.key] ?? ""}
            placeholder={prev !== undefined ? fmt(prev, def.decimals) : "—"}
            onChange={(e) => setValues((v) => ({ ...v, [def.key]: e.target.value }))}
            className="min-w-0 flex-1 bg-transparent py-3 pl-3.5 text-base text-ink outline-none placeholder:text-muted-2"
          />
          <span className="pr-3.5 text-[13px] text-muted">{def.unit}</span>
        </div>
        <div className="mt-1 text-[11.5px] text-muted-2 tabular-nums">
          {prev !== undefined ? `vorige: ${fmt(prev, def.decimals)}` : "eerste meting"}
        </div>
      </div>
    );
  };

  return (
    <div className={`p-4 ${FULL_HEIGHT_SHEET}`}>
      <SheetHeader title={existing ? "Meting aanpassen" : "Nieuwe meting"} onClose={pop} />
      <p className="mb-4 text-[13.5px] text-muted">Vul in wat je gemeten hebt. Alles mag leeg blijven.</p>

      <label htmlFor="m-date" className="mb-1.5 block text-[13px] font-medium text-muted">
        Datum
      </label>
      <input
        id="m-date"
        type="date"
        value={date}
        max={toDateInputValue()}
        onChange={(e) => setDate(e.target.value)}
        className="mb-1 w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
      />
      {sameDay && (
        <p className="mb-1 text-[12px] text-muted-2">Op deze dag staat al een meting; je invoer wordt daarbij gezet.</p>
      )}

      <Section icon={<Scale className="h-4 w-4" strokeWidth={2.2} />} tone="blue" title="Weegschaal">
        {SCALE_FIELDS.map(field)}
        <div>
          <div className="mb-1.5 text-[13px] font-medium text-muted">BMI</div>
          <div className="flex items-center rounded-[6px] border border-transparent bg-surface-2 px-3.5 py-3 text-base">
            <span className="flex-1 tabular-nums">{bmi !== null ? fmt(bmi) : "—"}</span>
            <span className="text-[13px] text-muted">auto</span>
          </div>
          <div className="mt-1 text-[11.5px] text-muted-2">
            {profile?.heightCm ? "uit gewicht en lengte" : "vul je lengte in bij BMI"}
          </div>
        </div>
      </Section>

      <Section icon={<Ruler className="h-4 w-4" strokeWidth={2.2} />} tone="orange" title="Omtrek met meetlint">
        {TAPE_FIELDS.map(field)}
      </Section>

      {error && <p className="mt-4 text-sm text-danger">{error}</p>}
      <button
        type="button"
        onClick={save}
        data-enter-save
        disabled={saving}
        className="mt-5 w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg disabled:opacity-50"
      >
        {saving ? "Opslaan…" : "Meting opslaan"}
      </button>
      {existing && (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="mx-auto mt-5 mb-1 block text-[15px] font-medium text-muted hover:text-ink"
        >
          Meting verwijderen
        </button>
      )}
      <ConfirmDialog
        open={confirmDelete}
        danger
        message="Deze hele meting verwijderen?"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          if (!existing) return;
          try {
            await remove({ id: existing._id });
            pop();
          } catch {
            setError("Verwijderen is niet gelukt. Probeer het opnieuw.");
          }
        }}
      />
    </div>
  );
}

function Section({
  icon,
  tone,
  title,
  children,
}: {
  icon: ReactNode;
  tone: "blue" | "orange";
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="mt-6">
      <div className="mb-3 flex items-center gap-2.5">
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-[6px] ${
            tone === "blue" ? "bg-blue-dim text-blue" : "bg-orange/15 text-orange"
          }`}
        >
          {icon}
        </span>
        <span className="text-[14px] font-medium">{title}</span>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-3">{children}</div>
    </div>
  );
}
