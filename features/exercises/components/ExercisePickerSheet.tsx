"use client";

/**
 * Lives in features/exercises (not shared/ui) even though both the routine
 * editor and live logging use it, because it inherently owns exercise
 * search/library/custom-exercise-creation — features/exercises is treated
 * as the canonical owner of "what is an exercise," the one deliberate
 * exception to "no cross-feature imports" between sibling features.
 */

import { useMutation, useQuery } from "convex/react";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { FULL_HEIGHT_SHEET, STICKY_SEARCH } from "@/shared/ui/Sheet";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  GROUP_ORDER,
  LIB_ITEMS,
  NO_FILTERS,
  activeFilterCount,
  passes,
  search,
  type Filters,
  type LibItem,
} from "../library/browse";
import { groupNl } from "../library/catalog";
import { equipNl } from "../library/labels";
import { CARDIO, MUSCLE_GROUPS } from "../library/library";
import { ExerciseThumb } from "./ExerciseThumb";
import { FilterPanel, filterChipLabels } from "./ExerciseFilterPanel";

/** Results shown at once; more on request. */
const PAGE = 120;

export function ExercisePickerSheet({
  onPick,
}: {
  onPick: (exercise: { name: string; cardio: boolean }) => void;
}) {
  const { pop } = useSheet();
  const customExercises = useQuery(api.exercises.listCustomExercises);
  const createCustomExercise = useMutation(api.exercises.createCustomExercise);

  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [open, setOpen] = useState<Set<string>>(() => new Set(["own"]));
  const [limit, setLimit] = useState(PAGE);
  const [pendingName, setPendingName] = useState<string | null>(null);

  const customNames = useMemo(() => (customExercises ?? []).map((c) => c.name), [customExercises]);
  const customItems = useMemo<LibItem[]>(
    () =>
      customNames.map((name) => ({
        name,
        builtin: false,
        group: "own",
        cat: null,
        specialist: false,
        haystack: name.toLowerCase(),
      })),
    [customNames],
  );

  function pick(name: string) {
    onPick({ name, cardio: CARDIO.includes(name) });
    pop();
  }

  const nFilters = activeFilterCount(filters);
  const q = query.trim();
  const listing = q !== "" || nFilters > 0;

  const results = useMemo(() => {
    if (!listing) return [];
    // Own exercises have no data to filter on: only searched by name.
    const pool = nFilters > 0 ? LIB_ITEMS : [...customItems, ...LIB_ITEMS];
    const filtered = pool.filter((it) => (it.group === "own" ? true : passes(it, { ...filters, specialist: filters.specialist || q !== "" })));
    return search(filtered, q);
  }, [listing, nFilters, customItems, filters, q]);

  if (pendingName !== null) {
    return (
      <div className="p-4">
        <SheetHeader title="Spiergroep" onClose={() => setPendingName(null)} closeIcon="back" />
        <p className="mb-4 px-0.5 text-sm leading-snug text-muted">
          Welke spiergroep train je vooral met &ldquo;{pendingName}&rdquo;? Dan telt hij later mee voor die spier in je
          statistieken.
        </p>
        <div className="mb-4">
          {MUSCLE_GROUPS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={async () => {
                await createCustomExercise({ name: pendingName, primaryMuscle: m.id });
                pick(pendingName);
              }}
              className="mb-2 w-full rounded-[6px] border border-transparent bg-surface px-3.25 py-2.5 text-left text-[15px] font-medium text-ink"
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (showFilters) {
    return (
      <FilterPanel
        value={filters}
        resultCount={LIB_ITEMS.filter((it) => passes(it, filters)).length}
        onChange={(f) => {
          setFilters(f);
          setLimit(PAGE);
        }}
        onDone={() => setShowFilters(false)}
      />
    );
  }

  const exactMatch = q ? [...customNames, ...LIB_ITEMS.map((i) => i.name)].some((n) => n.toLowerCase() === q.toLowerCase()) : true;
  const chips = filterChipLabels(filters);

  const toggle = (key: string) =>
    setOpen((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className={`px-4 pb-4 ${FULL_HEIGHT_SHEET}`}>
      <div className={STICKY_SEARCH}>
        <SheetHeader title="Oefening toevoegen" onClose={pop} />
        <div className="flex gap-2">
          <input
            autoFocus
            type="search"
            enterKeyHint="search"
            placeholder="Zoek op naam, spier of materiaal…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            className="min-w-0 flex-1 rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
          />
          <button
            type="button"
            onClick={() => setShowFilters(true)}
            aria-label={nFilters ? `Filters (${nFilters} actief)` : "Filters"}
            className={`relative flex w-12 shrink-0 items-center justify-center rounded-[6px] ${
              nFilters ? "bg-beige text-bg" : "bg-surface text-muted"
            }`}
          >
            <SlidersHorizontal className="h-5 w-5" strokeWidth={1.7} />
            {nFilters > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] font-semibold text-bg">
                {nFilters}
              </span>
            )}
          </button>
        </div>
        {chips.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFilters(c.remove(filters))}
                className="flex items-center gap-1 rounded-[6px] bg-surface-2 px-2.5 py-1.5 text-[12.5px] text-ink"
              >
                {c.label}
                <X className="h-3.5 w-3.5 text-muted" strokeWidth={2} aria-label="weghalen" />
              </button>
            ))}
            <button type="button" onClick={() => setFilters(NO_FILTERS)} className="px-1.5 py-1.5 text-[12.5px] text-muted">
              Wis alles
            </button>
          </div>
        )}
      </div>

      {!listing ? (
        <div>
          {customItems.length > 0 && (
            <PickerGroup
              label="Eigen oefeningen"
              items={customItems}
              open={open.has("own")}
              onToggle={() => toggle("own")}
              custom
              onPick={pick}
            />
          )}
          {GROUP_ORDER.map((g) => {
            const items = LIB_ITEMS.filter((it) => it.group === g.key && !it.specialist);
            if (items.length === 0) return null;
            return (
              <PickerGroup
                key={g.key}
                label={g.label}
                items={items}
                open={open.has(g.key)}
                onToggle={() => toggle(g.key)}
                onPick={pick}
              />
            );
          })}
          <p className="mt-6 mb-2 px-1 text-[12.5px] leading-snug text-muted-2">
            Oefeningen voor revalidatie, handen, nek, ademhaling en bekkenbodem staan onder Filters → Specialistisch.
          </p>
        </div>
      ) : (
        <div>
          <div className="mb-2.5 px-0.5 text-[12.5px] text-muted">
            {results.length === 1 ? "1 oefening" : `${results.length} oefeningen`}
          </div>
          {results.slice(0, limit).map((it) => (
            <PickerItem key={`${it.group}:${it.name}`} item={it} onClick={() => pick(it.name)} />
          ))}
          {results.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((l) => l + PAGE)}
              className="mb-2 w-full rounded-[6px] bg-surface py-3 text-[14px] text-muted"
            >
              Toon meer ({results.length - limit})
            </button>
          )}
          {q !== "" && !exactMatch && (
            <button
              type="button"
              onClick={() => setPendingName(q)}
              className="mb-2 w-full rounded-[6px] border border-transparent bg-surface px-3.25 py-2.5 text-left"
            >
              <span className="text-[13.5px] font-semibold text-blue">+ &ldquo;{q}&rdquo; toevoegen als eigen oefening</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function PickerGroup({
  label,
  items,
  open,
  onToggle,
  custom,
  onPick,
}: {
  label: string;
  items: LibItem[];
  open: boolean;
  onToggle: () => void;
  custom?: boolean;
  onPick: (n: string) => void;
}) {
  return (
    <div className="mb-1">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-3 text-left"
      >
        <span className="text-[15px] font-medium text-ink">
          {label} <span className="ml-1 text-[13px] font-normal text-muted-2 tabular-nums">{items.length}</span>
        </span>
        <ChevronDown className={`h-4.5 w-4.5 text-muted transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={1.8} />
      </button>
      {open && (
        <div className="pb-2">
          {items.map((it) => (
            <PickerItem key={it.name} item={it} custom={custom} onClick={() => onPick(it.name)} />
          ))}
        </div>
      )}
    </div>
  );
}

function PickerItem({ item, custom, onClick }: { item: LibItem; custom?: boolean; onClick: () => void }) {
  const c = item.cat;
  const meta = c && !item.builtin ? [c.e.slice(0, 2).map(equipNl).join(", "), groupNl(c.g)].filter(Boolean).join(" · ") : null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-2 flex w-full items-center gap-3 rounded-[6px] border border-transparent bg-surface px-3.25 py-2.5 text-left hover:bg-surface-2"
    >
      <ExerciseThumb name={item.name} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-ink">{item.name}</span>
        {meta && <span className="block truncate text-[12px] text-muted">{meta}</span>}
      </span>
      {(custom || item.group === "own") && (
        <span className="rounded-md bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-muted">Eigen</span>
      )}
      {item.specialist && (
        <span className="rounded-md bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-muted">Specialist</span>
      )}
    </button>
  );
}

