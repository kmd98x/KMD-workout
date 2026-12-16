/** "© Martina Doekharan": a quiet line that says whose app this is
 * (login page and the account sheet, next to logging out), in Alegreya Sans
 * SC, the small-caps letter Martina knew from the December 11 design. */
export function Copyright({ className = "" }: { className?: string }) {
  return (
    <p
      className={`text-center font-display text-[13px] font-medium tracking-[0.08em] text-muted-2 opacity-60 ${className}`}
    >
      © Martina Doekharan
    </p>
  );
}
