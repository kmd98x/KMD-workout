"use client";

import { StrengthIcon } from "@/shared/ui/icons";

export function QuickStartButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-center gap-3 rounded-full bg-ink px-4 py-4 text-bg"
    >
      <StrengthIcon />
      <span className="text-[15.5px] font-medium">Snel starten</span>
    </button>
  );
}
