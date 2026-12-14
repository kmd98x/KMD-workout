"use client";

import { useState, type CSSProperties } from "react";

const COLORS = ["#e2c48e", "#d6b67e", "#d9c5b2", "#e6dad0", "#c9a2a8"];

type Piece = { left: number; x: number; y: number; r: number; t: number; d: number; w: number; h: number; round: boolean; color: string };

function makePieces(count: number): Piece[] {
  return Array.from({ length: count }, (_, i) => {
    const round = i % 4 === 0;
    const w = round ? 6 : 4 + Math.random() * 4;
    return {
      left: 8 + Math.random() * 84,
      x: (Math.random() - 0.5) * 120,
      y: 240 + Math.random() * 260,
      r: (Math.random() - 0.5) * 900,
      t: 1.6 + Math.random() * 1.1,
      d: Math.random() * 0.35,
      w,
      h: round ? 6 : w * (1.6 + Math.random()),
      round,
      color: COLORS[i % COLORS.length],
    };
  });
}

/**
 * A short, soft burst of confetti over the top of the screen (a new record).
 * Mount it again (new key) for a new burst. Hidden when the phone asks for
 * less motion.
 */
export function Confetti({ count = 42 }: { count?: number }) {
  const [pieces] = useState(() => makePieces(count));
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[199] h-[70dvh] overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              height: p.h,
              borderRadius: p.round ? "9999px" : "1px",
              background: p.color,
              "--confetti-x": `${p.x}px`,
              "--confetti-y": `${p.y}px`,
              "--confetti-r": `${p.r}deg`,
              "--confetti-t": `${p.t}s`,
              "--confetti-d": `${p.d}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
