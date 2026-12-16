"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useAction, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { Copyright } from "@/shared/ui/Copyright";

const field =
  "h-12 w-full rounded-[6px] border border-transparent bg-surface-2 px-3.5 text-[15.5px] text-ink outline-none focus:border-beige/60";

/** Account: who you're logged in as, a new password, and log out. */
export function AccountSheet() {
  const { pop } = useSheet();
  const { signOut } = useAuthActions();
  const email = useQuery(api.account.myEmail);
  const changePassword = useAction(api.account.changePassword);
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async () => {
    setError(null);
    if (pw.length < 8) return setError("Kies een wachtwoord van minstens 8 tekens.");
    if (pw !== again) return setError("De twee wachtwoorden zijn niet hetzelfde.");
    setBusy(true);
    try {
      await changePassword({ newPassword: pw });
      setPw("");
      setAgain("");
      setDone(true);
    } catch {
      setError("Dat lukte niet. Controleer je verbinding en probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4">
      <SheetHeader title="Account" onClose={pop} />
      {email && (
        <p className="mb-8 text-[14.5px] text-muted">
          Ingelogd als <span className="text-ink">{email}</span>
        </p>
      )}

      <h2 className="mb-1.5 text-[16px] font-medium tracking-tight">Wachtwoord wijzigen</h2>
      {done ? (
        <p className="mb-8 text-[14.5px] leading-snug text-muted">
          Je nieuwe wachtwoord is opgeslagen. Gebruik het de volgende keer dat je inlogt.
        </p>
      ) : (
        <form
          className="mb-10 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <p className="text-[14px] leading-snug text-muted-2">
            Het oude wachtwoord is niet nodig. Laat je iPhone het nieuwe bewaren, dan hoef je het niet te onthouden.
          </p>
          {/* So a password manager saves the new password under this e-mail. */}
          <input type="email" autoComplete="username" value={email ?? ""} readOnly hidden />
          <div>
            <label htmlFor="new-password" className="mb-1.5 block text-[12.5px] text-muted">
              Nieuw wachtwoord
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className={field}
            />
          </div>
          <div>
            <label htmlFor="new-password-again" className="mb-1.5 block text-[12.5px] text-muted">
              Nog een keer
            </label>
            <input
              id="new-password-again"
              type="password"
              autoComplete="new-password"
              value={again}
              onChange={(e) => setAgain(e.target.value)}
              className={field}
            />
          </div>
          {error && <p className="text-[13.5px] text-danger">{error}</p>}
          <button
            type="submit"
            disabled={busy || !pw || !again}
            className="h-12 w-full rounded-[6px] bg-beige text-[15px] font-medium text-bg disabled:opacity-50"
          >
            {busy ? "Even geduld…" : "Nieuw wachtwoord opslaan"}
          </button>
        </form>
      )}

      <button
        type="button"
        onClick={() => {
          pop();
          void signOut();
        }}
        className="mb-6 h-12 w-full rounded-[6px] bg-surface text-[15px] text-muted hover:text-ink"
      >
        Uitloggen
      </button>
      <Copyright className="mb-6" />
    </div>
  );
}
