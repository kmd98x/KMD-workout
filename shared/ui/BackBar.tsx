"use client";

import { useEffect, useRef, useState } from "react";
import { BackIcon } from "./icons";

/**
 * The back button at the top of a detail page, pinned: it stays at the top
 * while the page scrolls under it (Martina: "terug knop vast, pinned, in
 * plaats van dat hij meescrolt"). It only gets a soft shadow once content
 * is underneath, so at the top of the page it looks as it always did.
 *
 * `inSheet`: the page is shown inside a sheet (darker background, narrower
 * padding) instead of as a page.
 */
export function BackBar({
  onBack,
  label = "Terug",
  inSheet = false,
}: {
  onBack: () => void;
  label?: string;
  inSheet?: boolean;
}) {
  const marker = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = marker.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const bleed = inSheet ? "-mx-4 bg-bg px-4" : "-mx-5 bg-page px-5 md:-mx-8 md:px-8";
  return (
    <>
      <div ref={marker} aria-hidden="true" className="h-px" />
      <div
        className={`sticky top-0 z-30 mb-1 py-1 transition-shadow duration-200 ${bleed} ${
          stuck ? "shadow-[0_10px_14px_-12px_rgba(0,0,0,0.75)]" : ""
        }`}
      >
        <button
          type="button"
          onClick={onBack}
          className="-ml-1.5 flex items-center gap-1 rounded-[6px] px-1.5 py-2 text-[15px] font-medium text-muted"
        >
          <BackIcon />
          {label}
        </button>
      </div>
    </>
  );
}
