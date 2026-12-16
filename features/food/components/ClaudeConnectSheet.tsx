"use client";

import { useMutation, useQuery } from "convex/react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { formatFullDate } from "@/shared/lib/date";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";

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

/** Opens Claude's "Add custom connector" dialog with name and URL filled in. */
const addLink = (url: string) =>
  `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(
    "KMD voeding"
  )}&connectorUrl=${encodeURIComponent(url)}`;

function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-[6px] border border-transparent bg-surface-2 py-1.5 pr-1.5 pl-3">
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
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] bg-surface px-3 text-[13px] font-semibold text-blue"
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
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-dim text-[12.5px] font-semibold text-blue">
        {n}
      </span>
      <div className="min-w-0 flex-1 text-[13.5px] leading-snug">
        <div className="mb-1 font-medium">{title}</div>
        <div className="text-muted">{children}</div>
      </div>
    </div>
  );
}

/** Link Claude to the food diary: add a custom connector in Claude, then
 * click Connect, log in here and allow it. */
export function ClaudeConnectSheet() {
  const { pop } = useSheet();
  const connections = useQuery(api.oauth.myConnections);
  const revoke = useMutation(api.oauth.revokeConnection);
  const oldKey = useQuery(api.connector.status);
  const revokeOldKey = useMutation(api.connector.revokeKey);
  const [stopId, setStopId] = useState<Id<"oauthTokens"> | null>(null);
  const url = connectorUrl();

  return (
    <div className="p-4">
      <SheetHeader title="Koppelen met Claude" onClose={pop} />
      <p className="mb-4 text-[13.5px] leading-snug text-muted">
        Stuur in Claude je foto&apos;s en wat je weet (grammen, etiketten) en zeg &ldquo;zet dit in mijn dagboek&rdquo;.
        Claude zet het dan zelf hier neer. Voor een weekend dat je niet hebt gewogen: stuur je lijstje en foto&apos;s
        en zeg &ldquo;schat mijn zaterdag&rdquo;. Dat komt in de tab <b className="text-ink">Weekend</b>; is het
        gewicht geschat, dan staat er <b className="text-ink">ca.</b> voor.
      </p>

      {connections && connections.length > 0 && (
        <div className="mb-4 overflow-hidden rounded-card bg-surface">
          {connections.map((c) => (
            <div key={c.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
              <div className="min-w-0 flex-1 text-[13.5px]">
                <div className="font-medium text-green">Gekoppeld met {c.clientName}</div>
                <div className="text-muted">
                  Sinds {formatFullDate(c.createdAt)}
                  {c.lastUsedAt ? ` · laatst gebruikt ${formatFullDate(c.lastUsedAt)}` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStopId(c.id)}
                className="shrink-0 rounded-[6px] bg-surface-2 px-3.5 py-2.5 text-[13.5px] font-semibold text-danger"
              >
                Stoppen
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mb-4 overflow-hidden rounded-card bg-surface">
        <div className="px-4 pt-3.5 pb-3 text-[15px] font-semibold">Zo koppel je het (één keer)</div>
        <Step n={1} title="Voeg de connector toe in Claude">
          Tik op de knop: Claude opent met de naam en het adres al ingevuld. Vul verder niets in (geen sleutel of
          &ldquo;request headers&rdquo;). Vraagt Claude hoe je inlogt, kies dan inloggen (&ldquo;Sign in&rdquo;). Klik
          op <b className="text-ink">Add</b>.
          <a
            href={addLink(url)}
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex w-fit items-center gap-2 rounded-[6px] bg-beige px-4 py-2.75 text-[14px] font-medium text-bg"
          >
            Open Claude
            <ExternalLink className="h-4 w-4" strokeWidth={2.2} />
          </a>
          <div className="mt-2.5 text-[12.5px]">Of voeg hem zelf toe (Customize → Connectors → + → Add custom connector) met dit adres:</div>
          <div className="mt-1.5">
            <CopyField value={url} label="Adres" />
          </div>
        </Step>
        <Step n={2} title="Klik op Connect">
          Er opent een pagina van deze app. Log in met je gewone account en tik op <b className="text-ink">Toestaan</b>.
        </Step>
        <Step n={3} title="Zet hem aan in een chat">
          Tik in een chat op <b className="text-ink">+</b> → <b className="text-ink">Connectors</b> en zet{" "}
          <b className="text-ink">KMD voeding</b> aan. Dat werkt ook in de Claude-app op je telefoon.
        </Step>
      </div>

      {oldKey && (
        <div className="mb-4 flex items-center gap-3 rounded-card bg-surface px-4 py-3 text-[13px] leading-snug text-muted">
          <span className="min-w-0 flex-1">Je hebt nog een oude sleutel van de eerste manier van koppelen. Die is niet meer nodig.</span>
          <button
            type="button"
            onClick={() => revokeOldKey()}
            className="shrink-0 rounded-[6px] bg-surface-2 px-3.5 py-2.5 text-[13.5px] font-semibold text-danger"
          >
            Verwijderen
          </button>
        </div>
      )}

      <div className="rounded-card bg-surface p-4 text-[13px] leading-snug text-muted">
        <b className="text-ink">Voorbeeld:</b> &ldquo;Zet dit in mijn dagboek bij diner van zondag 6 december. De kaas was
        voor 2 personen, dus deel door 2.&rdquo; Of: &ldquo;Vul mijn ontbrekende voedingswaarden aan.&rdquo; Claude laat
        eerst de lijst zien. Daarna kun je alles hier nog aanpassen of verwijderen.
      </div>

      <ConfirmDialog
        open={stopId !== null}
        danger
        confirmLabel="Stoppen"
        message="Koppeling stoppen? Claude kan dan niets meer in je dagboek zetten tot je in Claude opnieuw op Connect klikt."
        onCancel={() => setStopId(null)}
        onConfirm={async () => {
          const id = stopId;
          setStopId(null);
          if (id) await revoke({ id });
        }}
      />
    </div>
  );
}
