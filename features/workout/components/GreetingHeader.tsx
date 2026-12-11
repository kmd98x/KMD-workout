import { greeting } from "@/shared/lib/date";
import { Skeleton } from "@/shared/ui/Skeleton";
import { MonthOverview } from "./MonthOverview";

export function GreetingHeader({
  sessionsThisWeek,
}: {
  sessionsThisWeek: number | undefined;
}) {
  const sub =
    sessionsThisWeek === undefined
      ? undefined
      : sessionsThisWeek === 0
        ? "Nog geen trainingen deze week — en dat is oké."
        : sessionsThisWeek === 1
          ? "1 training deze week. Mooi begin."
          : `${sessionsThisWeek} trainingen deze week. Goed bezig.`;

  return (
    <div className="rounded-card bg-surface px-5 pt-6.5 pb-5">
      <h2 className="text-[20px] font-medium tracking-tight">{greeting()}.</h2>
      {sub === undefined ? (
        <Skeleton className="mt-1.5 h-4 w-40" />
      ) : (
        <p className="mt-1.5 text-[14px] text-muted">{sub}</p>
      )}
      <MonthOverview />
    </div>
  );
}
