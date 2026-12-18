import { formatDuration } from "@/shared/lib/date";

const clock = (ts: number) => {
  const d = new Date(ts);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/**
 * Warm-up and training side by side, after a workout: one thin bar split
 * where the warm-up ended, and under it each part with its length and its
 * clock times ("18:05–18:14").
 */
export function TimeSplit({
  startTs,
  durationSec,
  warmupSec,
  className = "",
}: {
  startTs: number;
  durationSec: number;
  warmupSec: number;
  className?: string;
}) {
  const trainingSec = durationSec - warmupSec;
  const splitTs = startTs + warmupSec * 1000;
  const endTs = startTs + durationSec * 1000;
  // Keep both parts visible on the bar, however short one of them was.
  const share = Math.min(92, Math.max(8, (warmupSec / durationSec) * 100));

  return (
    <section aria-label="Tijd" className={`rounded-card bg-surface px-4 pt-4 pb-3.5 ${className}`}>
      <div aria-hidden="true" className="mb-3.5 flex h-1.5 gap-0.75">
        <span className="rounded-full bg-muted-2/55" style={{ width: `${share}%` }} />
        <span className="flex-1 rounded-full bg-beige" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Part label="Warming-up" value={formatDuration(warmupSec)} from={startTs} to={splitTs} />
        <Part label="Training" value={formatDuration(trainingSec)} from={splitTs} to={endTs} end />
      </div>
    </section>
  );
}

function Part({
  label,
  value,
  from,
  to,
  end = false,
}: {
  label: string;
  value: string;
  from: number;
  to: number;
  end?: boolean;
}) {
  return (
    <div className={end ? "text-right" : ""}>
      <div className="text-[12.5px] text-muted">{label}</div>
      <div className="mt-0.5 text-[19px] font-semibold tracking-tight tabular-nums">{value}</div>
      <div className="mt-0.5 text-[12px] text-muted-2 tabular-nums">
        {clock(from)}–{clock(to)}
      </div>
    </div>
  );
}
