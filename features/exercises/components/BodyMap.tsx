import { useId } from "react";
import {
  FEMALE_BACK,
  FEMALE_BACK_OUTLINE,
  FEMALE_BACK_VIEWBOX,
  FEMALE_FRONT,
  FEMALE_FRONT_OUTLINE,
  FEMALE_FRONT_VIEWBOX,
  type BodyPart,
} from "../library/femaleBody";
import { FigureHead, OUTLINE_CLIP } from "./FigureHead";

type BodyMapProps = (
  | { mode: "roles"; primary: string[]; secondary: string[] }
  | { mode: "load"; load: Record<string, number> }
) & { size?: "sm" | "md"; labels?: boolean };

/** App muscle id → the shapes it lights up on the front and back views. */
const SHAPES: Record<string, { front?: string[]; back?: string[] }> = {
  chest: { front: ["chest"] },
  shoulders_front: { front: ["deltoids"] },
  shoulders_side: { front: ["deltoids"], back: ["deltoids"] },
  shoulders_rear: { back: ["deltoids"] },
  biceps: { front: ["biceps"] },
  triceps: { front: ["triceps"], back: ["triceps"] },
  forearms: { front: ["forearm"], back: ["forearm"] },
  traps: { front: ["trapezius"], back: ["trapezius"] },
  lats: { back: ["upper-back"] },
  upper_back: { back: ["upper-back"] },
  lower_back: { back: ["lower-back"] },
  abs: { front: ["abs"] },
  obliques: { front: ["obliques"] },
  glutes: { back: ["gluteal"] },
  abductors: { back: ["gluteal"] },
  adductors: { front: ["adductors"], back: ["adductors"] },
  quadriceps: { front: ["quadriceps"] },
  hamstrings: { back: ["hamstring"] },
  calves: { front: ["calves"], back: ["calves"] },
};

const BASE = "color-mix(in srgb, var(--color-ink) 7%, transparent)";
const PRIMARY = "var(--color-muscle)";
const SECONDARY = "color-mix(in srgb, var(--color-muscle) 45%, transparent)";
const LINE = "color-mix(in srgb, var(--color-ink) 28%, transparent)";
const HAIR = "color-mix(in srgb, var(--color-ink) 16%, transparent)";

/** Fill per shape (slug) for one side of the body. */
function fills(props: BodyMapProps, side: "front" | "back"): Map<string, string> {
  const out = new Map<string, string>();
  if (props.mode === "roles") {
    for (const id of props.secondary) for (const slug of SHAPES[id]?.[side] ?? []) out.set(slug, SECONDARY);
    for (const id of props.primary) for (const slug of SHAPES[id]?.[side] ?? []) out.set(slug, PRIMARY);
  } else {
    const level = new Map<string, number>();
    for (const [id, v] of Object.entries(props.load)) {
      for (const slug of SHAPES[id]?.[side] ?? []) level.set(slug, Math.max(level.get(slug) ?? 0, v));
    }
    for (const [slug, v] of level) {
      if (v > 0) out.set(slug, `color-mix(in srgb, var(--color-muscle) ${Math.round(25 + 75 * Math.min(1, v))}%, transparent)`);
    }
  }
  return out;
}

function Figure({
  parts,
  outline,
  viewBox,
  fill,
  label,
  className,
  side,
}: {
  parts: BodyPart[];
  outline: string;
  viewBox: string;
  fill: Map<string, string>;
  label: string;
  className: string;
  side: "front" | "back";
}) {
  const clipId = useId();
  return (
    <svg viewBox={viewBox} className={className} role="img" aria-label={label}>
      <defs>
        <clipPath id={clipId}>
          <path clipRule="evenodd" d={OUTLINE_CLIP[side]} />
        </clipPath>
      </defs>
      <path
        d={outline}
        clipPath={`url(#${clipId})`}
        fill="none"
        stroke={LINE}
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
      />
      {parts
        .filter((p) => p.slug !== "head")
        .map((p, i) =>
          p.d.map((d, j) => <path key={`${p.slug}-${i}-${j}`} d={d} fill={fill.get(p.slug) ?? BASE} />)
        )}
      <FigureHead side={side} skin={BASE} hair={HAIR} stroke={LINE} strokeWidth={2} nonScaling />
    </svg>
  );
}

/**
 * Front and back view of a female body with the worked muscles lit up:
 * "roles" mode for one exercise (main muscle bright blue, helping muscles
 * darker blue), "load" mode for a heat map (more sets = brighter).
 */
export function BodyMap(props: BodyMapProps) {
  const size = props.size ?? "md";
  const cls = size === "sm" ? "block h-37 w-18.5" : "block h-60 w-30";
  const front = fills(props, "front");
  const back = fills(props, "back");
  const showLabels = props.labels ?? true;
  const lit = (m: Map<string, string>) => [...m.keys()].join(", ") || "geen";

  return (
    <div className={`flex justify-center ${size === "sm" ? "gap-1" : "my-2 gap-6"}`}>
      <div className="text-center">
        <Figure
          parts={FEMALE_FRONT}
          outline={FEMALE_FRONT_OUTLINE}
          viewBox={FEMALE_FRONT_VIEWBOX}
          fill={front}
          label={`Voorkant, gemarkeerd: ${lit(front)}`}
          className={cls}
          side="front"
        />
        {showLabels && <div className="mt-1 text-[11px] font-medium text-muted">voor</div>}
      </div>
      <div className="text-center">
        <Figure
          parts={FEMALE_BACK}
          outline={FEMALE_BACK_OUTLINE}
          viewBox={FEMALE_BACK_VIEWBOX}
          fill={back}
          label={`Achterkant, gemarkeerd: ${lit(back)}`}
          className={cls}
          side="back"
        />
        {showLabels && <div className="mt-1 text-[11px] font-medium text-muted">achter</div>}
      </div>
    </div>
  );
}
