/** "© Martina Doekharan": a quiet line that says whose app this is
 * (login page, the bottom of home, the account sheet), in Cormorant
 * Garamond capitals. */
export function Copyright({ className = "" }: { className?: string }) {
  return (
    <p
      className={`text-center font-display text-[13px] font-semibold tracking-[0.16em] text-muted-2 uppercase opacity-60 ${className}`}
    >
      © Martina Doekharan
    </p>
  );
}
