"use client";

import { Info, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { DEMO_CREDIT, demoFor } from "../library/demoArt";

/** Order the frames play in: start → middle → end → middle → start … */
const sequence = (n: number) => (n <= 1 ? [1] : [...Array.from({ length: n }, (_, i) => i + 1), ...Array.from({ length: n - 2 }, (_, i) => n - 1 - i)]);

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** A short line-drawing animation of how the exercise is done. The credit
 * the drawings' license asks for sits behind the small (i) button, so the
 * picture stays clean. Renders nothing if there is no drawing for this
 * exercise. */
export function ExerciseDemo({ name }: { name: string }) {
  const demo = demoFor(name);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [showCredit, setShowCredit] = useState(false);

  const order = demo ? sequence(demo.frames) : [1];
  useEffect(() => {
    if (!demo || !playing || order.length < 2) return;
    const t = setInterval(() => setStep((s) => (s + 1) % order.length), 700);
    return () => clearInterval(t);
  }, [demo, playing, order.length]);

  if (!demo) return null;
  const frame = order[step % order.length];

  return (
    <div className="relative mb-4 overflow-hidden rounded-card bg-surface">
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Animatie pauzeren" : "Animatie afspelen"}
        className="relative block w-full py-2"
      >
        <div className="relative mx-auto aspect-square w-full max-w-64">
          {Array.from({ length: demo.frames }, (_, i) => (
            // Every frame stays loaded; only the current one is visible, so
            // the animation never flickers while a frame is downloading.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={`/exercise-art/${demo.slug}/${i + 1}.svg`}
              alt={i === 0 ? `Tekening van ${name}` : ""}
              aria-hidden={i !== 0}
              className={`absolute inset-0 h-full w-full p-3 ${frame === i + 1 ? "opacity-100" : "opacity-0"}`}
            />
          ))}
        </div>
        <span className="absolute right-3 bottom-3 flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-muted">
          {playing ? <Pause className="h-4 w-4" strokeWidth={2.2} /> : <Play className="h-4 w-4" strokeWidth={2.2} />}
        </span>
      </button>

      <button
        type="button"
        onClick={() => setShowCredit((v) => !v)}
        aria-label="Over deze tekening"
        aria-expanded={showCredit}
        className="absolute bottom-3 left-3 flex h-8 w-8 items-center justify-center rounded-full text-muted-2 hover:text-muted"
      >
        <Info className="h-4 w-4" strokeWidth={2} />
      </button>

      {showCredit && (
        <p className="absolute inset-x-3 bottom-13 rounded-[6px] bg-surface-2 px-3.5 py-2.5 text-[12px] leading-snug text-muted shadow-lg">
          {DEMO_CREDIT.text}.{" "}
          <a href={DEMO_CREDIT.licenseUrl} target="_blank" rel="noreferrer" className="underline">
            {DEMO_CREDIT.license}
          </a>
          , lijnen opnieuw getekend in één dikte.
        </p>
      )}
    </div>
  );
}
