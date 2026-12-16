"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Chip } from "@/shared/ui/Chip";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  FOOD_GROUPS,
  MOMENT_KEYS,
  MOMENT_LABEL,
  NUTRIENT_KEYS,
  emptyNutrients,
  formatAmount,
  parseAmount,
  scaleNutrients,
  type FoodGroupKey,
  type MomentKey,
  type NutrientKey,
} from "../lib/food";
import { formatLongDay } from "../lib/days";
import { GroupSelect } from "./GroupSelect";
import { NutrientStrip } from "./NutritionTable";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";

const FIELDS: { key: NutrientKey; label: string; unit: string }[] = [
  { key: "kcal", label: "Calorieën", unit: "kcal" },
  { key: "fat", label: "Vet", unit: "g" },
  { key: "saturatedFat", label: "Verzadigd vet", unit: "g" },
  { key: "carbs", label: "Koolhydraten", unit: "g" },
  { key: "sugar", label: "Suiker", unit: "g" },
  { key: "protein", label: "Eiwit", unit: "g" },
];

type Basis = "per100" | "total" | "unknown";

const inputClass =
  "w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue";
const labelClass = "mb-1.5 block text-[12.5px] font-medium text-muted";
const toInput = (n: number) =>
  n ? String(Math.round(n * 100) / 100).replace(".", ",") : "";

/** Add (or correct) something that isn't in the product list, like a burger
 * or an oliebol: a name and an amount, plus the nutrition values if you
 * know them — per 100 g, for what you ate, or not at all yet. */
