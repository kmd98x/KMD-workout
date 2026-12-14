/**
 * One list of every exercise to pick from: the built-in library (unchanged,
 * in its own order), cardio and the new exercises from the catalog, grouped
 * by muscle group, plus the search and filter logic for the picker.
 */
import { CATALOG_GROUPS, NEW_EXERCISES, catalogEntry, groupNl, type CatalogExercise } from "./catalog";
import { GOALS, fitsGoal, type GoalId } from "./goals";
import { REGION_NL, equipNl, moveNl, muscleNl, typeNl } from "./labels";
import { CARDIO, LIBRARY, MUSCLE_LABEL } from "./library";

export type LibItem = {
  name: string;
  builtin: boolean;
  /** Muscle-group key (catalog groups; "Cardio" for cardio). */
  group: string;
  cat: CatalogExercise | null;
  specialist: boolean;
  /** Lower-case text the search looks through. */
  haystack: string;
};

/** Gym shorthand → the words the names use. */
const SHORTHAND: [RegExp, string][] = [
  [/\brdl\b/g, "romanian deadlift"],
  [/\bsldl\b/g, "stiff leg deadlift"],
  [/\bohp\b/g, "overhead press"],
  [/\bdb\b/g, "dumbbell"],
  [/\bbb\b/g, "barbell"],
  [/\bkb\b/g, "kettlebell"],
  [/\bhipthrusts?\b/g, "hip thrust"],
  [/\bhalters?\b/g, "dumbbell"],
];

/** Lower case, without hyphens, so "push-up", "push up" and "pushup" meet. */
const fold = (s: string) => s.toLowerCase().replace(/[-‐]/g, " ");
const squash = (s: string) => s.replace(/[^a-z0-9]/g, "");

/** Built-in library sections → catalog muscle groups. */
const SECTION_GROUP: Record<string, string> = {
  Chest: "Chest",
  Shoulders: "Shoulders",
  Biceps: "Biceps",
  Triceps: "Triceps",
  Lats: "Back",
  "Upper Back": "Back",
  "Lower Back": "Lower back and core",
  Glutes: "Glutes",
  Quadriceps: "Quads",
  Hamstrings: "Hamstrings",
  Calves: "Calves",
  Core: "Abs",
  Forearms: "Forearms",
  Traps: "Traps",
  Neck: "Neck",
  Olympic: "Full body",
};

function haystack(name: string, cat: CatalogExercise | null, group: string): string {
  const parts = [name, groupNl(group)];
  if (cat) {
    parts.push(
      ...cat.a,
      ...cat.pm,
      ...cat.sm,
      ...cat.pm.map(muscleNl),
      ...cat.sm.map(muscleNl),
      ...cat.e.map(equipNl),
      moveNl(cat.m),
      typeNl(cat.t),
      ...(cat.p ?? []).map((id) => MUSCLE_LABEL[id] ?? ""),
    );
  }
  const text = fold(parts.join(" | "));
  return `${text} || ${squash(text)}`;
}

function buildItems(): LibItem[] {
  const items: LibItem[] = [];
  const seen = new Set<string>();
  for (const [section, names] of Object.entries(LIBRARY)) {
    for (const name of names) {
      if (seen.has(name)) continue;
      seen.add(name);
      const cat = catalogEntry(name);
      const group = SECTION_GROUP[section] ?? cat?.g ?? section;
      items.push({ name, builtin: true, group, cat, specialist: false, haystack: haystack(name, cat, group) });
    }
  }
  for (const name of CARDIO) {
    seen.add(name);
    items.push({ name, builtin: true, group: "Cardio", cat: null, specialist: false, haystack: haystack(name, null, "Cardio") });
  }
  const fresh = NEW_EXERCISES.filter((x) => !seen.has(x.n)).sort((a, b) => a.n.localeCompare(b.n));
  for (const x of fresh) {
    items.push({ name: x.n, builtin: false, group: x.g, cat: x, specialist: !!x.sp, haystack: haystack(x.n, x, x.g) });
  }
  return items;
}

export const LIB_ITEMS: LibItem[] = buildItems();

