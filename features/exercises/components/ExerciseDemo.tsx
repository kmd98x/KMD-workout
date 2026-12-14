"use client";

import { Info, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { animFile, animationFor } from "../library/animations";
import { DEMO_CREDIT, demoFor } from "../library/demoArt";

/** Order the frames play in: start → middle → end → middle → start … */
const sequence = (n: number) => (n <= 1 ? [1] : [...Array.from({ length: n }, (_, i) => i + 1), ...Array.from({ length: n - 2 }, (_, i) => n - 1 - i)]);

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * How the exercise is done: a looping animation when there is one
 * (public/exercise-anim, made with tools/exercise-anim), otherwise the older
 * line drawings. Renders nothing if neither exists for this exercise.
 */
export function ExerciseDemo({ name }: { name: string }) {
  const anim = animationFor(name);
  if (anim) return <ExerciseAnimation id={anim} name={name} />;
  return <DrawingDemo name={name} />;
}

/** Looping video of the exercise: a realistic 3D woman in mauve sportswear on
 * the bordeaux background. Strong orange glow = muscles doing the most work, softer glow =
 * muscles that help. The tile has the video's own background colour, so the
 * video runs seamlessly into it. */
function ExerciseAnimation({ id, name }: { id: string; name: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [showInfo, setShowInfo] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (playing) v.play().catch(() => setPlaying(false));
    else v.pause();
  }, [playing, id]);

  return (
    <div className="relative mb-4 overflow-hidden rounded-card bg-[#301420]">
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Animatie pauzeren" : "Animatie afspelen"}
        className="relative block w-full"
      >
        <video
          key={id}
          ref={video}
          src={animFile(id, "mp4")}
          poster={animFile(id, "jpg")}
          aria-label={`Animatie van ${name}`}
          muted
          loop
          playsInline
          autoPlay={playing}
          preload="auto"
          className="mx-auto block aspect-square w-full max-w-66 [mask-image:radial-gradient(closest-side,#000_72%,transparent)]"
        />
        <span className="absolute right-3 bottom-3 flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-muted">
          {playing ? <Pause className="h-4 w-4" strokeWidth={2.2} /> : <Play className="h-4 w-4" strokeWidth={2.2} />}
        </span>
      </button>

      <button
        type="button"
        onClick={() => setShowInfo((v) => !v)}
        aria-label="Over deze animatie"
        aria-expanded={showInfo}
        className="absolute bottom-3 left-3 flex h-8 w-8 items-center justify-center rounded-full text-muted-2 hover:text-muted"
      >
        <Info className="h-4 w-4" strokeWidth={2} />
      </button>

      {showInfo && (
        <p className="absolute inset-x-3 bottom-13 rounded-[6px] bg-[#40202d] px-3.5 py-2.5 text-[12px] leading-snug text-muted shadow-lg">
          <span className="font-medium text-[#ff7a45]">Fel oranje</span>: deze spieren doen het meeste werk.{" "}
          <span className="font-medium text-[#d9906f]">Zacht oranje</span>: deze helpen mee. Tik op de animatie om te pauzeren.
        </p>
      )}
    </div>
  );
}

/** A short line-drawing animation of how the exercise is done. The credit
 * the drawings' license asks for sits behind the small (i) button, so the
 * picture stays clean. Renders nothing if there is no drawing for this
 * exercise. */
function DrawingDemo({ name }: { name: string }) {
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
        <p className="absolute inset-x-3 bottom-13 rounded-[6px] bg-[#40202d] px-3.5 py-2.5 text-[12px] leading-snug text-muted shadow-lg">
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
