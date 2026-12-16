/** "© 2026 Martina Doekharan": a quiet line that says whose app this is
 * (login page, the bottom of home, the account sheet). */
export function Copyright({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center text-[11.5px] tracking-[0.02em] text-muted-2 ${className}`}>
      © 2026 Martina Doekharan
    </p>
  );
}
