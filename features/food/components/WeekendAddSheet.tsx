"use client";

import { useMutation } from "convex/react";
import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { Chip } from "@/shared/ui/Chip";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { formatLongDay } from "../lib/days";
import { MOMENT_KEYS, MOMENT_LABEL, emptyNutrients, parseAmount, type MomentKey } from "../lib/food";
import { fileToJpeg } from "../lib/photo";
import { EntrySheet } from "./EntrySheet";

const inputClass =
  "w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue";
const labelClass = "mb-1.5 block text-[12.5px] font-medium text-muted";

/** A weekend row as the Weekend tab gets it: with a link to each photo. */
export type WeekendEntry = Doc<"foodEntries"> & { photos?: { id: Id<"_storage">; url: string | null }[] };

/** Same as ENTRY_PHOTO_CAP on the server. */
const PHOTO_CAP = 3;

/** A photo in the sheet: one already saved (id), or a new one (blob) that
 * is uploaded when she saves. */
type Photo = { key: string; url: string; id?: Id<"_storage">; blob?: Blob };

/**
 * Note down something eaten in the weekend: only what it was, and how much
 * if she knows, with photos of the food or its label if she has them. No
 * nutrition values: Martina doesn't know those for weekend food and isn't
 * meant to look them up. The row is saved with "values missing" and Claude
 * fills in the amount and the values through the connector ("vul mijn
 * weekend aan"), looking at the photos. Also edits such a note.
 */
