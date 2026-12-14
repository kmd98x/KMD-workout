"use client";

import { useId, useState, type CSSProperties } from "react";

/** Curly gold ribbons (drawn for this app): a few shapes, each a thin
 * streamer that twists while it falls. */
const RIBBONS = [
  "M2 2 C 14 10, -6 20, 6 30 S 18 46, 4 58",
  "M4 2 C 20 6, 20 22, 6 22 C -4 22, -2 10, 8 12 C 18 14, 16 34, 4 44",
  "M2 2 C 10 12, 2 18, 10 26 C 18 34, 6 40, 12 50 C 16 56, 10 62, 14 68",
  "M6 2 C -2 12, 16 16, 8 26 C 0 36, 18 40, 10 52",
  "M2 6 C 8 -2, 22 4, 14 12 C 6 20, 20 26, 26 20",
];

type Ribbon = { kind: "ribbon"; shape: number; scale: number };
type Flake = { kind: "flake"; w: number; h: number; round: boolean; blur: boolean };
type Piece = (Ribbon | Flake) & {
  left: number;
  x: number;
  y: number;
  r: number;
  t: number;
  d: number;
  sway: number;
};

function makePieces(ribbons: number, flakes: number): Piece[] {
  const common = () => ({
    left: 4 + Math.random() * 92,
    x: (Math.random() - 0.5) * 90,
    y: 300 + Math.random() * 320,
    r: (Math.random() - 0.5) * 540,
    t: 2.4 + Math.random() * 1.4,
    d: Math.random() * 0.5,
    sway: 0.9 + Math.random() * 0.8,
  });
  const out: Piece[] = [];
  for (let i = 0; i < ribbons; i++) {
    out.push({ kind: "ribbon", shape: i % RIBBONS.length, scale: 0.7 + Math.random() * 0.6, ...common() });
  }
  for (let i = 0; i < flakes; i++) {
    const round = Math.random() < 0.35;
    const w = round ? 3 + Math.random() * 3 : 2.5 + Math.random() * 2.5;
    out.push({
      kind: "flake",
      w,
      h: round ? w : w * (2 + Math.random()),
      round,
      blur: Math.random() < 0.3,
      ...common(),
    });
  }
  return out;
}

/**
 * A short burst of gold confetti over the top of the screen (a new record):
 * curly metallic ribbons and small gold flakes, some softly out of focus.
 * Mount it again (new key) for a new burst. Hidden when the phone asks for
 * less motion.
 */
export function Confetti({ ribbons = 16, flakes = 44 }: { ribbons?: number; flakes?: number }) {
  const [pieces] = useState(() => makePieces(ribbons, flakes));
  const gradId = useId();
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[199] h-[80dvh] overflow-hidden">
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6e2a6" />
            <stop offset="0.4" stopColor="#d9b25e" />
            <stop offset="0.7" stopColor="#b98a3c" />
            <stop offset="1" stopColor="#efd28a" />
          </linearGradient>
        </defs>
      </svg>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={
            {
              left: `${p.left}%`,
              "--confetti-x": `${p.x}px`,
              "--confetti-y": `${p.y}px`,
              "--confetti-r": `${p.r}deg`,
              "--confetti-t": `${p.t}s`,
              "--confetti-d": `${p.d}s`,
              "--confetti-sway": `${p.sway}s`,
            } as CSSProperties
          }
        >
          <span className="confetti-sway block">
            {p.kind === "ribbon" ? (
              <svg
                width={28 * p.scale}
                height={70 * p.scale}
                viewBox="-4 -4 32 76"
                fill="none"
                className="block"
              >
                <path
                  d={RIBBONS[p.shape]}
                  stroke={`url(#${gradId})`}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <span
                className="block"
                style={{
                  width: p.w,
                  height: p.h,
                  borderRadius: p.round ? 9999 : 1,
                  background: "linear-gradient(135deg, #f6e2a6, #d9b25e 45%, #b98a3c 75%, #efd28a)",
                  filter: p.blur ? "blur(1.6px)" : undefined,
                  opacity: p.blur ? 0.75 : 1,
                }}
              />
            )}
          </span>
        </span>
      ))}
    </div>
  );
}
