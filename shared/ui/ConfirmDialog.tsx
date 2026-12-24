"use client";

import { createPortal } from "react-dom";

/**
 * Rendered into <body> through a portal: when opened from inside a sheet,
 * the sheet's slide-in transform would otherwise trap this "fixed" overlay
 * inside the sheet's scroll area, where it can end up out of view (that's
 * what made "delete" look like it did nothing).
 */
export function ConfirmDialog({
  open,
  message,
  danger,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  message: string;
  danger?: boolean;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  // Only ever open after a tap, so `document` exists by then.
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-200 flex items-center justify-center bg-black/62 p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-85 rounded-[6px] bg-dialog p-5.5 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
        <p className="mb-5 text-[15px] leading-snug text-ink">{message}</p>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-[6px] bg-dialog-2 px-4.5 py-2.75 text-sm font-semibold text-ink"
          >
            Annuleren
          </button>
          <button
            type="button"
            onClick={onConfirm}
            // Champagne for deleting too, like every other button (Martina
            // chose this over the pink; the word already says what happens).
            className="cursor-pointer rounded-[6px] bg-beige px-4.5 py-2.75 text-sm font-semibold text-bg"
          >
            {confirmLabel ?? (danger ? "Verwijderen" : "OK")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
