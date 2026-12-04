/** The pages to offer: the first, the last and the neighbours of the current one; null marks a gap. 0-based. */
export function pageItems(current: number, total: number): (number | null)[] {
  const wanted = [0, current - 1, current, current + 1, total - 1];
  const pages = [...new Set(wanted.filter((p) => p >= 0 && p < total))].sort((a, b) => a - b);
  return pages.flatMap((p, i) => (i > 0 && p - pages[i - 1] > 1 ? [null, p] : [p]));
}
