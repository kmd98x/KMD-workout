"use client";

import Link from "next/link";
import type { Doc } from "@/convex/_generated/dataModel";
import { useDragMove } from "./DragMove";

export function RoutineCard({ routine }: { routine: Doc<"routines"> }) {
  const names = routine.exercises.map((e) => e.name);
  const summary = names.slice(0, 4).join(", ") + (names.length > 4 ? "…" : "");
  const { dragging, handle } = useDragMove();
  const lifted = dragging?.kind === "routine" && dragging.routine._id === routine._id;

  return (
    <Link
      href={`/routines/${routine._id}`}
      draggable={false}
      {...handle({ kind: "routine", routine })}
      className={`mb-3 block rounded-card bg-surface px-5 py-4.5 transition-colors select-none [-webkit-touch-callout:none] hover:bg-surface-2 ${
        lifted ? "opacity-40" : ""
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <div className="text-[16.5px] font-semibold tracking-tight">{routine.name}</div>
          <div className="mt-1.5 text-[12.5px] leading-snug text-muted">
            {summary || "Geen oefeningen"}
          </div>
        </div>
        <div className="pl-2 text-xl leading-none text-muted-2">›</div>
      </div>
    </Link>
  );
}
