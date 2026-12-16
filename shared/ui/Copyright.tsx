/** "© Martina Doekharan": a quiet line that says whose app this is
 * (login page, the bottom of home, the account sheet). */
export function Copyright({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center text-[11.5px] tracking-[0.02em] text-muted-2 opacity-60 ${className}`}>
      © Martina Doekharan
    </p>
  );
}
