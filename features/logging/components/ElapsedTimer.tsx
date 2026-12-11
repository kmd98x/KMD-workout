"use client";

import { useEffect, useState } from "react";
import { formatDuration } from "@/shared/lib/date";

export function ElapsedTimer({
  startTs,
  className = "-mt-1 mb-4 text-center",
  plain = false,
}: {
  startTs: number;
  className?: string;
  /** Just the running time as text, without the pill around it. */
  plain?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className={className}>
      <span
        className={
          plain
            ? "tabular-nums"
            : "rounded-[6px] bg-surface-2 px-4 py-1.5 text-[13px] font-semibold tabular-nums text-beige"
        }
      >
        {formatDuration((now - startTs) / 1000)}
        {plain && " bezig"}
      </span>
    </div>
  );
}
