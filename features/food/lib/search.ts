/**
 * Finding products and recipes by name. Every word you type has to appear
 * somewhere in the name, in any order and also inside a longer word, so
 * "jumbo tijger" finds "Jumbo Boerentijger". Capitals and accents don't
 * matter ("creme" finds "Crème fraîche").
 */

/** Lowercase and without accents. */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** The words of a search, folded. Empty for an empty search. */
export function searchWords(query: string): string[] {
  return fold(query).split(/\s+/).filter(Boolean);
}

/**
 * The items whose name holds every word of `query`, best first:
 * names that start with what you typed, then names where each word starts
 * a word, then the rest. Within each group the original order stays.
 * An empty search returns all items.
 */
export function searchByName<T>(
  items: readonly T[],
  name: (item: T) => string,
  query: string,
): T[] {
  const words = searchWords(query);
  if (words.length === 0) return [...items];
  const whole = words.join(" ");
  const ranked: { item: T; rank: number; i: number }[] = [];
  items.forEach((item, i) => {
    const n = fold(name(item));
    if (!words.every((w) => n.includes(w))) return;
    const starts = n.split(/[^\p{L}\p{N}]+/u);
    const rank = n.startsWith(whole)
      ? 0
      : words.every((w) => starts.some((s) => s.startsWith(w)))
        ? 1
        : 2;
    ranked.push({ item, rank, i });
  });
  return ranked.sort((a, b) => a.rank - b.rank || a.i - b.i).map((r) => r.item);
}