/** Group order for the picker: the dataset's groups, then cardio. */
export const GROUP_ORDER: { key: string; label: string }[] = [
  ...CATALOG_GROUPS.map((g) => ({ key: g.en, label: g.nl })),
  { key: "Cardio", label: "Cardio" },
];

// ------------------------------------------------------------------ filters

export type Filters = {
  region: string[];
  group: string[];
  muscle: string[];
  primaryOnly: boolean;
  equipment: string[];
  type: string[];
  movement: string[];
  goal: GoalId[];
  side: ("u" | "b")[];
  specialist: boolean;
};

export const NO_FILTERS: Filters = {
  region: [],
  group: [],
  muscle: [],
  primaryOnly: false,
  equipment: [],
  type: [],
  movement: [],
  goal: [],
  side: [],
  specialist: false,
};

export const activeFilterCount = (f: Filters) =>
  f.region.length + f.group.length + f.muscle.length + f.equipment.length + f.type.length + f.movement.length + f.goal.length + f.side.length + (f.specialist ? 1 : 0);

/** Does an item pass the filters? Within one kind of filter any choice
 * counts (or); different kinds must all match (and). Items without data
 * for a chosen filter don't match it. */
export function passes(item: LibItem, f: Filters): boolean {
  if (item.specialist && !f.specialist) return false;
  const c = item.cat;
  const need = (list: unknown[]) => list.length > 0;
  if (need(f.group) && !f.group.includes(item.group)) return false;
  if (need(f.region) && !(c && f.region.includes(c.r))) return false;
  if (need(f.equipment) && !(c && c.e.some((q) => f.equipment.includes(q)))) return false;
  if (need(f.type) && !(c && f.type.includes(c.t))) return false;
  if (need(f.movement) && !(c && f.movement.includes(c.m))) return false;
  if (need(f.side) && !(c && c.u && f.side.includes(c.u))) return false;
  if (need(f.muscle)) {
    if (!c) return false;
    const muscles = f.primaryOnly ? c.pm : [...c.pm, ...c.sm];
    if (!muscles.some((m) => f.muscle.includes(m))) return false;
  }
  if (need(f.goal) && !f.goal.every((g) => fitsGoal(item.name, g))) return false;
  return true;
}

/** Search: every word must appear in the name, a different name, a muscle,
 * the equipment or the movement. Name hits come first. */
export function search(items: LibItem[], query: string): LibItem[] {
  let q = fold(query);
  for (const [re, to] of SHORTHAND) q = q.replace(re, to);
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  const hits = items.filter((it) => words.every((w) => it.haystack.includes(w) || it.haystack.includes(squash(w))));
  const score = (it: LibItem) => {
    const n = fold(it.name);
    if (n === q) return 0;
    if (words.every((w) => n.includes(w))) return 1 + n.indexOf(words[0]) / 100;
    return 3;
  };
  return hits.sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
}

// --------------------------------------------------------- filter choices

const count = <T extends string>(values: T[]) => {
  const m = new Map<T, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};

const withCat = LIB_ITEMS.filter((i) => i.cat && !i.specialist);

export const FILTER_CHOICES = {
  region: Object.entries(REGION_NL).map(([key, label]) => ({ key, label })),
  group: GROUP_ORDER.filter((g) => LIB_ITEMS.some((i) => i.group === g.key && !i.specialist)).map((g) => ({
    key: g.key,
    label: g.label,
  })),
  equipment: count(withCat.flatMap((i) => i.cat!.e))
    .filter(([, n]) => n >= 2)
    .map(([key]) => ({ key, label: equipNl(key) })),
  type: count(withCat.map((i) => i.cat!.t)).map(([key]) => ({ key, label: typeNl(key) })),
  movement: count(withCat.map((i) => i.cat!.m))
    .slice(0, 28)
    .map(([key]) => ({ key, label: moveNl(key) })),
  muscle: count(withCat.flatMap((i) => [...i.cat!.pm, ...i.cat!.sm])).map(([key]) => ({ key, label: muscleNl(key) })),
  goal: GOALS.map((g) => ({ key: g.id, label: g.label })),
  side: [
    { key: "u" as const, label: "Eén kant tegelijk" },
    { key: "b" as const, label: "Beide kanten tegelijk" },
  ],
};
