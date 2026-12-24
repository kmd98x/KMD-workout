"use client";

import { useMutation } from "convex/react";
import { ScanBarcode } from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  NUTRIENT_KEYS,
  NUTRIENT_LABEL,
  NUTRIENT_UNIT,
  parseAmount,
  type NutrientKey,
  type Nutrients,
} from "../lib/food";
import { lookupBarcode } from "../lib/openFoodFacts";
import { BarcodeScannerSheet } from "./BarcodeScannerSheet";
import type { PickedProduct } from "./ProductPickerSheet";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";

const inputClass =
  "w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue";

type Fields = Record<NutrientKey, string>;

function toFields(n?: Nutrients): Fields {
  const out = {} as Fields;
  for (const k of NUTRIENT_KEYS) out[k] = n ? String(n[k]) : "";
  return out;
}

/** Create or edit a product (nutrition per 100 g), optionally filled in
 * from a barcode via Open Food Facts. */
export function ProductEditorSheet({
  existing,
  initialName = "",
  onSaved,
  onClose,
}: {
  existing?: Doc<"foodProducts">;
  initialName?: string;
  /** Called with the saved product. When given, closing is left to the caller. */
  onSaved?: (p: PickedProduct) => void;
  /** Replaces the default "pop this sheet" when embedded in another sheet. */
  onClose?: () => void;
}) {
  const { push, pop } = useSheet();
  const createProduct = useMutation(api.food.createProduct);
  const updateProduct = useMutation(api.food.updateProduct);
  const deleteProduct = useMutation(api.food.deleteProduct);

  const [name, setName] = useState(existing?.name ?? initialName);
  const [fields, setFields] = useState<Fields>(() => toFields(existing));
  const [barcode, setBarcode] = useState(existing?.barcode ?? "");
  const [lookupState, setLookupState] = useState<{ busy: boolean; message: string | null }>({
    busy: false,
    message: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const close = onClose ?? pop;

  async function runLookup(code: string) {
    setBarcode(code);
    setLookupState({ busy: true, message: null });
    try {
      const found = await lookupBarcode(code);
      if (found.name) setName(found.name);
      setFields(toFields(found.nutrients));
      setLookupState({ busy: false, message: "Ingevuld via Open Food Facts — controleer de waarden en sla op." });
    } catch (e) {
      setLookupState({ busy: false, message: e instanceof Error ? e.message : "Opzoeken mislukt." });
    }
  }

  async function save() {
    if (saving) return;
    const trimmed = name.trim();
    if (!trimmed) return setError("Geef het product een naam.");
    const values = {} as Nutrients;
    for (const k of NUTRIENT_KEYS) {
      const n = parseAmount(fields[k] || "0");
      if (!(n >= 0)) return setError(`${NUTRIENT_LABEL[k]} moet een getal zijn.`);
      values[k] = n;
    }
    setSaving(true);
    setError(null);
    try {
      let id = existing?._id;
      if (existing) {
        await updateProduct({ id: existing._id, name: trimmed, ...values, barcode });
      } else {
        id = await createProduct({ name: trimmed, ...values, barcode });
      }
      if (onSaved && id) onSaved({ _id: id, name: trimmed, ...values });
      else close();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(
        msg.includes("already exists")
          ? `Je hebt al een product met de naam "${trimmed}".`
          : "Opslaan mislukt. Controleer je verbinding en probeer het opnieuw."
      );
      setSaving(false);
    }
  }

  return (
    <div className={`p-4 ${FULL_HEIGHT_SHEET}`}>
      <SheetHeader
        title={existing ? "Product bewerken" : "Nieuw product"}
        onClose={close}
        closeIcon={onClose ? "back" : "x"}
      />

      <div className="mb-4 rounded-card bg-surface p-3.5">
        <div className="mb-2 text-[12.5px] font-medium text-muted">Barcode (optioneel)</div>
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            placeholder="Typ of scan"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            className={`${inputClass} min-w-0 flex-1 bg-surface-2`}
          />
          <button
            type="button"
            disabled={!barcode.trim() || lookupState.busy}
            onClick={() => runLookup(barcode)}
            className="shrink-0 rounded-[6px] bg-surface-2 px-3.5 text-[13.5px] font-semibold text-blue disabled:opacity-40"
          >
            {lookupState.busy ? "…" : "Opzoeken"}
          </button>
          <button
            type="button"
            aria-label="Barcode scannen met camera"
            onClick={() =>
              push("food-barcode", <BarcodeScannerSheet onCode={(code) => void runLookup(code)} />)
            }
            className="flex shrink-0 items-center justify-center rounded-[6px] bg-beige px-3.5 text-bg"
          >
            <ScanBarcode className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>
        {lookupState.message && (
          <p className="mt-2 text-[12.5px] leading-snug text-muted">{lookupState.message}</p>
        )}
      </div>

      <label className="mb-1.5 block text-[12.5px] font-medium text-muted" htmlFor="product-name">
        Naam
      </label>
      <input
        id="product-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="bijv. Griekse yoghurt"
        className={`${inputClass} mb-4`}
      />

      <div className="mb-1.5 text-[12.5px] font-medium text-muted">Per 100 g</div>
      <div className="mb-2 grid grid-cols-2 gap-2.5">
        {NUTRIENT_KEYS.map((k) => (
          <label key={k} className="block">
            <span className="mb-1 block text-[12.5px] font-medium text-muted">
              {NUTRIENT_LABEL[k]} ({NUTRIENT_UNIT[k]})
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={fields[k]}
              onChange={(e) => setFields((f) => ({ ...f, [k]: e.target.value }))}
              className={inputClass}
            />
          </label>
        ))}
      </div>

      {error && <p className="mt-2 text-sm text-danger">{error}</p>}

      <button
        type="button"
        onClick={save}
        data-enter-save
        disabled={saving}
        className="mt-4 w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg disabled:opacity-50"
      >
        {saving ? "Opslaan…" : existing ? "Product opslaan" : "Product toevoegen"}
      </button>

      {existing && (
        <>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="mx-auto mt-5 mb-1 block text-[15px] font-medium text-muted hover:text-ink"
          >
            Product verwijderen
          </button>
          <ConfirmDialog
            open={confirmDelete}
            danger
            message={`"${existing.name}" verwijderen? Dagen die je al hebt ingevuld houden hun waarden.`}
            onCancel={() => setConfirmDelete(false)}
            onConfirm={async () => {
              setConfirmDelete(false);
              try {
                await deleteProduct({ id: existing._id });
                close();
              } catch {
                setError("Verwijderen mislukt. Probeer het opnieuw.");
              }
            }}
          />
        </>
      )}
    </div>
  );
}
