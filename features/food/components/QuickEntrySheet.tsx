"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { Chip } from "@/shared/ui/Chip";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  FOOD_GROUP_KEYS,
  FOOD_GROUPS,
  MOMENT_KEYS,
  MOMENT_LABEL,
  NUTRIENT_KEYS,
  emptyNutrients,
  parseAmount,
  type FoodGroupKey,
  type MomentKey,
  type NutrientKey,
} from "../lib/food";
import { formatLongDay } from "../lib/days";

const FIELDS: { key: NutrientKey; label: string; unit: string }[] = [
  { key: "kcal", label: "Calorieën", unit: "kcal" },
  { key: "protein", label: "Eiwit", unit: "g" },
  { key: "carbs", label: "Koolhydraten", unit: "g" },
  { key: "sugar", label: "Suiker", unit: "g" },
  { key: "fat", label: "Vet", unit: "g" },
  { key: "saturatedFat", label: "Verzadigd vet", unit: "g" },
];

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue";
const labelClass = "mb-1.5 block text-[12.5px] font-semibold text-muted";

/** Add something that isn't in the product list, like an oliebol, by typing
 * its name and the values for what you ate. */
export function QuickEntrySheet({
  day,
  initialMoment,
  initialName = "",
}: {
  day: string;
  initialMoment: MomentKey;
  initialName?: string;
}) {
  const { pop } = useSheet();
  const addCustomEntry = useMutation(api.food.addCustomEntry);
  const [name, setName] = useState(initialName);
  const [grams, setGrams] = useState("");
  const [values, setValues] = useState<Record<NutrientKey, string>>(
    () => Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, ""])) as Record<NutrientKey, string>
  );
  const [moment, setMoment] = useState<MomentKey>(initialMoment);
  const [group, setGroup] = useState<FoodGroupKey | null>(null);
  const [isRedMeat, setIsRedMeat] = useState(false);
  const [estimated, setEstimated] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (saving) return;
    if (!name.trim()) return setError("Geef het een naam, bijv. oliebol.");
    const amount = parseAmount(grams);
    if (!(amount > 0)) return setError("Vul in hoeveel gram (of ml) je hebt gegeten.");
    if (!group) return setError("Kies een categorie.");
    const nutrients = emptyNutrients();
    for (const f of FIELDS) {
      const raw = values[f.key].trim();
      if (!raw) continue;
      const n = parseAmount(raw);
      if (!(n >= 0)) return setError(`${f.label}: dat is geen geldig getal.`);
      nutrients[f.key] = n;
    }
    if (nutrients.kcal === 0) return setError("Vul in elk geval de calorieën in.");
    setSaving(true);
    setError(null);
    try {
      await addCustomEntry({ date: day, moment, group, isRedMeat, name, grams: amount, estimated, ...nutrients });
      pop();
    } catch {
      setError("Opslaan is niet gelukt. Controleer je verbinding en probeer het opnieuw.");
      setSaving(false);
    }
  }

  return (
    <div className="p-4">
      <SheetHeader title="Zelf invullen" onClose={pop} />
      <p className="-mt-2 mb-4 text-center text-[12.5px] text-muted">{formatLongDay(day)}</p>

      <label htmlFor="q-name" className={labelClass}>
        Wat heb je gegeten?
      </label>
      <input
        id="q-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Bijv. oliebol met amandelspijs"
        className={`${inputClass} mb-4`}
      />

      <label htmlFor="q-grams" className={labelClass}>
        Hoeveelheid ({group ? FOOD_GROUPS[group].unit : "g"})
      </label>
      <input
        id="q-grams"
        type="text"
        inputMode="decimal"
        value={grams}
        onChange={(e) => setGrams(e.target.value)}
        placeholder="bijv. 80"
        className={`${inputClass} mb-4`}
      />

      <div className={labelClass}>Voedingswaarden voor deze hoeveelheid</div>
      <div className="mb-1 grid grid-cols-2 gap-x-3 gap-y-2.5">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={`q-${f.key}`} className="mb-1 block text-[12px] text-muted">
              {f.label}
            </label>
            <div className="flex items-center rounded-xl border border-line bg-surface focus-within:border-blue">
              <input
                id={`q-${f.key}`}
                type="text"
                inputMode="decimal"
                value={values[f.key]}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                placeholder="0"
                className="min-w-0 flex-1 bg-transparent py-2.5 pl-3 text-base outline-none placeholder:text-muted-2"
              />
              <span className="pr-3 text-[12.5px] text-muted">{f.unit}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mb-4 text-[11.5px] text-muted-2">Leeg laten telt als 0.</p>

      <label className="mb-4 flex items-start gap-3 rounded-xl bg-surface px-3.5 py-3 text-[14px]">
        <input
          type="checkbox"
          checked={estimated}
          onChange={(e) => setEstimated(e.target.checked)}
          className="mt-0.5 h-5 w-5 accent-[var(--color-blue)]"
        />
        <span>
          Dit is een schatting
          <span className="block text-[12px] text-muted">Uitvinken als de waarden van een etiket komen.</span>
        </span>
      </label>

      <div className={labelClass}>Moment</div>
      <div className="mb-4 flex flex-wrap gap-2">
        {MOMENT_KEYS.map((m) => (
          <Chip key={m} small active={moment === m} onClick={() => setMoment(m)}>
            {MOMENT_LABEL[m]}
          </Chip>
        ))}
      </div>

      <div className={labelClass}>Categorie</div>
      <div className="mb-3 flex flex-wrap gap-2">
        {FOOD_GROUP_KEYS.map((g) => (
          <Chip key={g} small active={group === g} onClick={() => setGroup(g)}>
            {FOOD_GROUPS[g].label}
          </Chip>
        ))}
      </div>
      {group === "meat" && (
        <label className="mb-3 flex items-center gap-3 rounded-xl bg-surface px-3.5 py-3 text-[14.5px]">
          <input
            type="checkbox"
            checked={isRedMeat}
            onChange={(e) => setIsRedMeat(e.target.checked)}
            className="h-5 w-5 accent-[var(--color-blue)]"
          />
          Rood vlees
        </label>
      )}

      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="mt-4 w-full rounded-2xl bg-blue py-4 text-[15.5px] font-bold text-white disabled:opacity-50"
      >
        {saving ? "Opslaan…" : `Toevoegen aan ${MOMENT_LABEL[moment]}`}
      </button>
    </div>
  );
}
