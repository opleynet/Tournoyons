export type PageItem = number | '…';

/** Pages à afficher : première, dernière, voisines de la page courante ; un trou d'une seule page est rempli. */
export function pageItems(page: number, pages: number): PageItem[] {
  const last = Math.max(1, Math.floor(pages) || 1);
  const cur = Math.min(Math.max(1, Math.floor(page) || 1), last);
  const keep = new Set<number>([1, last]);
  const span = cur <= 3 ? [1, 2, 3, 4, 5] : cur >= last - 2 ? [last - 4, last - 3, last - 2, last - 1, last] : [cur - 2, cur - 1, cur, cur + 1, cur + 2];
  for (const n of span) if (n >= 1 && n <= last) keep.add(n);
  const sorted = [...keep].sort((a, b) => a - b);
  const out: PageItem[] = [];
  sorted.forEach((n, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined && n - prev === 2) out.push(prev + 1);
    else if (prev !== undefined && n - prev > 2) out.push('…');
    out.push(n);
  });
  return out;
}
