"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Chip } from "@/shared/ui/Chip";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  FOOD_GROUPS,
  MOMENT_KEYS,
  MOMENT_LABEL,
  formatAmount,
  parseAmount,
  scaleNutrients,
  type FoodGroupKey,
  type MomentKey,
} from "../lib/food";
import { formatDay } from "../lib/days";
import { ProductPickerSheet, type PickedProduct } from "./ProductPickerSheet";
import { GroupSelect } from "./GroupSelect";
import { NutrientStrip } from "./NutritionTable";
import { QuickEntrySheet } from "./QuickEntrySheet";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";

const inputClass =
  "w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue";
const labelClass = "mb-1.5 block text-[12.5px] font-medium text-muted";

/** Add a diary entry, or edit/delete an existing one. */
export function EntrySheet({
  day,
  entry,
  initialMoment,
  weekend = false,
}: {
  day: string;
  entry?: Doc<"foodEntries">;
  initialMoment?: MomentKey;
  /** Add as a weekend estimate (Weekend tab) instead of to the normal day. */
  weekend?: boolean;
}) {
  const { push, pop, replace } = useSheet();
  const products = useQuery(api.food.listProducts);
  const addEntry = useMutation(api.food.addEntry);
  const updateEntry = useMutation(api.food.updateEntry);
  const deleteEntry = useMutation(api.food.deleteEntry);

  const [picked, setPicked] = useState<PickedProduct | null>(null);
  const [grams, setGrams] = useState(entry ? String(entry.grams) : "");
  const [moment, setMoment] = useState<MomentKey>(entry?.moment ?? initialMoment ?? "breakfast");
  const [group, setGroup] = useState<FoodGroupKey | null>(entry?.group ?? null);
  const [isRedMeat, setIsRedMeat] = useState(entry?.isRedMeat ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // When editing, the entry's product (if it still exists) is the default.
  const entryProduct = entry?.productId ? products?.find((p) => p._id === entry.productId) : undefined;
  const product: PickedProduct | null = picked ?? entryProduct ?? null;
  const productName = product?.name ?? entry?.productName ?? null;

  const amount = parseAmount(grams);
  const unit = group ? FOOD_GROUPS[group].unit : "g";
  const preview =
    amount > 0
      ? product
        ? scaleNutrients(product, amount)
        : entry && entry.grams > 0
          ? {
              kcal: (entry.kcal * amount) / entry.grams,
              protein: (entry.protein * amount) / entry.grams,
              carbs: (entry.carbs * amount) / entry.grams,
              sugar: (entry.sugar * amount) / entry.grams,
              fat: (entry.fat * amount) / entry.grams,
              saturatedFat: (entry.saturatedFat * amount) / entry.grams,
            }
          : null
      : null;

  function openPicker() {
    push(
      "food-product-picker",
      <ProductPickerSheet
        onPick={(p) => {
          setPicked(p);
          setError(null);
        }}
      />
    );
  }

  async function save() {
    if (saving) return;
    if (!productName) return setError("Kies eerst een product.");
    if (!(amount > 0)) return setError("Vul in hoeveel je hebt gegeten of gedronken.");
    if (!group) return setError("Kies een categorie.");
    setSaving(true);
    setError(null);
    try {
      if (entry) {
        await updateEntry({
          id: entry._id,
          date: entry.date,
          moment,
          group,
          isRedMeat,
          productId: product?._id,
          grams: amount,
        });
      } else {
        if (!product) throw new Error("Kies eerst een product.");
        await addEntry({
          date: day,
          moment,
          group,
          isRedMeat,
          productId: product._id,
          grams: amount,
          isWeekendEstimate: weekend || undefined,
        });
      }
      pop();
    } catch {
      setError("Opslaan mislukt. Controleer je verbinding en probeer het opnieuw.");
      setSaving(false);
    }
  }

  return (
    <div className={`p-4 ${FULL_HEIGHT_SHEET}`}>
      <SheetHeader title={entry ? "Eten bewerken" : "Eten toevoegen"} onClose={pop} />
      <p className="mb-4 text-center text-[12.5px] text-muted-2">
        {formatDay(entry?.date ?? day)}
        {weekend || entry?.isWeekendEstimate ? " · weekendschatting" : ""}
      </p>

      <div className={labelClass}>Moment</div>
      <div className="mb-6 flex flex-wrap gap-2">
        {MOMENT_KEYS.map((m) => (
          <Chip key={m} small active={moment === m} onClick={() => setMoment(m)}>
            {MOMENT_LABEL[m]}
          </Chip>
        ))}
      </div>

      <label className={labelClass}>Product</label>
      <button
        type="button"
        onClick={openPicker}
        className={`${inputClass} mb-4 flex items-center justify-between text-left`}
      >
        <span className={`truncate ${productName ? "" : "text-muted-2"}`}>
          {productName ?? "Zoek in je producten…"}
        </span>
        <span className="pl-2 text-[13px] font-semibold text-blue">{productName ? "Wijzig" : "Kies"}</span>
      </button>
      {!entry && !picked && (
        <button
          type="button"
          onClick={() => replace("food-quick", <QuickEntrySheet day={day} initialMoment={moment} weekend={weekend} />)}
          className="-mt-2.5 mb-4 px-0.5 text-[13px] font-medium text-blue"
        >
          Staat het niet in je lijst? Vul het zelf in
        </button>
      )}
      {entry?.estimated && (
        <p className="-mt-2.5 mb-4 px-0.5 text-[12.5px] text-muted">De hoeveelheid is geschat.</p>
      )}

      <label className={labelClass} htmlFor="food-grams">
        Hoeveelheid ({unit})
      </label>
      <input
        id="food-grams"
        type="text"
        inputMode="decimal"
        placeholder="bijv. 150"
        value={grams}
        onChange={(e) => setGrams(e.target.value)}
        className={`${inputClass} mb-2`}
      />
      {preview || product ? (
        <div className="mb-6">
          <div className="mb-1.5 px-0.5 text-[12.5px] text-muted">
            {preview ? `Voor ${formatAmount(amount, 1)} ${unit}` : "Per 100 g"}
          </div>
          <NutrientStrip values={preview ?? product!} />
        </div>
      ) : (
        <div className="mb-4" />
      )}


      <label htmlFor="entry-group" className={labelClass}>
        Categorie
      </label>
      <GroupSelect id="entry-group" value={group} onChange={setGroup} />

      {group === "meat" && (
        <label className="mb-3 flex items-center gap-3 rounded-[6px] bg-surface px-3.5 py-3 text-[14.5px]">
          <input
            type="checkbox"
            checked={isRedMeat}
            onChange={(e) => setIsRedMeat(e.target.checked)}
            className="h-5 w-5 accent-[var(--color-blue)]"
          />
          Rood vlees <span className="text-muted-2">(telt mee voor de weeklimiet)</span>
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
        {saving ? "Opslaan…" : entry ? "Wijzigingen opslaan" : weekend ? "Toevoegen aan weekend" : "Toevoegen aan dagboek"}
      </button>

      {entry && (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="mx-auto mt-5 mb-1 block text-[15px] font-medium text-danger"
        >
          Verwijderen uit dagboek
        </button>
      )}

      <ConfirmDialog
        open={confirmDelete}
        danger
        message={`"${entry?.productName}" van deze dag verwijderen?`}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          if (!entry) return;
          try {
            await deleteEntry({ id: entry._id });
            pop();
          } catch {
            setError("Verwijderen mislukt. Probeer het opnieuw.");
          }
        }}
      />
    </div>
  );
}
