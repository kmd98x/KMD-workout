"use client";

import { useAction } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";

/** PIN forgotten: the account password removes it; the photos stay and a
 * new PIN can be chosen right after. */
export function ResetPinSheet() {
  const { pop } = useSheet();
  const resetPin = useAction(api.photos.resetPin);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!password) return;
    setBusy(true);
    setError(null);
    try {
      if (await resetPin({ password })) {
        setPassword("");
        pop();
      } else {
        setError("Dat wachtwoord klopt niet.");
      }
    } catch {
      setError("Dat lukte niet. Controleer je verbinding en probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4">
      <SheetHeader title="Pincode vergeten" onClose={pop} />
      <form
        className="space-y-4 pb-6"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p className="text-[14.5px] leading-snug text-muted">
          Vul het wachtwoord in waarmee je inlogt. Dan wordt je pincode verwijderd en kies je een nieuwe. Je
          foto&apos;s blijven bewaard.
        </p>
        <div>
          <label htmlFor="photo-reset-password" className="mb-1.5 block text-[12.5px] text-muted">
            Wachtwoord
          </label>
          <input
            id="photo-reset-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 w-full rounded-[6px] border border-transparent bg-surface-2 px-3.5 text-[15.5px] text-ink outline-none focus:border-beige/60"
          />
        </div>
        {error && <p className="text-[13.5px] text-danger">{error}</p>}
        <button
          type="submit"
          disabled={busy || !password}
          className="h-12 w-full rounded-[6px] bg-beige text-[15px] font-medium text-bg disabled:opacity-50"
        >
          {busy ? "Even geduld…" : "Pincode verwijderen"}
        </button>
      </form>
    </div>
  );
}
