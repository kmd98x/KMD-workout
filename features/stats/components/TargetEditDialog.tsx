"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { nl } from "@/features/exercises/library/library";
import { saveOnEnter } from "@/shared/lib/enterSave";

export function TargetEditDialog({
  group,
  initialMin,
  initialMax,
  onClose,
}: {
  group: string;
  initialMin: number;
  initialMax: number;
  onClose: () => void;
}) {
  const setTarget = useMutation(api.stats.setTarget);
  const [min, setMin] = useState(String(initialMin));
  const [max, setMax] = useState(String(initialMax));

  const save = async () => {
    const mn = Math.max(0, Number(min) || 0);
    const mx = Math.max(mn, Number(max) || mn);
    await setTarget({ group, min: mn, max: mx });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/62 p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div onKeyDown={saveOnEnter} className="w-full max-w-85 rounded-[6px] border border-transparent bg-surface p-5.5">
        <p className="mb-4 text-base font-semibold text-ink">
          Sets per week &mdash; {nl(group)}
        </p>
        <div className="mb-5 flex gap-2.5">
          <label className="flex-1">
            <div className="mb-1.5 text-[12.5px] font-medium text-muted">
              Min
            </div>
            <input
              type="number"
              min={0}
              value={min}
              onChange={(e) => setMin(e.target.value)}
              className="w-full rounded-[6px] border border-transparent bg-surface-2 px-3 py-2.5 text-base text-ink outline-none focus:border-blue"
            />
          </label>
          <label className="flex-1">
            <div className="mb-1.5 text-[12.5px] font-medium text-muted">
              Max
            </div>
            <input
              type="number"
              min={0}
              value={max}
              onChange={(e) => setMax(e.target.value)}
              className="w-full rounded-[6px] border border-transparent bg-surface-2 px-3 py-2.5 text-base text-ink outline-none focus:border-blue"
            />
          </label>
        </div>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] bg-surface-2 px-4.5 py-2.75 text-sm font-semibold text-ink"
          >
            Annuleren
          </button>
          <button
            type="button"
            onClick={save}
            data-enter-save
            className="rounded-[6px] bg-beige px-4.5 py-2.75 text-sm font-medium text-bg"
          >
            Opslaan
          </button>
        </div>
      </div>
    </div>
  );
}
