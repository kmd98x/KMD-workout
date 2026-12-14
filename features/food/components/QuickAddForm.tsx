"use client";

import { useMutation, useQuery } from "convex/react";
import { ChevronDown } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  FOOD_GROUP_KEYS,
  FOOD_GROUPS,
  MOMENT_KEYS,
  MOMENT_LABEL,
  parseAmount,
  scaleNutrients,
  type FoodGroupKey,
  type MomentKey,
} from "../lib/food";
import { momentForNow } from "../lib/days";
import { formatNutrient } from "./NutritionTable";
import type { PickedProduct } from "./ProductPickerSheet";
import { QuickEntrySheet } from "./QuickEntrySheet";

const MAX_SUGGESTIONS = 6;

const field =
  "h-12 w-full rounded-[6px] border border-transparent bg-surface-2 px-3.5 text-[15.5px] text-ink outline-none transition-colors placeholder:text-muted-2 focus:border-beige/60";

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1.5 block text-[12.5px] text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

function Select({
  id,
  value,
  onChange,
  children,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${field} appearance-none pr-10 ${value === "" ? "text-muted-2" : ""}`}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-muted"
        strokeWidth={1.8}
      />
    </div>
  );
}

/**
 * The quick way to log food, right in the diary: eetmoment, product (type to
 * search your own products), amount and category, then one button. The
 * category fills itself in from the last time you ate that product.
 * Something that isn't in your list opens "Zelf invullen" with what you typed.
 */
export function QuickAddForm({ day }: { day: string }) {
  const uid = useId();
  const { push } = useSheet();
  const products = useQuery(api.food.listProducts);
  const recent = useQuery(api.food.recentProducts);
  const defaults = useQuery(api.food.productDefaults);
  const addEntry = useMutation(api.food.addEntry);

  const [moment, setMoment] = useState<MomentKey>(() => momentForNow());
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<PickedProduct | null>(null);
  const [grams, setGrams] = useState("");
  const [group, setGroup] = useState<FoodGroupKey | "">("");
  const [isRedMeat, setIsRedMeat] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const gramsRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    },
    []
  );

  // Close the suggestions when tapping anywhere else.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const q = text.trim().toLowerCase();
  const suggestions: PickedProduct[] = useMemo(() => {
    if (!q) return (recent ?? []).slice(0, MAX_SUGGESTIONS);
    if (!products) return [];
    const hits = products.filter((p) => p.nameLower.includes(q));
    return [...hits.filter((p) => p.nameLower.startsWith(q)), ...hits.filter((p) => !p.nameLower.startsWith(q))].slice(
      0,
      MAX_SUGGESTIONS
    );
  }, [q, products, recent]);
  // The last option: type something new, fill it in yourself.
  const showTypeOwn = q.length > 0 && !suggestions.some((p) => p.name.toLowerCase() === q);
  const optionCount = suggestions.length + (showTypeOwn ? 1 : 0);
  const listOpen = open && !picked && optionCount > 0;

  const unit = group ? FOOD_GROUPS[group].unit : "g";
  const amount = parseAmount(grams);
  const kcal = picked && amount > 0 ? scaleNutrients(picked, amount).kcal : null;

  function choose(p: PickedProduct) {
    setPicked(p);
    setText(p.name);
    setOpen(false);
    setError(null);
    const d = defaults?.find((x) => x.productId === p._id);
    if (d?.group) {
      setGroup(d.group);
      setIsRedMeat(d.isRedMeat);
    }
    // Next step: the amount.
    requestAnimationFrame(() => gramsRef.current?.focus({ preventScroll: true }));
  }

  function typeOwn() {
    setOpen(false);
    push(
      "food-quick",
      <QuickEntrySheet day={day} initialMoment={moment} initialName={text.trim()} initialGrams={grams} />
    );
  }

  async function submit() {
    if (saving) return;
    if (!picked) {
      return setError(
        text.trim()
          ? "Kies het product uit de lijst, of tik op “zelf invullen”."
          : "Kies eerst een product."
      );
    }
    if (!(amount > 0)) return setError("Vul in hoeveel je hebt gegeten.");
    if (!group) return setError("Kies een categorie.");
    setSaving(true);
    setError(null);
    try {
      await addEntry({ date: day, moment, group, isRedMeat: group === "meat" && isRedMeat, productId: picked._id, grams: amount });
      setSaved(`${picked.name} staat bij ${MOMENT_LABEL[moment].toLowerCase()}.`);
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setSaved(null), 3000);
      setPicked(null);
      setText("");
      setGrams("");
      setGroup("");
      setIsRedMeat(false);
    } catch {
      setError("Toevoegen is niet gelukt. Controleer je verbinding en probeer het opnieuw.");
    } finally {
      setSaving(false);
    }
  }

  const listId = `${uid}-list`;
  const optionId = (i: number) => `${uid}-opt-${i}`;

  return (
    <section aria-labelledby={`${uid}-title`} className="rounded-card bg-surface px-5 pt-7 pb-6 md:px-7">
      <h2 id={`${uid}-title`} className="text-[19px] font-medium tracking-tight">
        Wat heb je gegeten?
      </h2>

      <form
        className="mt-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {/* On a wider screen: moment and product side by side, amount and
            category lined up under them. */}
        <div className="space-y-4 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-3 md:space-y-0">
          <Field label="Eetmoment" htmlFor={`${uid}-moment`}>
            <Select id={`${uid}-moment`} value={moment} onChange={(v) => setMoment(v as MomentKey)}>
              {MOMENT_KEYS.map((m) => (
                <option key={m} value={m}>
                  {MOMENT_LABEL[m]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Product" htmlFor={`${uid}-product`}>
            <div ref={boxRef} className="relative">
              <input
                id={`${uid}-product`}
                type="text"
                role="combobox"
                aria-expanded={listOpen}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={listOpen ? optionId(active) : undefined}
                autoComplete="off"
                enterKeyHint="next"
                placeholder="Zoek of kies een product"
                value={text}
                onFocus={() => setOpen(true)}
                onChange={(e) => {
                  setText(e.target.value);
                  setPicked(null);
                  setOpen(true);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (!listOpen) return;
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActive((a) => (a + 1) % optionCount);
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => (a - 1 + optionCount) % optionCount);
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    if (active < suggestions.length) choose(suggestions[active]);
                    else typeOwn();
                  } else if (e.key === "Escape") {
                    setOpen(false);
                  }
                }}
                className={field}
              />
              {listOpen && (
                <ul
                  id={listId}
                  role="listbox"
                  aria-label={q ? "Gevonden producten" : "Recent gegeten"}
                  className="absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-[6px] bg-[#3c1d2a] py-1 shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
                >
                  {!q && <li className="px-3.5 pt-1.5 pb-1 text-[12px] text-muted-2">Recent gegeten</li>}
                  {suggestions.map((p, i) => (
                    <li
                      key={p._id}
                      id={optionId(i)}
                      role="option"
                      aria-selected={active === i}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => choose(p)}
                      onPointerEnter={() => setActive(i)}
                      className={`flex cursor-pointer items-baseline justify-between gap-3 px-3.5 py-2.5 text-[15px] ${
                        active === i ? "bg-white/[0.05]" : ""
                      }`}
                    >
                      <span className="truncate">{p.name}</span>
                    </li>
                  ))}
                  {showTypeOwn && (
                    <li
                      id={optionId(suggestions.length)}
                      role="option"
                      aria-selected={active === suggestions.length}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={typeOwn}
                      onPointerEnter={() => setActive(suggestions.length)}
                      className={`cursor-pointer border-t border-line/70 px-3.5 py-2.5 text-[14.5px] text-muted ${
                        active === suggestions.length ? "bg-white/[0.05]" : ""
                      }`}
                    >
                      &ldquo;{text.trim()}&rdquo; staat er niet in? <span className="text-ink">Zelf invullen</span>
                    </li>
                  )}
                </ul>
              )}
            </div>
          </Field>
        </div>

        <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <Field label={`Hoeveel (${unit})`} htmlFor={`${uid}-grams`}>
            <input
              ref={gramsRef}
              id={`${uid}-grams`}
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              placeholder="bijv. 150"
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              className={`${field} tabular-nums`}
            />
          </Field>
          <Field label="Categorie" htmlFor={`${uid}-group`}>
            <Select id={`${uid}-group`} value={group} onChange={(v) => setGroup(v as FoodGroupKey | "")}>
              <option value="" disabled>
                Kies…
              </option>
              {FOOD_GROUP_KEYS.map((g) => (
                <option key={g} value={g}>
                  {FOOD_GROUPS[g].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {group === "meat" && (
          <label className="flex items-center gap-3 text-[14.5px]">
            <input
              type="checkbox"
              checked={isRedMeat}
              onChange={(e) => setIsRedMeat(e.target.checked)}
              className="h-4.5 w-4.5 accent-[var(--color-ink)]"
            />
            Rood vlees <span className="text-muted-2">(telt mee voor de weeklimiet)</span>
          </label>
        )}

        {kcal !== null && (
          <p className="text-[13.5px] text-muted tabular-nums">Komt neer op {formatNutrient(kcal)} kcal.</p>
        )}

        {error && <p className="text-[13.5px] text-danger">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="mt-1 h-12 w-full rounded-[6px] bg-beige text-[15px] font-medium text-bg disabled:opacity-50"
        >
          {saving ? "Toevoegen…" : "Toevoegen aan dagboek"}
        </button>

        <p aria-live="polite" className="min-h-5 text-center text-[11px] text-muted">
          {saved}
        </p>
      </form>
    </section>
  );
}
