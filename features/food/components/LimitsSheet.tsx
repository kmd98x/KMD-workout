"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  DEFAULT_LIMITS,
  NUTRIENT_KEYS,
  NUTRIENT_LABEL,
  NUTRIENT_UNIT,
  parseAmount,
  type NutrientKey,
  type Nutrients,
} from "../lib/food";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";

const inputClass =
  "w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue";

export function LimitsSheet({ initial }: { initial: Nutrients }) {
  const { pop } = useSheet();
  const setLimits = useMutation(api.food.setLimits);
  const [fields, setFields] = useState<Record<NutrientKey, string>>(() => {
    const f = {} as Record<NutrientKey, string>;
    for (const k of NUTRIENT_KEYS) f[k] = String(initial[k]);
    return f;
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (saving) return;
    const values = {} as Nutrients;
    for (const k of NUTRIENT_KEYS) {
      const n = parseAmount(fields[k]);
      if (!(n >= 0)) return setError(`${NUTRIENT_LABEL[k]} moet een getal zijn.`);
      values[k] = n;
    }
    setSaving(true);
    try {
      await setLimits(values);
      pop();
    } catch {
      setError("Opslaan mislukt. Controleer je verbinding en probeer het opnieuw.");
      setSaving(false);
    }
  }

  return (
    <div className={`p-4 ${FULL_HEIGHT_SHEET}`}>
      <SheetHeader title="Daglimieten" onClose={pop} />
      <div className="mb-2 grid grid-cols-2 gap-2.5">
        {NUTRIENT_KEYS.map((k) => (
          <label key={k} className="block">
            <span className="mb-1 block text-[12.5px] font-medium text-muted">
              {NUTRIENT_LABEL[k]} ({NUTRIENT_UNIT[k]})
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={fields[k]}
              onChange={(e) => setFields((f) => ({ ...f, [k]: e.target.value }))}
              className={inputClass}
            />
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          const f = {} as Record<NutrientKey, string>;
          for (const k of NUTRIENT_KEYS) f[k] = String(DEFAULT_LIMITS[k]);
          setFields(f);
        }}
        className="mt-1 text-[13px] font-medium text-muted"
      >
        Terug naar standaard
      </button>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <button
        type="button"
        onClick={save}
        data-enter-save
        disabled={saving}
        className="mt-5 w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg disabled:opacity-50"
      >
        {saving ? "Opslaan…" : "Limieten opslaan"}
      </button>
    </div>
  );
}
