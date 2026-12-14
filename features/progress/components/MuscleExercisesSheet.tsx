"use client";

import { useQuery } from "convex/react";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { ExerciseDemo } from "@/features/exercises/components/ExerciseDemo";
import { ExerciseThumb } from "@/features/exercises/components/ExerciseThumb";
import { animFile, animationFor } from "@/features/exercises/library/animations";
import { NEW_EXERCISES } from "@/features/exercises/library/catalog";
import { EQUIP_GROUPS, equipGroup } from "@/features/exercises/library/equipGroup";
import { EXDATA } from "@/features/exercises/library/exData";
import { muscleLabel } from "@/features/exercises/library/library";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";

type Row = { name: string; others: string[]; builtin: boolean };

/** Longer lists than this are split into dropdowns per equipment. */
const FLAT = 8;

/** Rows per equipment category, in a fixed order, empty ones left out. */
function byEquipment(rows: Row[]): { id: string; label: string; rows: Row[] }[] {
  return EQUIP_GROUPS.map((g) => ({ ...g, rows: rows.filter((r) => equipGroup(r.name) === g.id) })).filter(
    (g) => g.rows.length > 0,
  );
}

/** Exercises from the library (built-in and the extended catalog) that
 * train these muscles: first the ones where one of them does most of the
 * work, then the ones where it helps. Specialist (rehab) exercises are left
 * out here. */
function exercisesFor(ids: string[]): { main: Row[]; helps: Row[] } {
  const main: Row[] = [];
  const helps: Row[] = [];
  const add = (name: string, prim: string[], sec: string[], builtin: boolean) => {
    const others = [...new Set([...prim, ...sec])].filter((m) => !ids.includes(m)).map(muscleLabel);
    if (prim.some((m) => ids.includes(m))) main.push({ name, others, builtin });
    else if (sec.some((m) => ids.includes(m))) helps.push({ name, others, builtin });
  };
  for (const [name, [p, s]] of Object.entries(EXDATA)) {
    add(name, p ? p.split(",") : [], s ? s.split(",") : [], true);
  }
  for (const x of NEW_EXERCISES) {
    if (!x.sp && x.p) add(x.n, x.p, x.s ?? [], false);
  }
  // The app's own exercises first, then the ones with a moving
  // demonstration, so the list starts with the ones you can watch.
  const order = (a: Row, b: Row) =>
    Number(b.builtin) - Number(a.builtin) ||
    Number(!animationFor(a.name)) - Number(!animationFor(b.name)) ||
    a.name.localeCompare(b.name);
  return { main: main.sort(order), helps: helps.sort(order) };
}

/**
 * Opened by tapping a muscle on the muscle map: which exercises train it.
 * Tap an exercise to watch how it is done right here; from there you can open
 * the exercise itself.
 */
export function MuscleExercisesSheet({
  label,
  ids,
  share,
}: {
  label: string;
  ids: string[];
  /** e.g. "18% van je sets deze week", or null when it wasn't trained. */
  share: string | null;
}) {
  const { pop } = useSheet();
  const router = useRouter();
  const custom = useQuery(api.exercises.listCustomExercises);
  const { main, helps } = useMemo(() => exercisesFor(ids), [ids]);
  const own = (custom ?? [])
    .filter((c) => ids.includes(c.primaryMuscle))
    .map((c) => ({ name: c.name, others: [], builtin: false }));
  const [open, setOpen] = useState<string | null>(null);
  const [cats, setCats] = useState<Record<string, boolean>>({});

  // Close the sheet first, then go to the exercise once the browser has
  // stepped back past the sheet's history entry.
  const openExercise = (name: string) => {
    const url = `/exercises/${encodeURIComponent(name)}`;
    window.addEventListener("popstate", () => router.push(url), { once: true });
    pop();
  };

  const rowList = (rows: Row[]) => (
    <ul className="flex flex-col gap-2">
          {rows.map((r) => {
            const anim = animationFor(r.name);
            const expanded = open === r.name;
            return (
              <li key={r.name} className="overflow-hidden rounded-card bg-surface">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : r.name)}
                  className="flex w-full items-center gap-3.5 p-2.5 pr-4 text-left"
                >
                  {anim ? (
                    // eslint-disable-next-line @next/next/no-img-element -- small poster frame
                    <img
                      src={animFile(anim, "jpg")}
                      alt=""
                      width={52}
                      height={52}
                      loading="lazy"
                      className="h-13 w-13 shrink-0 rounded-[4px] mix-blend-lighten"
                    />
                  ) : (
                    <span className="flex h-13 w-13 shrink-0 items-center justify-center">
                      <ExerciseThumb name={r.name} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-ink">{r.name}</span>
                    {r.others.length > 0 && (
                      <span className="mt-0.5 block truncate text-[12.5px] text-muted-2">
                        Ook: {r.others.join(", ")}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className={`h-4.5 w-4.5 shrink-0 text-muted transition-transform ${expanded ? "rotate-180" : ""}`}
                    strokeWidth={1.8}
                  />
                </button>
                {expanded && (
                  <div className="px-2.5 pb-3">
                    <ExerciseDemo name={r.name} />
                    <button
                      type="button"
                      onClick={() => openExercise(r.name)}
                      className="w-full rounded-[6px] bg-beige py-3 text-[14px] font-medium text-bg"
                    >
                      Open oefening
                    </button>
                  </div>
                )}
              </li>
            );
          })}
    </ul>
  );

  // Short lists as they are; long ones as a dropdown per equipment, closed
  // until you open one.
  const list = (title: string, rows: Row[]) =>
    rows.length > 0 && (
      <section className="mt-7">
        <h3 className="mb-1 text-[12.5px] font-medium text-muted">
          {title} <span className="ml-1 font-normal text-muted-2 tabular-nums">{rows.length}</span>
        </h3>
        {rows.length <= FLAT ? (
          <div className="mt-1.5">{rowList(rows)}</div>
        ) : (
          byEquipment(rows).map((g) => {
            const key = `${title}:${g.id}`;
            const isOpen = !!cats[key];
            return (
              <div key={g.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setCats((c) => ({ ...c, [key]: !isOpen }))}
                  className="flex w-full items-center justify-between py-3 text-left"
                >
                  <span className="text-[15px] font-medium text-ink">
                    {g.label}{" "}
                    <span className="ml-1 text-[13px] font-normal text-muted-2 tabular-nums">{g.rows.length}</span>
                  </span>
                  <ChevronDown
                    className={`h-4.5 w-4.5 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
                    strokeWidth={1.8}
                  />
                </button>
                {isOpen && <div className="pb-3">{rowList(g.rows)}</div>}
              </div>
            );
          })
        )}
      </section>
    );

  return (
    <div className="px-4 pb-10">
      <SheetHeader title={label} onClose={pop} />
      <p className="-mt-1 text-center text-[13px] text-muted">
        {share ?? "Nog niet getraind in deze periode"}
      </p>
      {list("Jouw eigen oefeningen", own)}
      {list("Deze spier doet het meeste werk", main)}
      {list("Deze spier helpt mee", helps)}
      {own.length + main.length + helps.length === 0 && (
        <p className="mt-10 text-center text-[14px] text-muted">Geen oefeningen gevonden voor deze spier.</p>
      )}
    </div>
  );
}