export function QuickEntrySheet({
  day,
  initialMoment,
  initialName,
  initialGrams,
  entry,
  weekend = false,
}: {
  day: string;
  /** Add as a weekend estimate (Weekend tab) instead of to the normal day. */
  weekend?: boolean;
  initialMoment?: MomentKey;
  /** Prefill from the quick add form ("oliebol", "80"). */
  initialName?: string;
  initialGrams?: string;
  /** Edit this typed-in diary entry instead of adding a new one. */
  entry?: Doc<"foodEntries">;
}) {
  const { pop } = useSheet();
  const addCustomEntry = useMutation(api.food.addCustomEntry);
  const updateCustomEntry = useMutation(api.food.updateCustomEntry);
  const [name, setName] = useState(entry?.productName ?? initialName ?? "");
  const [grams, setGrams] = useState(entry ? toInput(entry.grams) : (initialGrams ?? ""));
  const [values, setValues] = useState<Record<NutrientKey, string>>(
    () =>
      Object.fromEntries(
        NUTRIENT_KEYS.map((k) => [
          k,
          entry && !entry.valuesMissing ? toInput(entry[k]) : "",
        ]),
      ) as Record<NutrientKey, string>,
  );
  const [moment, setMoment] = useState<MomentKey>(
    entry?.moment ?? initialMoment ?? "dinner",
  );
  const [group, setGroup] = useState<FoodGroupKey | null>(entry?.group ?? null);
  const [isRedMeat, setIsRedMeat] = useState(entry?.isRedMeat ?? false);
  // Off unless ticked: Martina weighs what she eats. A new weekend estimate
  // starts ticked, since those days aren't weighed.
  const [estimated, setEstimated] = useState(entry ? entry.estimated === true : weekend);
  // A new entry starts on "per 100 g" (labels and websites list that); an
  // existing one already holds the values for what was eaten.
  const [basis, setBasis] = useState<Basis>(entry ? "total" : "per100");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const amount = parseAmount(grams);
  const typed = emptyNutrients();
  let badField: string | null = null;
  for (const f of FIELDS) {
    const raw = values[f.key].trim();
    if (!raw) continue;
    const n = parseAmount(raw);
    if (!(n >= 0)) badField = f.label;
    else typed[f.key] = n;
  }
  const valuesKnown = basis !== "unknown";
  // What ends up in the diary: the values for the amount eaten.
  const totals =
    basis === "per100" ? scaleNutrients(typed, amount > 0 ? amount : 0) : typed;
  const unit = group ? FOOD_GROUPS[group].unit : "g";

  async function save() {
    if (saving) return;
    if (!name.trim()) return setError("Geef het een naam, bijv. burger.");
    if (!(amount > 0))
      return setError("Vul in hoeveel gram (of ml) je hebt gegeten.");
    if (!group) return setError("Kies een categorie.");
    if (valuesKnown && badField)
      return setError(`${badField}: dat is geen geldig getal.`);
    if (valuesKnown && typed.kcal === 0)
      return setError(
        "Vul in elk geval de calorieën in, of kies “Weet ik niet”.",
      );
    setSaving(true);
    setError(null);
    const args = {
      date: entry?.date ?? day,
      moment,
      group,
      isRedMeat,
      name,
      grams: amount,
      estimated,
      valuesKnown,
      ...(valuesKnown ? totals : emptyNutrients()),
    };
    try {
      if (entry) await updateCustomEntry({ id: entry._id, ...args });
      else await addCustomEntry({ ...args, isWeekendEstimate: weekend || undefined });
      pop();
    } catch {
      setError(
        "Opslaan is niet gelukt. Controleer je verbinding en probeer het opnieuw.",
      );
      setSaving(false);
    }
  }

  return (
    <div className={`p-4 ${FULL_HEIGHT_SHEET}`}>
      <SheetHeader
        title={entry ? "Aanpassen" : "Zelf invullen"}
        onClose={pop}
      />
      <p className="-mt-2 mb-4 text-center text-[12.5px] text-muted">
        {formatLongDay(entry?.date ?? day)}
        {weekend || entry?.isWeekendEstimate ? " · weekendschatting" : ""}
      </p>

      <div className={labelClass}>Moment</div>
      <div className="mb-6 flex flex-wrap gap-2">
        {MOMENT_KEYS.map((m) => (
          <Chip
            key={m}
            small
            active={moment === m}
            onClick={() => setMoment(m)}
          >
            {MOMENT_LABEL[m]}
          </Chip>
        ))}
      </div>

      <label htmlFor="q-name" className={labelClass}>
        Wat heb je gegeten?
      </label>
      <input
        id="q-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Bijv. burger of oliebol"
        className={`${inputClass} mb-4`}
      />

      <label htmlFor="q-grams" className={labelClass}>
        Hoeveel heb je gegeten? ({unit})
      </label>
      <input
        id="q-grams"
        type="text"
        inputMode="decimal"
        value={grams}
        onChange={(e) => setGrams(e.target.value)}
        placeholder="bijv. 150"
        className={`${inputClass} mb-2`}
      />
      <label className="mb-5 flex items-start gap-3 px-0.5 text-[14px]">
        <input
          type="checkbox"
          checked={estimated}
          onChange={(e) => setEstimated(e.target.checked)}
          className="mt-0.5 h-5 w-5 accent-[var(--color-blue)]"
        />
        <span>
          Gewicht geschat
          <span className="block text-[12px] text-muted">
            Alleen als je het niet hebt gewogen, bijv. hoeveel je van een
            burger at.
          </span>
        </span>
      </label>

      <div className={labelClass}>Voedingswaarden</div>
      <div className="mb-3 grid grid-cols-3 gap-1 rounded-[6px] bg-surface p-1">
        {(
          [
            ["per100", `Per 100 ${unit}`],
            ["total", "Voor wat ik at"],
            ["unknown", "Weet ik niet"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setBasis(id)}
            aria-pressed={basis === id}
            className={`rounded-[6px] px-1 py-2 text-[12.5px] font-medium ${
              basis === id ? "bg-surface-2 text-ink" : "text-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {basis === "unknown" ? (
        <p className="mb-5 rounded-[6px] bg-surface px-3.5 py-3 text-[13px] leading-snug text-muted">
          Prima: dan zet je alleen de naam en het gewicht in je dagboek. Bij de
          regel staat &ldquo;waarden ontbreken&rdquo; en hij telt nog niet mee
          in je totalen. Tik er later op om de waarden in te vullen, of vraag
          Claude via de koppeling: &ldquo;vul mijn ontbrekende voedingswaarden
          aan&rdquo;.
        </p>
      ) : (
        <>
          <div className="mb-1 grid grid-cols-2 gap-x-3 gap-y-2.5">
            {FIELDS.map((f) => (
              <div key={f.key}>
                <label
                  htmlFor={`q-${f.key}`}
                  className="mb-1 block text-[12px] text-muted"
                >
                  {f.label}
                </label>
                <div className="flex items-center rounded-[6px] border border-transparent bg-surface focus-within:border-blue">
                  <input
                    id={`q-${f.key}`}
                    type="text"
                    inputMode="decimal"
                    value={values[f.key]}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [f.key]: e.target.value }))
                    }
                    placeholder="0"
                    className="min-w-0 flex-1 bg-transparent py-2.5 pl-3 text-base outline-none placeholder:text-muted-2"
                  />
                  <span className="pr-3 text-[12.5px] text-muted">
                    {f.unit}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <p className="mb-4 text-[11.5px] text-muted-2">
            Leeg laten telt als 0.
          </p>
          {basis === "per100" && amount > 0 && typed.kcal > 0 && (
            <div className="mb-4">
              <div className="mb-1.5 px-0.5 text-[12.5px] text-muted">
                Voor {estimated ? "ca. " : ""}
                {formatAmount(amount, 1)} {unit}
              </div>
              <NutrientStrip values={totals} />
            </div>
          )}
        </>
      )}

      <label htmlFor="quick-group" className={labelClass}>
        Categorie
      </label>
      <GroupSelect id="quick-group" value={group} onChange={setGroup} />
      {group === "meat" && (
        <label className="mb-3 flex items-center gap-3 rounded-[6px] bg-surface px-3.5 py-3 text-[14.5px]">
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
        data-enter-save
        disabled={saving}
        className="mt-4 w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg disabled:opacity-50"
      >
        {saving
          ? "Opslaan…"
          : entry
            ? "Wijzigingen opslaan"
            : `Toevoegen aan ${MOMENT_LABEL[moment]}`}
      </button>
    </div>
  );
}
