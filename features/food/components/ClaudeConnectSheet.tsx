"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { formatFullDate } from "@/shared/lib/date";

/** The address Claude talks to: the Convex site URL plus /mcp. */
function connectorUrl(): string {
  const cloud = process.env.NEXT_PUBLIC_CONVEX_URL ?? "";
  try {
    const u = new URL(cloud);
    if (u.hostname.endsWith(".convex.cloud")) u.hostname = u.hostname.replace(/\.convex\.cloud$/, ".convex.site");
    else if (u.port === "3210") u.port = "3211"; // local test backend
    return `${u.origin}/mcp`;
  } catch {
    return "";
  }
}

function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 py-1.5 pr-1.5 pl-3">
      <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink">{value}</code>
      <button
        type="button"
        aria-label={`${label} kopiëren`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            /* clipboard not allowed: the text can still be selected */
          }
        }}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-surface px-3 text-[13px] font-bold text-blue"
      >
        {copied ? <Check className="h-4 w-4" strokeWidth={2.4} /> : <Copy className="h-4 w-4" strokeWidth={2.2} />}
        {copied ? "Gekopieerd" : "Kopieer"}
      </button>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 border-t border-line px-4 py-3.5">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-dim text-[12.5px] font-bold text-blue">
        {n}
      </span>
      <div className="min-w-0 flex-1 text-[13.5px] leading-snug">
        <div className="mb-1 font-semibold">{title}</div>
        <div className="text-muted">{children}</div>
      </div>
    </div>
  );
}

/** Link Claude to the food diary: make a key, then add a custom connector
 * in Claude with the address and that key. */
export function ClaudeConnectSheet() {
  const { pop } = useSheet();
  const status = useQuery(api.connector.status);
  const createKey = useAction(api.connector.createKey);
  const revokeKey = useMutation(api.connector.revokeKey);
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"new" | "stop" | null>(null);
  const url = connectorUrl();

  async function makeKey() {
    setBusy(true);
    setError(null);
    try {
      setKey(await createKey({}));
    } catch {
      setError("Er ging iets mis. Controleer je verbinding en probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p-4">
      <SheetHeader title="Koppelen met Claude" onClose={pop} />
      <p className="mb-4 text-[13.5px] leading-snug text-muted">
        Stuur in Claude je foto&apos;s en wat je weet (grammen, etiketten) en zeg &ldquo;zet dit in mijn dagboek&rdquo;.
        Claude zet het dan zelf hier neer. Is het gewicht geschat, dan staat er <b className="text-ink">ca.</b> voor.
      </p>

      {status === undefined ? (
        <div className="h-24 animate-pulse rounded-card bg-surface" />
      ) : (
        <>
          {status && !key && (
            <div className="mb-4 rounded-card bg-surface px-4 py-3.5 text-[13.5px]">
              <div className="font-semibold text-green">Gekoppeld</div>
              <div className="text-muted">
                Code gemaakt op {formatFullDate(status.createdAt)}
                {status.lastUsedAt ? ` · laatst gebruikt ${formatFullDate(status.lastUsedAt)}` : " · nog niet gebruikt"}
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirm("new")}
                  className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-[13.5px] font-bold text-blue"
                >
                  Nieuwe code maken
                </button>
                <button
                  type="button"
                  onClick={() => setConfirm("stop")}
                  className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-[13.5px] font-bold text-danger"
                >
                  Koppeling stoppen
                </button>
              </div>
            </div>
          )}

          <div className="mb-4 overflow-hidden rounded-card bg-surface">
            <div className="px-4 pt-3.5 pb-3 text-[15px] font-bold">Zo koppel je het (één keer)</div>
            <Step n={1} title="Maak een koppelcode">
              {key ? (
                <>
                  <p className="mb-2">Kopieer hem nu: je ziet hem maar één keer. Deel hem met niemand en stuur hem niet in een chat.</p>
                  <CopyField value={key} label="Koppelcode" />
                </>
              ) : status ? (
                <p>Je hebt al een code. Kwijt? Maak een nieuwe; de oude werkt dan niet meer.</p>
              ) : (
                <button
                  type="button"
                  onClick={makeKey}
                  disabled={busy}
                  className="mt-1 rounded-xl bg-blue px-4 py-2.75 text-[14px] font-bold text-white disabled:opacity-50"
                >
                  {busy ? "Bezig…" : "Maak koppelcode"}
                </button>
              )}
            </Step>
            <Step n={2} title="Voeg in Claude een connector toe">
              Het makkelijkst op de computer, op claude.ai: <b className="text-ink">Customize → Connectors</b>, tik op{" "}
              <b className="text-ink">+ Add</b> en kies <b className="text-ink">Add custom connector</b>. Plak dit adres en noem hem{" "}
              <b className="text-ink">KMD voeding</b>:
              <div className="mt-2">
                <CopyField value={url} label="Adres" />
              </div>
            </Step>
            <Step n={3} title="Kies de inlogmanier">
              Bij <b className="text-ink">Sign-in method</b> kies je <b className="text-ink">API key</b>. Plak de koppelcode
              en kies bij <b className="text-ink">Send as</b>: <b className="text-ink">Authorization: Bearer</b>. Tik op{" "}
              <b className="text-ink">Add</b>.
            </Step>
            <Step n={4} title="Zet hem aan in een chat">
              Tik in een chat op <b className="text-ink">+</b> → <b className="text-ink">Connectors</b> en zet{" "}
              <b className="text-ink">KMD voeding</b> aan. Dat werkt daarna ook in de Claude-app op je telefoon.
            </Step>
          </div>

          <div className="rounded-card border border-dashed border-line p-4 text-[13px] leading-snug text-muted">
            <b className="text-ink">Voorbeeld:</b> &ldquo;Zet dit in mijn dagboek bij diner van zondag 6 december. De kaas was
            voor 2 personen, dus deel door 2.&rdquo; Claude laat eerst de lijst zien. Daarna kun je alles hier nog aanpassen
            of verwijderen.
          </div>
        </>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      <ConfirmDialog
        open={confirm !== null}
        danger={confirm === "stop"}
        confirmLabel={confirm === "stop" ? "Stoppen" : "Nieuwe code"}
        message={
          confirm === "stop"
            ? "Koppeling stoppen? Claude kan dan niets meer in je dagboek zetten tot je een nieuwe code maakt."
            : "Nieuwe code maken? De oude code werkt dan niet meer; die moet je in Claude vervangen."
        }
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          const what = confirm;
          setConfirm(null);
          if (what === "stop") await revokeKey({});
          else await makeKey();
        }}
      />
    </div>
  );
}
