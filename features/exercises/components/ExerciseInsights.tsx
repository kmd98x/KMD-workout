"use client";

import { ChevronDown, Info } from "lucide-react";
import { useState, type ReactNode } from "react";
import { catalogEntry, estimateSource, groupNl, type CatalogExercise } from "../library/catalog";
import { GOALS, RATING_LABEL, STATUS_LABEL, suitability, type GoalId, type Rating } from "../library/goals";
import { REGION_NL, equipNl, moveNl, muscleNl, typeNl } from "../library/labels";
import { prescription } from "../library/prescription";
import { emphasisNl } from "../library/emphasis";
import { LIB_ITEMS } from "../library/browse";

/**
 * The exercise page's knowledge sections: what the exercise is (facts and
 * muscles), what it suits (goal suitability), how to start (recommended
 * parameters per goal) and similar exercises. All of it comes from the
 * exercise catalog; nothing is shown that the data doesn't hold.
 */

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mb-5 rounded-card bg-surface ${className}`}>{children}</div>;
}

function Title({ children }: { children: ReactNode }) {
  return <h2 className="mb-4 px-1 text-[19px] font-medium tracking-tight">{children}</h2>;
}

// -------------------------------------------------------------- facts

export function ExerciseFacts({ name }: { name: string }) {
  const c = catalogEntry(name);
  if (!c) {
    return (
      <Card className="px-6 py-5 text-[13.5px] leading-snug text-muted">
        Van deze oefening staan nog geen gegevens in de oefeningenbibliotheek, zoals materiaal en spieren.
      </Card>
    );
  }
  const facts: [string, string][] = [
    ["Spiergroep", groupNl(c.g)],
    ["Lichaamsdeel", REGION_NL[c.r] ?? c.r],
    ["Materiaal", c.e.map(equipNl).join(", ")],
    ["Soort", typeNl(c.t)],
    ["Beweging", moveNl(c.m)],
  ];
  if (c.u) facts.push(["Uitvoering", c.u === "u" ? "Eén kant tegelijk" : "Beide kanten tegelijk"]);
  return (
    <Card className="px-6 py-5">
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-[14px]">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 border-t border-line/70 pt-4 text-[14px] leading-snug">
        <MuscleList label="Hoofdspieren" muscles={c.pm} />
        {c.sm.length > 0 && <MuscleList label="Hulpspieren" muscles={c.sm} />}
        {c.em && (
          <div className="mt-3">
            <div className="text-[12.5px] font-medium text-muted">Spierfocus</div>
            <div className="mt-0.5">{emphasisNl(c.em)}</div>
          </div>
        )}
      </div>
    </Card>
  );
}

function MuscleList({ label, muscles }: { label: string; muscles: string[] }) {
  return (
    <div className="mb-2.5">
      <div className="text-[12.5px] font-medium text-muted">{label}</div>
      <div className="mt-0.5">{muscles.map(muscleNl).join(", ")}</div>
    </div>
  );
}

// ------------------------------------------------- goal suitability

const fitColor = (r: Rating) =>
  r >= 4 ? "bg-fit-good" : r === 3 ? "bg-fit-mid" : r === 2 ? "bg-fit-low" : "bg-fit-none";

function Bar({ rating }: { rating: Rating | null }) {
  return (
    <div className="flex gap-1" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={`h-1.5 flex-1 rounded-full ${rating !== null && i <= rating ? fitColor(rating) : "bg-surface-2"}`}
        />
      ))}
    </div>
  );
}

export function GoalSuitability({ name }: { name: string }) {
  const s = suitability(name);
  const [open, setOpen] = useState<GoalId | null>(null);
  return (
    <section className="mb-5">
      <Title>Geschiktheid per trainingsdoel</Title>
      <Card className="px-6 pt-5 pb-4">
        {GOALS.map((g) => {
          const r = s.ratings?.[g.id] ?? null;
          const note = s.notes[g.id];
          return (
            <div key={g.id} className="border-b border-line/70 py-3 last:border-b-0">
              <div className="mb-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setOpen(open === g.id ? null : g.id)}
                  aria-expanded={open === g.id}
                  className="flex items-center gap-1.5 text-left text-[14.5px]"
                >
                  {g.label}
                  <Info className="h-3.5 w-3.5 text-muted-2" strokeWidth={1.8} aria-label="uitleg" />
                </button>
                <span className="text-right text-[12.5px] text-muted">
                  {r === null ? "Nog niet beoordeeld" : RATING_LABEL[r]}
                  {r !== null && <span className="sr-only">, {r} van 5</span>}
                </span>
              </div>
              <Bar rating={r} />
              {note && <p className="mt-2 text-[12.5px] leading-snug text-muted">{note}</p>}
              {open === g.id && <p className="mt-2 text-[12.5px] leading-snug text-muted-2">{g.info}</p>}
            </div>
          );
        })}
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[12px] leading-snug text-muted-2">
          <span className="rounded-md bg-surface-2 px-2 py-0.5 font-medium text-muted">{STATUS_LABEL[s.status]}</span>
          <span>
            {s.status === "unknown"
              ? "Voor deze oefening zijn nog geen gegevens om dit in te schatten."
              : s.status === "reviewed"
                ? "Met de hand beoordeeld. Een kwalitatieve inschatting, geen gemeten score."
                : `Ingeschat uit het soort oefening, het materiaal en de doelen in de oefeningendata${
                    s.via ? `, via de variant ${s.via}` : ""
                  }. Een kwalitatieve inschatting, geen gemeten score.`}
            {s.status === "needs_review" && " Bij klachten: doe deze oefening liefst met begeleiding van een specialist."}
          </span>
        </div>
      </Card>
    </section>
  );
}

// ----------------------------------------------- training parameters

export function TrainingParams({ name }: { name: string }) {
  const s = suitability(name);
  const best = s.ratings
    ? GOALS.reduce((a, g) => (s.ratings![g.id] > s.ratings![a.id] ? g : a), GOALS[0]).id
    : "hypertrophy";
  const [goal, setGoal] = useState<GoalId>(best);
  const [sources, setSources] = useState(false);
  const p = prescription(name, goal);
  const rating = s.ratings?.[goal] ?? null;
  const side = p.perSide ? " per kant" : "";

  const cells: [string, string][] = [
    ["Sets", p.sets],
    p.reps ? ["Herhalingen", `${p.reps}${side}`] : ["Duur per set", `${p.hold ?? "—"}${side}`],
    ["Rust", p.rest],
    ...(p.rir ? ([["RIR", p.rir]] as [string, string][]) : []),
    ...(p.rpe ? ([["RPE", p.rpe]] as [string, string][]) : []),
    ["Belasting", p.load],
  ];

  return (
    <section className="mb-5">
      <Title>Aanbevolen startwaarden</Title>
      <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:flex-wrap" role="tablist" aria-label="Trainingsdoel">
        {GOALS.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={goal === g.id}
            onClick={() => setGoal(g.id)}
            className={`shrink-0 rounded-[6px] px-3.5 py-2 text-[13px] font-medium whitespace-nowrap ${
              goal === g.id ? "bg-beige text-bg" : "bg-surface text-muted hover:text-ink"
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>
      <Card className="px-6 py-5">
        <div className="grid grid-cols-2 gap-x-5 gap-y-4">
          {cells.map(([k, v]) => (
            <div key={k} className={k === "Belasting" ? "col-span-2" : ""}>
              <div className="text-[12.5px] text-muted">{k}</div>
              <div className="mt-0.5 text-[17px] font-medium tabular-nums">{v}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 border-t border-line/70 pt-4">
          <div className="text-[12.5px] text-muted">Focus</div>
          <div className="mt-0.5 text-[14.5px]">{p.focus}</div>
          <p className="mt-2.5 text-[13.5px] leading-snug text-muted">{p.why}</p>
          {rating !== null && rating <= 2 && (
            <p className="mt-2.5 text-[13px] leading-snug text-orange">
              Dit is geen hoofddoel van deze oefening. Voor {GOALS.find((g) => g.id === goal)!.label.toLowerCase()} zijn
              andere oefeningen geschikter.
            </p>
          )}
          {p.general && (
            <p className="mt-2.5 text-[13px] leading-snug text-muted-2">
              Algemeen advies voor een oefening met gewichten; van deze oefening is het type nog niet bekend.
            </p>
          )}
        </div>
        <div className="mt-4 text-[12px] leading-snug text-muted-2">
          Startadvies, geen voorschrift: pas het aan op je ervaring, je herstel en hoe het voelt. RIR = hoeveel
          herhalingen je nog had kunnen doen; RPE = hoe zwaar het voelde (10 = niets meer over).
        </div>
        <button
          type="button"
          onClick={() => setSources((v) => !v)}
          aria-expanded={sources}
          className="mt-3 flex items-center gap-1 text-[12.5px] text-muted hover:text-ink"
        >
          Waar is dit op gebaseerd?
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${sources ? "rotate-180" : ""}`} strokeWidth={2} />
        </button>
        {sources && (
          <ul className="mt-2 space-y-1.5 text-[12px] leading-snug text-muted">
            <li>ACSM Position Stand (2026): Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults.</li>
            <li>Currier e.a. (2023), BJSM: Resistance training prescription for muscle strength and hypertrophy in healthy adults.</li>
            <li>Robinson e.a. (2024), Sports Medicine: proximity to failure, strength gain and muscle hypertrophy.</li>
            <li>De geschiktheid per oefening is een eigen inschatting op basis van de oefeningendata, niet uit deze bronnen per oefening.</li>
          </ul>
        )}
      </Card>
    </section>
  );
}

// ----------------------------------------------------- alternatives

function alternatives(c: CatalogExercise, name: string): string[] {
  const pool = LIB_ITEMS.filter((it) => it.cat && it.name !== name && !it.specialist);
  const same = pool.filter((it) => it.cat!.m === c.m && it.cat!.g === c.g);
  const near = pool.filter((it) => it.cat!.g === c.g && it.cat!.t === c.t && !same.includes(it));
  // Built-in exercises first, then the rest.
  const ordered = [...same, ...near].sort((a, b) => Number(b.builtin) - Number(a.builtin));
  return ordered.slice(0, 6).map((it) => it.name);
}

export function Alternatives({ name, onOpen }: { name: string; onOpen: (name: string) => void }) {
  const src = estimateSource(name);
  if (!src) return null;
  const list = alternatives(src.entry, name);
  if (list.length === 0) return null;
  return (
    <section className="mb-5">
      <Title>Vergelijkbare oefeningen</Title>
      <Card className="overflow-hidden">
        {list.map((n, i) => {
          const c = catalogEntry(n);
          return (
            <button
              key={n}
              type="button"
              onClick={() => onOpen(n)}
              className={`flex w-full items-center justify-between gap-3 px-6 py-3.5 text-left hover:bg-surface-2 ${
                i > 0 ? "border-t border-line/70" : ""
              }`}
            >
              <span className="min-w-0">
                <span className="block text-[14.5px]">{n}</span>
                {c && <span className="block truncate text-[12px] text-muted">{c.e.slice(0, 2).map(equipNl).join(", ")}</span>}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 -rotate-90 text-muted" strokeWidth={1.8} />
            </button>
          );
        })}
      </Card>
    </section>
  );
}
