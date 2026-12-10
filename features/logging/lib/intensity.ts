/** Cardio intensity values as stored on sessions (kept in English so
 * existing data keeps matching), with the Dutch labels shown in the UI. */
export const INTENSITIES = ["Easy (conversational)", "Moderate", "Hard"];

const LABEL: Record<string, { full: string; short: string }> = {
  "Easy (conversational)": { full: "Rustig (je kunt nog praten)", short: "Rustig" },
  Moderate: { full: "Gemiddeld", short: "Gemiddeld" },
  Hard: { full: "Zwaar", short: "Zwaar" },
};

export function intensityLabel(value: string | undefined, short = false): string {
  if (!value) return "";
  const l = LABEL[value];
  return l ? (short ? l.short : l.full) : value;
}
