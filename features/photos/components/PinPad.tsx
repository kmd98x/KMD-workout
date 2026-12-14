"use client";

import { Delete, LockKeyhole } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { PIN_LENGTH } from "../lib/photos";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * A lock screen: four dots and a number pad, like a phone's. Works with the
 * keyboard too (digits, backspace). Calls `onComplete` once four digits are
 * in; the pad clears itself when `resetSignal` changes (e.g. a wrong PIN).
 */
export function PinPad({
  title,
  message,
  error,
  busy,
  disabled,
  resetSignal,
  onComplete,
  footer,
}: {
  title: string;
  message?: ReactNode;
  error?: string | null;
  busy?: boolean;
  disabled?: boolean;
  resetSignal?: number;
  onComplete: (pin: string) => void;
  footer?: ReactNode;
}) {
  const [digits, setDigits] = useState("");
  const [shownReset, setShownReset] = useState(resetSignal);

  // A new resetSignal (wrong PIN, next step) empties the dots.
  if (resetSignal !== shownReset) {
    setShownReset(resetSignal);
    setDigits("");
  }

  const locked = !!busy || !!disabled;

  const press = useCallback(
    (d: string) => {
      if (locked || digits.length >= PIN_LENGTH) return;
      const next = digits + d;
      setDigits(next);
      if (next.length === PIN_LENGTH) onComplete(next);
    },
    [locked, digits, onComplete],
  );
  const back = useCallback(() => {
    if (!locked) setDigits((cur) => cur.slice(0, -1));
  }, [locked]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press, back]);

  return (
    <div className="mx-auto flex w-full max-w-80 flex-col items-center pb-6 text-center">
      <div className="mb-4 flex h-13 w-13 items-center justify-center rounded-full bg-champagne-dim text-champagne">
        <LockKeyhole className="h-6 w-6" strokeWidth={1.6} aria-hidden />
      </div>
      <h2 className="text-[21px] font-medium tracking-tight">{title}</h2>
      {message && <div className="mt-2 text-[14px] leading-snug text-muted">{message}</div>}

      <div
        className={`mt-6 flex gap-4 ${error ? "pin-shake animate-[pin-shake_0.4s_ease-in-out]" : ""}`}
        key={error ? `e${resetSignal}` : "dots"}
        role="status"
        aria-label={`${digits.length} van ${PIN_LENGTH} cijfers ingevuld`}
      >
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full transition-colors ${
              i < digits.length ? "bg-champagne" : "bg-surface-2"
            }`}
          />
        ))}
      </div>
      <p aria-live="polite" className="mt-3.5 min-h-10 text-[13.5px] leading-snug text-orange">
        {error ?? ""}
      </p>

      <div className="mt-1 grid w-full grid-cols-3 gap-x-5 gap-y-3">
        {KEYS.map((k) => (
          <PadKey key={k} onClick={() => press(k)} disabled={locked}>
            {k}
          </PadKey>
        ))}
        <span />
        <PadKey onClick={() => press("0")} disabled={locked}>
          0
        </PadKey>
        <button
          type="button"
          onClick={back}
          disabled={locked || digits.length === 0}
          aria-label="Wis laatste cijfer"
          className="flex h-17 items-center justify-center text-muted hover:text-ink disabled:opacity-30"
        >
          <Delete className="h-6 w-6" strokeWidth={1.5} />
        </button>
      </div>

      {footer && <div className="mt-5 text-[14px]">{footer}</div>}
    </div>
  );
}

function PadKey({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mx-auto flex h-17 w-17 items-center justify-center rounded-full bg-surface text-[26px] font-light tabular-nums text-ink transition-colors hover:bg-surface-2 active:bg-surface-2 disabled:opacity-40"
    >
      {children}
    </button>
  );
}
