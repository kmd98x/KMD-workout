"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { saveOnEnter } from "@/shared/lib/enterSave";

/** For sheets whose content changes height while you type (search lists):
 * keeps the sheet at full height, so the search field stays put instead of
 * dropping down as the results get shorter. */
export const FULL_HEIGHT_SHEET = "min-h-[92dvh] md:min-h-[88dvh]";

/** Search field area that stays at the top while the results scroll. */
export const STICKY_SEARCH = "sticky top-0 z-10 -mx-4 bg-bg px-4 pb-3";

export function Sheet({
  open,
  onClose,
  children,
  zIndex = 40,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Stacking order relative to other fixed overlays (e.g. BottomNav at
   * z-30) — lets a caller render its own Sheet instance below the shared
   * SheetHost one so that gets pushed on top of it. */
  zIndex?: number;
}) {
  // A tap next to the sheet closes it, but only a real, deliberate tap
  // (Martina: the sheet kept vanishing while she was typing a name or
  // changing grams, so she had to start over). On an iPhone the keyboard
  // opening or closing moves everything, and a tap that started on the
  // input could end up "on the backdrop"; and tapping next to the field to
  // put the keyboard away should only do that. So: the touch must start on
  // the backdrop, a tap while typing only closes the keyboard, and taps
  // right after the keyboard moved are ignored.
  const downOnBackdrop = useRef(false);
  // Was a field in the sheet being typed in when that touch started? (By
  // the time the click arrives the browser has already moved the focus.)
  const typingAtDown = useRef(false);
  const lastViewportChange = useRef(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onChange = () => {
      lastViewportChange.current = Date.now();
    };
    vv.addEventListener("resize", onChange);
    return () => vv.removeEventListener("resize", onChange);
  }, []);

  return (
    <div
      aria-hidden={!open}
      style={{ zIndex }}
      className={`fixed inset-0 transition-opacity duration-200 md:bg-black/60 md:backdrop-blur-sm ${
        open ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      onPointerDown={(e) => {
        downOnBackdrop.current = e.target === e.currentTarget;
        const active = document.activeElement;
        typingAtDown.current =
          active instanceof HTMLElement &&
          e.currentTarget.contains(active) &&
          active.matches("input, textarea, select, [contenteditable='true']");
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget || !downOnBackdrop.current) return;
        downOnBackdrop.current = false;
        if (typingAtDown.current) {
          // Only put the keyboard away; the sheet and what was typed stay.
          typingAtDown.current = false;
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          return;
        }
        if (Date.now() - lastViewportChange.current < 600) return;
        onClose();
      }}
    >
      <div
        onKeyDown={saveOnEnter}
        className={`fixed inset-x-0 bottom-0 max-h-[92dvh] overflow-hidden rounded-t-[22px] border-t border-line bg-bg transition-transform duration-300 ease-[cubic-bezier(.32,.72,0,1)] ${
          open ? "translate-y-0" : "translate-y-full"
        } md:static md:mx-auto md:my-[6dvh] md:max-h-[88dvh] md:max-w-140 md:rounded-[22px] md:border`}
      >
        {children}
      </div>
    </div>
  );
}
