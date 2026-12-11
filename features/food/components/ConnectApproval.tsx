"use client";

import { useAction, useConvexAuth, useQuery } from "convex/react";
import { Check, Sparkles } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { LoginForm } from "@/features/auth/components/LoginForm";

const CAN = [
  "Je voedingsdagboek bekijken",
  "Zoeken in je producten",
  "Eten toevoegen, aanpassen en verwijderen",
];

/** Where Claude's "Connect" lands: log in (if needed) and allow or refuse
 * Claude access to the food diary. */
export function ConnectApproval() {
  const requestId = useSearchParams().get("req") ?? "";
  const { isAuthenticated, isLoading } = useConvexAuth();
  const request = useQuery(api.oauth.getRequest, requestId ? { requestId } : "skip");
  const approve = useAction(api.oauth.approve);
  const deny = useAction(api.oauth.deny);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Time the page was opened; approve() checks the real expiry on the server.
  const [openedAt] = useState(() => Date.now());

  const expired = request === null || (request && request.expiresAt < openedAt);

  async function go(kind: "approve" | "deny") {
    setBusy(true);
    setError(null);
    try {
      const next = kind === "approve" ? await approve({ requestId }) : await deny({ requestId });
      if (next) window.location.href = next;
      else setError("Deze aanvraag is verlopen. Klik in Claude opnieuw op Connect.");
    } catch {
      setError("Er ging iets mis. Controleer je verbinding en probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[80vh] flex-col justify-center py-10">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-dim text-blue">
          <Sparkles className="h-6 w-6" strokeWidth={2} />
        </div>
        <div className="title text-[22px] font-medium tracking-tight">Koppelen met Claude</div>
        <p className="mt-1 text-[11px] text-muted">KMD&apos;s Workout · voedingsdagboek</p>
      </div>
      <div className="mx-auto w-full max-w-85 rounded-card bg-surface p-6">
        {!requestId || expired ? (
          <p className="text-[12px] leading-snug text-muted">
            Deze aanvraag is niet (meer) geldig. Ga terug naar Claude en klik opnieuw op <b className="text-ink">Connect</b>.
          </p>
        ) : isLoading || request === undefined ? (
          <div className="h-40 animate-pulse rounded-[6px] bg-surface-2" />
        ) : !isAuthenticated ? (
          <>
            <p className="mb-4 text-[12px] leading-snug text-muted">Log in met je account van de app om verder te gaan.</p>
            <LoginForm onSignedIn={() => {}} />
          </>
        ) : (
          <>
            <p className="mb-4 text-[13px] leading-snug">
              <b>{request.clientName}</b> wil toegang tot je voedingsdagboek. Claude mag dan:
            </p>
            <ul className="mb-5 space-y-2">
              {CAN.map((c) => (
                <li key={c} className="flex items-start gap-2.5 text-[12px]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-green" strokeWidth={2.6} />
                  {c}
                </li>
              ))}
            </ul>
            <p className="mb-5 text-[11px] leading-snug text-muted">
              Claude ziet je trainingen en metingen niet. Je kunt de koppeling altijd stoppen in de app: Voeding → sterretje.
              {request.redirectHost && (
                <>
                  {" "}Na het toestaan ga je terug naar <b className="text-ink">{request.redirectHost}</b>.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => go("approve")}
              disabled={busy}
              className="mb-2 w-full rounded-[6px] bg-beige py-4 text-[13px] font-bold tracking-[0.1em] text-bg disabled:opacity-50"
            >
              {busy ? "Bezig…" : "Toestaan"}
            </button>
            <button
              type="button"
              onClick={() => go("deny")}
              disabled={busy}
              className="w-full rounded-[6px] bg-surface-2 py-3.5 text-[13px] font-medium text-muted disabled:opacity-50"
            >
              Weigeren
            </button>
          </>
        )}
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </div>
    </div>
  );
}
