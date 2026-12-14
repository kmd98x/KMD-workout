"use client";

import { useAction } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { PinPad } from "./PinPad";

/**
 * Choosing a PIN: type it, then type it again. Without `currentKey` it's the
 * first PIN; with it, the photos are open and the PIN is being changed.
 */
export function PinSetup({
  currentKey,
  onDone,
  onCancel,
}: {
  currentKey?: string;
  onDone: (key: string) => void;
  onCancel?: () => void;
}) {
  const setPin = useAction(api.photos.setPin);
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);

  const complete = async (pin: string) => {
    if (first === null) {
      setFirst(pin);
      setError(null);
      setStep((s) => s + 1);
      return;
    }
    if (pin !== first) {
      setFirst(null);
      setError("De pincodes zijn niet hetzelfde. Begin opnieuw.");
      setStep((s) => s + 1);
      return;
    }
    setBusy(true);
    try {
      onDone(await setPin({ pin, key: currentKey }));
    } catch {
      setFirst(null);
      setError("Opslaan lukte niet. Controleer je verbinding en probeer het opnieuw.");
      setStep((s) => s + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PinPad
      title={
        first === null ? (currentKey ? "Kies een nieuwe pincode" : "Kies een pincode") : "Herhaal je pincode"
      }
      message={
        first === null && !currentKey
          ? "Je voortgangsfoto's zijn alleen te zien met deze code, ook als iemand anders je telefoon heeft."
          : first === null
            ? "Vier cijfers."
            : "Typ dezelfde vier cijfers nog een keer."
      }
      error={error}
      busy={busy}
      resetSignal={step}
      onComplete={(pin) => void complete(pin)}
      footer={
        onCancel && (
          <button type="button" onClick={onCancel} className="py-1 text-muted hover:text-ink">
            Annuleren
          </button>
        )
      }
    />
  );
}
