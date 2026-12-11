"use client";

import type { ReactNode } from "react";
import { SheetHeader } from "@/shared/ui/SheetHeader";

export function SimpleSummaryScreen({
  title,
  stats,
  muscleSection,
  notes,
  onNotesChange,
  onNotesBlur,
  onDone,
}: {
  title: string;
  stats: { label: string; value: string; accent?: boolean }[];
  muscleSection?: ReactNode;
  notes: string;
  onNotesChange: (v: string) => void;
  onNotesBlur: () => void;
  onDone: () => void;
}) {
  return (
    <div className="p-4">
      <SheetHeader title="Training opgeslagen" onClose={onDone} />
      <h2 className="mt-1 mb-3.5 px-0.5 text-[26px] leading-tight font-medium tracking-[-0.03em]">
        {title}
      </h2>

      <div className="mb-4.5 flex gap-2.5 border-b border-line pb-4.5">
        {stats.map((s) => (
          <div key={s.label} className="flex-1">
            <div className="text-[13px] font-medium text-muted">
              {s.label}
            </div>
            <div
              className={`mt-1 text-2xl font-semibold tracking-tight ${
                s.accent ? "text-blue" : ""
              }`}
            >
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {muscleSection && (
        <>
          <div className="mb-4 text-[19px] font-medium tracking-tight text-ink">
            Getrainde spieren
          </div>
          {muscleSection}
        </>
      )}

      <div className="mt-4.5 mb-4.5">
        <label className="mb-1.5 block text-[12.5px] font-medium text-muted">
          Notitie (optioneel)
        </label>
        <textarea
          placeholder="Hoe ging het? Schrijf een notitie…"
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          onBlur={onNotesBlur}
          className="min-h-18.5 w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
        />
      </div>

      <button
        type="button"
        onClick={onDone}
        className="w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg"
      >
        Klaar
      </button>
    </div>
  );
}