export function WeekendAddSheet({
  day,
  dayName,
  entry,
}: {
  day: string;
  /** "zaterdag" or "zondag", for the button. */
  dayName: string;
  /** Edit this note (a weekend row that has no values yet). */
  entry?: WeekendEntry;
}) {
  const { pop, replace } = useSheet();
  const addCustomEntry = useMutation(api.food.addCustomEntry);
  const updateCustomEntry = useMutation(api.food.updateCustomEntry);
  const generatePhotoUploadUrl = useMutation(api.food.generatePhotoUploadUrl);
  const fileInput = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[]>(() =>
    (entry?.photos ?? []).flatMap((p) => (p.url ? [{ key: p.id, url: p.url, id: p.id }] : []))
  );
  const [reading, setReading] = useState(false);
  // The previews of new photos live in memory; let go of them on close.
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const [name, setName] = useState(entry?.productName ?? "");
  const [grams, setGrams] = useState(entry && entry.grams > 0 ? String(entry.grams).replace(".", ",") : "");
  const [moment, setMoment] = useState<MomentKey>(entry?.moment ?? "dinner");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function addPhotos(files: FileList | null) {
    const room = PHOTO_CAP - photos.length;
    const chosen = Array.from(files ?? []).slice(0, room);
    if (chosen.length === 0) return;
    setReading(true);
    setError(null);
    try {
      const added: Photo[] = [];
      for (const file of chosen) {
        const blob = await fileToJpeg(file);
        const url = URL.createObjectURL(blob);
        previews.current.push(url);
        added.push({ key: url, url, blob });
      }
      setPhotos((now) => [...now, ...added].slice(0, PHOTO_CAP));
    } catch {
      setError("Deze foto kan ik niet openen. Probeer een andere.");
    }
    setReading(false);
  }

  /** Uploads the new photos; gives the ids of all photos, in order. */
  async function uploadPhotos(): Promise<Id<"_storage">[]> {
    const ids: Id<"_storage">[] = [];
    for (const p of photos) {
      if (p.id) {
        ids.push(p.id);
        continue;
      }
      if (!p.blob) continue;
      const res = await fetch(await generatePhotoUploadUrl(), {
        method: "POST",
        headers: { "Content-Type": "image/jpeg" },
        body: p.blob,
      });
      if (!res.ok) throw new Error("upload failed");
      ids.push(((await res.json()) as { storageId: Id<"_storage"> }).storageId);
    }
    return ids;
  }

  async function save() {
    if (saving || reading) return;
    if (!name.trim() && photos.length === 0)
      return setError("Typ wat je hebt gegeten, of zet er een foto bij.");
    const typed = grams.trim();
    const amount = typed ? parseAmount(typed) : 0;
    if (typed && !(amount > 0 && amount <= 5000)) return setError("Hoeveel: vul een getal in, of laat het leeg.");
    setSaving(true);
    setError(null);
    const args = {
      date: day,
      moment,
      group: entry?.group ?? ("other" as const),
      isRedMeat: entry?.isRedMeat ?? false,
      // Only a photo: Claude names it when it fills the row in.
      name: name.trim() || "Foto",
      grams: amount,
      // An amount she typed is one she knows; without one Claude estimates.
      estimated: false,
      valuesKnown: false,
      ...emptyNutrients(),
    };
    try {
      const photoIds = await uploadPhotos();
      if (entry) await updateCustomEntry({ id: entry._id, ...args, photoIds });
      else await addCustomEntry({ ...args, isWeekendEstimate: true, photoIds });
      pop();
    } catch {
      setError("Opslaan is niet gelukt. Controleer je verbinding en probeer het opnieuw.");
      setSaving(false);
    }
  }

  return (
    <div className={`p-4 ${FULL_HEIGHT_SHEET}`}>
      <SheetHeader title={entry ? "Aanpassen" : "Wat at je?"} onClose={pop} />
      <p className="mb-5 text-center text-[12.5px] text-muted">{formatLongDay(day)}</p>

      <div className={labelClass}>Moment</div>
      <div className="mb-6 flex flex-wrap gap-2">
        {MOMENT_KEYS.map((m) => (
          <Chip key={m} small active={moment === m} onClick={() => setMoment(m)}>
            {MOMENT_LABEL[m]}
          </Chip>
        ))}
      </div>

      <label htmlFor="wk-name" className={labelClass}>
        Wat heb je gegeten?
      </label>
      <input
        id="wk-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Bijv. halve pizza margherita, gedeeld"
        className={`${inputClass} mb-5`}
      />

      <label htmlFor="wk-grams" className={labelClass}>
        Hoeveel? (gram of ml, mag leeg)
      </label>
      <input
        id="wk-grams"
        type="text"
        inputMode="decimal"
        value={grams}
        onChange={(e) => setGrams(e.target.value)}
        placeholder="Weet je het niet? Laat leeg"
        className={`${inputClass} mb-5`}
      />

      <div className={labelClass}>Foto van het eten of het etiket (mag)</div>
      <div className="mb-5 flex flex-wrap gap-2.5">
        {photos.map((p) => (
          <div key={p.key} className="relative size-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt="Foto bij deze regel" className="size-20 rounded-[6px] object-cover" />
            <button
              type="button"
              onClick={() => setPhotos((now) => now.filter((x) => x.key !== p.key))}
              aria-label="Foto weghalen"
              className="absolute -top-1.5 -right-1.5 flex size-7 items-center justify-center rounded-full bg-dialog-2 text-ink"
            >
              <X size={14} strokeWidth={2} />
            </button>
          </div>
        ))}
        {photos.length < PHOTO_CAP && (
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={reading}
            className="flex size-20 flex-col items-center justify-center gap-1.5 rounded-[6px] bg-surface text-[12px] text-muted disabled:opacity-50"
          >
            <Camera size={20} strokeWidth={1.5} />
            {reading ? "Bezig…" : "Foto"}
          </button>
        )}
        <input
          ref={fileInput}
          id="wk-photo"
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void addPhotos(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <p className="mb-2 rounded-[6px] bg-surface px-4 py-3.5 text-[13px] leading-relaxed text-muted">
        De voedingswaarden hoef je niet in te vullen. Zeg in Claude{" "}
        <span className="text-ink">&ldquo;vul mijn weekend aan&rdquo;</span>: Claude kijkt naar je foto, schat de
        hoeveelheid en de waarden en zet ze erbij. Tot die tijd telt de regel nog niet mee in je totalen.
      </p>

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <button
        type="button"
        onClick={save}
        data-enter-save
        disabled={saving}
        className="mt-4 w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg disabled:opacity-50"
      >
        {saving ? "Opslaan…" : entry ? "Wijzigingen opslaan" : `Toevoegen aan ${dayName}`}
      </button>

      {!entry && (
        <button
          type="button"
          onClick={() => replace("food-entry", <EntrySheet day={day} weekend initialMoment={moment} />)}
          className="mx-auto mt-5 block py-1 text-[14px] text-blue"
        >
          Of kies iets uit je productenlijst
        </button>
      )}
    </div>
  );
}
