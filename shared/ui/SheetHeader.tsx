"use client";

import type { ReactNode } from "react";
import { BackIcon, CloseIcon } from "./icons";

export function SheetHeader({
  title,
  onClose,
  closeIcon = "x",
  right,
}: {
  title: string;
  onClose: () => void;
  closeIcon?: "x" | "back";
  right?: ReactNode;
}) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between gap-2.5 bg-bg py-5">
      <div className="flex min-w-11 items-center justify-start gap-1">{right}</div>
      <h2 className="flex-1 truncate text-center text-[17px] font-medium tracking-tight">{title}</h2>
      <button
        type="button"
        onClick={onClose}
        className="flex items-center justify-center p-1.5 text-ink"
        aria-label={closeIcon === "back" ? "Terug" : "Sluiten"}
      >
        {closeIcon === "back" ? <BackIcon /> : <CloseIcon />}
      </button>
    </div>
  );
}
