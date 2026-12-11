"use client";

import { useEffect, useId, useRef, useState } from "react";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";

type Scanner = {
  start: (
    camera: { facingMode: string },
    config: { fps: number; qrbox: { width: number; height: number } },
    onSuccess: (text: string) => void,
    onError: () => void
  ) => Promise<unknown>;
  stop: () => Promise<void>;
  clear: () => void;
  isScanning: boolean;
};

/** Camera barcode scanner (html5-qrcode, loaded only when opened). Falls
 * back to typing the number when there's no camera or permission. */
export function BarcodeScannerSheet({ onCode }: { onCode: (code: string) => void }) {
  const { pop } = useSheet();
  const elementId = `barcode-${useId().replace(/:/g, "")}`;
  const scannerRef = useRef<Scanner | null>(null);
  const doneRef = useRef(false);
  const [status, setStatus] = useState<"starting" | "scanning" | "failed">("starting");
  const [manual, setManual] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const scanner = new Html5Qrcode(elementId) as unknown as Scanner;
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 140 } },
          (text) => {
            if (doneRef.current) return;
            doneRef.current = true;
            onCode(text);
            pop();
          },
          () => {}
        );
        if (!cancelled) setStatus("scanning");
      } catch {
        if (!cancelled) setStatus("failed");
      }
    })();
    return () => {
      cancelled = true;
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner?.isScanning) scanner.stop().then(() => scanner.clear()).catch(() => {});
    };
    // Starts once per open sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="p-4">
      <SheetHeader title="Barcode scannen" onClose={pop} closeIcon="back" />
      <div
        id={elementId}
        className="mb-3 min-h-40 w-full overflow-hidden rounded-card bg-surface [&_video]:w-full"
      />
      {status === "starting" && (
        <p className="mb-3 text-center text-[11px] text-muted-2">Camera starten…</p>
      )}
      {status === "failed" && (
        <p className="mb-3 text-center text-[11px] text-muted">
          De camera kon niet starten. Typ de barcode hieronder in.
        </p>
      )}
      <div className="flex gap-2">
        <input
          type="text"
          inputMode="numeric"
          placeholder="Barcodenummer"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          className="min-w-0 flex-1 rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
        />
        <button
          type="button"
          disabled={!manual.trim()}
          onClick={() => {
            doneRef.current = true;
            onCode(manual.trim());
            pop();
          }}
          className="shrink-0 rounded-[6px] bg-beige px-4 text-[12px] font-bold tracking-[0.1em] text-bg disabled:opacity-40"
        >
          Gebruik
        </button>
      </div>
    </div>
  );
}
