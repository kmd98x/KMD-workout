"use client";

import type { ReactNode } from "react";

export function Chip({
  active,
  small,
  onClick,
  children,
}: {
  active?: boolean;
  small?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[6px] border font-medium transition-colors ${
        small ? "px-3 py-1.5 text-[12.5px]" : "px-3.75 py-2.25 text-[13.5px]"
      } ${
        active
          ? "border-transparent bg-beige text-bg"
          : "border-transparent bg-surface text-muted hover:bg-surface-2"
      }`}
    >
      {children}
    </button>
  );
}
