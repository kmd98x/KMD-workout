"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CARDIO } from "@/features/exercises/library/library";
import { Chip } from "@/shared/ui/Chip";
import { ClockIcon } from "@/shared/ui/icons";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { SimpleSummaryScreen } from "./SimpleSummaryScreen";
import { intensityLabel, INTENSITIES } from "../lib/intensity";


export function ActiveCardioScreen() {
  const { closeAll } = useSheet();
  const finishCardioSession = useMutation(api.logging.finishCardioSession);
  const updateSessionNotes = useMutation(api.logging.updateSessionNotes);

  const [startTs] = useState(() => Date.now());
  const [cardioType, setCardioType] = useState(CARDIO[0]);
  const [duration, setDuration] = useState("25");
  const [intensity, setIntensity] = useState(INTENSITIES[0]);
  const [phase, setPhase] = useState<"log" | "summary">("log");
  const [notes, setNotes] = useState("");
  const [sessionId, setSessionId] = useState<Id<"sessions"> | null>(null);
  const [finishing, setFinishing] = useState(false);

  async function handleFinish() {
    if (finishing) return;
    setFinishing(true);
    const id = await finishCardioSession({
      cardioType,
      duration: Number(duration) || 0,
      intensity,
      ts: startTs,
    });
    setSessionId(id);
    setFinishing(false);
    setPhase("summary");
  }

  function commitNotes() {
    if (sessionId) updateSessionNotes({ id: sessionId, notes });
  }

  if (phase === "summary") {
    return (
      <SimpleSummaryScreen
        title={cardioType}
        stats={[
          { label: "Duur", value: `${Number(duration) || 0} min`, accent: true },
          { label: "Type", value: cardioType },
          { label: "Intensiteit", value: intensityLabel(intensity, true) },
        ]}
        notes={notes}
        onNotesChange={setNotes}
        onNotesBlur={commitNotes}
        onDone={closeAll}
      />
    );
  }

  return (
    <div className="p-4">
      <SheetHeader
        title="Cardio"
        onClose={closeAll}
        right={
          <button
            type="button"
            onClick={handleFinish}
            disabled={finishing}
            className="text-[15px] font-semibold text-blue disabled:opacity-50"
          >
            Afronden
          </button>
        }
      />

      <div className="mb-4">
        <label className="mb-2 block text-[12.5px] font-medium text-muted">
          Wat ga je doen?
        </label>
        <div className="flex flex-wrap gap-2">
          {CARDIO.map((c) => (
            <Chip key={c} active={c === cardioType} onClick={() => setCardioType(c)}>
              {c}
            </Chip>
          ))}
        </div>
      </div>

      <div className="mb-4">
        <label className="mb-1.5 block text-[12.5px] font-medium text-muted">
          Duur (minuten)
        </label>
        <input
          type="number"
          min={0}
          inputMode="numeric"
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          className="w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
        />
      </div>

      <div className="mb-4">
        <label className="mb-2 block text-[12.5px] font-medium text-muted">
          Intensiteit
        </label>
        <div className="flex flex-wrap gap-2">
          {INTENSITIES.map((l) => (
            <Chip key={l} small active={l === intensity} onClick={() => setIntensity(l)}>
              {intensityLabel(l)}
            </Chip>
          ))}
        </div>
      </div>

      {cardioType === "StairMaster" && (
        <div className="mt-3 flex gap-3 rounded-card border border-transparent bg-surface p-4 text-[13.5px] leading-snug text-muted">
          <ClockIcon />
          <span>
            Zo&rsquo;n 20–30 minuten in een tempo waarin je nog kunt praten
            houdt de stress laag. Voel je je eerder opgefokt dan moe? Dan
            mag je ook eerder stoppen.
          </span>
        </div>
      )}
    </div>
  );
}
