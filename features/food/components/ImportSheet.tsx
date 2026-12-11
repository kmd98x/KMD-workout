"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  extractAccounts,
  isFoodTrackerDump,
  parseSqlInserts,
  readDumpFile,
  type LegacyAccount,
} from "../lib/legacyImport";

const PRODUCT_BATCH = 200;
const ENTRY_BATCH = 250;

type Phase =
  | { kind: "pick" }
  | { kind: "reading" }
  | { kind: "choose"; accounts: LegacyAccount[] }
  | { kind: "importing"; done: number; total: number }
  | { kind: "done"; added: number; skipped: number }
  | { kind: "error"; message: string };

/**
 * Imports the old Laravel food tracker's data from its MySQL dump. The file
 * is read and parsed right here in the browser; only the chosen account's
 * rows are sent, in batches, into the signed-in user's own account.
 * Re-running it skips everything that was already imported.
 */
export function ImportSheet() {
  const { pop } = useSheet();
  const importBatch = useMutation(api.food.importLegacyBatch);
  const [phase, setPhase] = useState<Phase>({ kind: "pick" });

  async function onFile(file: File) {
    setPhase({ kind: "reading" });
    try {
      const sql = await readDumpFile(file);
      const tables = parseSqlInserts(sql);
      if (!isFoodTrackerDump(tables)) {
        throw new Error("Dit lijkt geen database-export van de Food Tracker.");
      }
      const accounts = extractAccounts(tables);
      if (accounts.length === 0) throw new Error("Geen producten of dagboekregels gevonden in dit bestand.");
      setPhase({ kind: "choose", accounts });
    } catch (e) {
      setPhase({ kind: "error", message: e instanceof Error ? e.message : "Dit bestand kan niet worden gelezen." });
    }
  }

  async function run(account: LegacyAccount) {
    const total = account.products.length + account.entries.length;
    let done = 0;
    let added = 0;
    let skipped = 0;
    setPhase({ kind: "importing", done, total });
    try {
      // Products first, so entries can be linked to them by name.
      for (let i = 0; i < account.products.length; i += PRODUCT_BATCH) {
        const products = account.products.slice(i, i + PRODUCT_BATCH);
        const r = await importBatch({ products });
        added += r.added;
        skipped += r.skipped;
        done += products.length;
        setPhase({ kind: "importing", done, total });
      }
      for (let i = 0; i < account.entries.length; i += ENTRY_BATCH) {
        const entries = account.entries.slice(i, i + ENTRY_BATCH);
        const r = await importBatch({ entries });
        added += r.added;
        skipped += r.skipped;
        done += entries.length;
        setPhase({ kind: "importing", done, total });
      }
      if (account.limits) await importBatch({ limits: account.limits });
      setPhase({ kind: "done", added, skipped });
    } catch {
      setPhase({
        kind: "error",
        message: `Gestopt na ${done} van de ${total} regels (verbindingsprobleem?). Start de import opnieuw — hij gaat verder waar hij was.`,
      });
    }
  }

  return (
    <div className="p-4">
      <SheetHeader title="Oude gegevens importeren" onClose={pop} />

      {phase.kind === "pick" && (
        <>
          <p className="mb-4 text-[12px] leading-relaxed text-muted">
            Kies de database-export van de oude Food Tracker (het <code>.sql</code>- of{" "}
            <code>.sql.gz</code>-bestand uit phpMyAdmin). Het bestand wordt op dit apparaat gelezen;
            alleen je voedingsgegevens komen in je account. Niets wat je al hebt wordt overschreven, en
            twee keer importeren geeft geen dubbele regels.
          </p>
          <label className="block w-full cursor-pointer rounded-[6px] bg-beige py-4 text-center text-[13px] font-bold tracking-[0.1em] text-bg">
            Bestand kiezen
            <input
              type="file"
              accept=".sql,.gz,.sql.gz,application/gzip,application/sql,text/plain"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
              }}
            />
          </label>
        </>
      )}

      {phase.kind === "reading" && (
        <p className="py-8 text-center text-[12px] text-muted">Bestand lezen…</p>
      )}

      {phase.kind === "choose" && (
        <>
          <p className="mb-3 text-[12px] leading-relaxed text-muted">
            {phase.accounts.length > 1
              ? "In deze export staat meer dan één account. Welke is van jou?"
              : "Dit account staat in de export:"}
          </p>
          {phase.accounts.map((a) => (
            <button
              key={a.legacyUserId}
              type="button"
              onClick={() => void run(a)}
              className="mb-2.5 w-full rounded-card border border-transparent bg-surface p-4 text-left"
            >
              <div className="truncate text-[13px] font-semibold">{a.label}</div>
              <div className="mt-0.5 text-[11px] text-muted-2">
                {a.products.length} producten · {a.entries.length} dagboekregels
                {a.limits ? " · daglimieten" : ""}
                {a.entries.length > 0 &&
                  ` · ${a.entries.reduce((m, e) => (e.date < m ? e.date : m), a.entries[0].date)} t/m ${a.entries.reduce((m, e) => (e.date > m ? e.date : m), a.entries[0].date)}`}
              </div>
              <div className="mt-2 text-[11.5px] font-semibold text-blue">Dit account importeren</div>
            </button>
          ))}
        </>
      )}

      {phase.kind === "importing" && (
        <div className="py-6">
          <p className="mb-3 text-center text-[12px] text-muted">
            Importeren… {phase.done} van {phase.total}
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-blue transition-[width]"
              style={{ width: `${phase.total ? (phase.done / phase.total) * 100 : 100}%` }}
            />
          </div>
          <p className="mt-3 text-center text-[11px] text-muted-2">Houd dit scherm open.</p>
        </div>
      )}

      {phase.kind === "done" && (
        <>
          <p className="mb-1 text-[15.5px] font-semibold">Import klaar</p>
          <p className="mb-5 text-[12px] leading-relaxed text-muted">
            {phase.added} regels toegevoegd
            {phase.skipped > 0 ? `, ${phase.skipped} overgeslagen (stond er al, of product met dezelfde naam)` : ""}.
          </p>
          <button
            type="button"
            onClick={pop}
            className="w-full rounded-[6px] bg-beige py-4 text-[13px] font-bold tracking-[0.1em] text-bg"
          >
            Klaar
          </button>
        </>
      )}

      {phase.kind === "error" && (
        <>
          <p className="mb-5 text-[12px] leading-relaxed text-danger">{phase.message}</p>
          <button
            type="button"
            onClick={() => setPhase({ kind: "pick" })}
            className="w-full rounded-[6px] bg-surface py-4 text-[13.5px] font-semibold text-blue"
          >
            Opnieuw proberen
          </button>
        </>
      )}
    </div>
  );
}
