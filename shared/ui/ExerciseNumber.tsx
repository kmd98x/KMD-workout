/** The number in a small square in front of an exercise name ("W" for a
 * warm-up-only exercise, in the warm-up colour of the set rows). */
export function ExerciseNumber({ number }: { number: number | null }) {
  return (
    <span
      aria-label={number === null ? "Warming-up" : `Oefening ${number}`}
      className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-[6px] bg-surface-2 text-[15px] tabular-nums"
    >
      {number === null ? (
        <span className="font-semibold text-orange opacity-70">W</span>
      ) : (
        <span className="font-medium text-ink">{number}</span>
      )}
    </span>
  );
}
