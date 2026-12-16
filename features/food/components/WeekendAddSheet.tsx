"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Chip } from "@/shared/ui/Chip";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { formatLongDay } from "../lib/days";
import { MOMENT_KEYS, MOMENT_LABEL, emptyNutrients, parseAmount, type MomentKey } from "../lib/food";
import { EntrySheet } from "./EntrySheet";

const inputClass =
  "w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue";
const labelClass = "mb-1.5 block text-[12.5px] font-medium text-muted";

/**
 * Note down something eaten in the weekend: only what it was, and how much
 * if she knows. No nutrition values: Martina doesn't know those for weekend
 * food and isn't meant to look them up. The row is saved with "values
 * missing" and Claude fills in the amount and the values through the
 * connector ("vul mijn weekend aan"). Also edits such a note.
 */
export function WeekendAddSheet({
  day,
  dayName,
  entry,
}: {
  day: string;
  /** "zaterdag" or "zondag", for the button. */
  dayName: string;
  /** Edit this note (a weekend row that has no values yet). */
  entry?: Doc<"foodEntries">;
}) {
  const { pop, replace } = useSheet();
  const addCustomEntry = useMutation(api.food.addCustomEntry);
  const updateCustomEntry = useMutation(api.food.updateCustomEntry);
  const [name, setName] = useState(entry?.productName ?? "");
  const [grams, setGrams] = useState(entry && entry.grams > 0 ? String(entry.grams).replace(".", ",") : "");
  const [moment, setMoment] = useState<MomentKey>(entry?.moment ?? "dinner");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (saving) return;
    if (!name.trim()) return setError("Typ wat je hebt gegeten, bijv. halve pizza margherita.");
    const typed = grams.trim();
    const amount = typed ? parseAmount(typed) : 0;
    if (typed && !(amount > 0 && amount <= 5000)) return setError("Hoeveel: vul een getal in, of laat het leeg.");
    setSaving(true);
    setError(null);
    const args = {
      date: day,
      moment,
      group: entry?.group ?? ("other" as const),
      isRedMeat: entry?.isRedMeat ?? false,
      name,
      grams: amount,
      // An amount she typed is one she knows; without one Claude estimates.
      estimated: false,
      valuesKnown: false,
      ...emptyNutrients(),
    };
    try {
      if (entry) await updateCustomEntry({ id: entry._id, ...args });
      else await addCustomEntry({ ...args, isWeekendEstimate: true });
      pop();
    } catch {
      setError("Opslaan is niet gelukt. Controleer je verbinding en probeer het opnieuw.");
      setSaving(false);
    }
  }

  return (
    <div className={`p-4 ${FULL_HEIGHT_SHEET}`}>
      <SheetHeader title={entry ? "Aanpassen" : "Wat at je?"} onClose={pop} />
      <p className="mb-5 text-center text-[12.5px] text-muted">{formatLongDay(day)}</p>

      <div className={labelClass}>Moment</div>
      <div className="mb-6 flex flex-wrap gap-2">
        {MOMENT_KEYS.map((m) => (
          <Chip key={m} small active={moment === m} onClick={() => setMoment(m)}>
            {MOMENT_LABEL[m]}
          </Chip>
        ))}
      </div>

      <label htmlFor="wk-name" className={labelClass}>
        Wat heb je gegeten?
      </label>
      <input
        id="wk-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Bijv. halve pizza margherita, gedeeld"
        className={`${inputClass} mb-5`}
      />

      <label htmlFor="wk-grams" className={labelClass}>
        Hoeveel? (gram of ml, mag leeg)
      </label>
      <input
        id="wk-grams"
        type="text"
        inputMode="decimal"
        value={grams}
        onChange={(e) => setGrams(e.target.value)}
        placeholder="Weet je het niet? Laat leeg"
        className={`${inputClass} mb-5`}
      />

      <p className="mb-2 rounded-[6px] bg-surface px-4 py-3.5 text-[13px] leading-relaxed text-muted">
        De voedingswaarden hoef je niet in te vullen. Zeg in Claude{" "}
        <span className="text-ink">&ldquo;vul mijn weekend aan&rdquo;</span>: Claude schat dan de hoeveelheid en de
        waarden en zet ze erbij. Tot die tijd telt de regel nog niet mee in je totalen.
      </p>

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="mt-4 w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg disabled:opacity-50"
      >
        {saving ? "Opslaan…" : entry ? "Wijzigingen opslaan" : `Toevoegen aan ${dayName}`}
      </button>

      {!entry && (
        <button
          type="button"
          onClick={() => replace("food-entry", <EntrySheet day={day} weekend initialMoment={moment} />)}
          className="mx-auto mt-5 block py-1 text-[14px] text-blue"
        >
          Of kies iets uit je productenlijst
        </button>
      )}
    </div>
  );
}
