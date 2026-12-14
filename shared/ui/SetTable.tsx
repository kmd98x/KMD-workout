import { formatSec } from "@/shared/lib/date";

/** Read-only set table: target sets (routine detail) or logged sets
 * (session detail) — same rendering either way, just weight/reps (or
 * weight/time for an exercise done on time) or minutes per row. */
export function SetTable({
  sets,
  cardio,
}: {
  sets: { weight?: string; reps?: string; sec?: string; min?: string; warmup?: boolean }[];
  cardio: boolean;
}) {
  // Done on time when the sets have seconds and no repetitions.
  const timed = !cardio && sets.some((s) => s.sec) && !sets.some((s) => s.reps);
  const cols = cardio ? "grid-cols-[52px_1fr]" : "grid-cols-[52px_1fr_1fr]";

  // Working sets are numbered on their own — warm-ups don't take a number,
  // so the first real set always starts at 1 regardless of how many
  // warm-ups come before it (matches SetBlock's numbering while editing).
  let workingCount = 0;
  const workingSetNumber = sets.map((s) => (s.warmup ? null : ++workingCount));

  return (
    <div>
      <div
        className={`mb-1.5 grid ${cols} px-1.5 text-[11.5px] font-medium text-muted-2`}
      >
        <span>Set</span>
        <span>{cardio ? "Minuten" : "kg"}</span>
        {!cardio && <span>{timed ? "Tijd" : "Reps"}</span>}
      </div>
      {sets.map((s, i) => (
        <div
          key={i}
          className={`grid ${cols} items-center rounded-[6px] px-1.5 py-3.5 text-base ${
            i % 2 === 1 ? "bg-surface" : ""
          } ${s.warmup ? "opacity-60" : ""}`}
        >
          <span className={`font-semibold ${s.warmup ? "text-orange" : "text-ink"}`}>
            {s.warmup ? "W" : workingSetNumber[i]}
          </span>
          {cardio ? (
            <span className="text-muted">{s.min || "–"}</span>
          ) : (
            <>
              <span className="text-muted">{s.weight || "–"}</span>
              <span className="text-muted">{s.sec ? formatSec(s.sec) : s.reps || "–"}</span>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
