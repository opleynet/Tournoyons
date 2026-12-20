import { AppError } from '../errors';
import type { FederationClient, FederationData } from '../types';

export type FideParsed = Omit<FederationData, 'source' | 'source_url' | 'fetched_at'>;

const TITLES = [
  'Woman Grandmaster', 'Woman International Master', 'Woman FIDE Master', 'Woman Candidate Master',
  'Grandmaster', 'International Master', 'FIDE Master', 'Candidate Master',
];
const MAX_BYTES = 2_000_000;

const decode = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

const toText = (html: string) =>
  decode(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const num = (v: string | undefined) => (v && /^\d{3,4}$/.test(v) ? Number(v) : null);

/**
 * Lit la fiche publique ratings.fide.com. Deux dispositions de page sont reconnues (récente et ancienne).
 * Renvoie null si la page ne correspond pas à ce numéro FIDE : on n'enregistre jamais de données incertaines.
 */
export function parseFideProfile(html: string, id: string): FideParsed | null {
  const text = toText(html);
  if (!new RegExp(`(?<!\\d)${id}(?!\\d)`).test(text)) return null;

  const rawName =
    /class="profile-top-title"[^>]*>([^<]+)</i.exec(html)?.[1] ??
    /<h1[^>]*>([^<]+)</i.exec(html)?.[1] ??
    /<title>\s*([^<]+?)\s+FIDE\b/i.exec(html)?.[1];
  const name = rawName ? decode(rawName).trim() || null : null;

  let ratings: FideParsed['ratings'];
  if (/\bSTANDARD\b/.test(text)) {
    const r = (label: string) => num(new RegExp(`(\\d{3,4}|Not rated)\\s*(?:inactive\\s*)?${label}\\b`).exec(text)?.[1]);
    ratings = { standard: r('STANDARD'), rapid: r('RAPID'), blitz: r('BLITZ') };
  } else {
    const r = (label: string) => num(new RegExp(`\\b${label}\\s+(\\d{3,4}|Not rated)`).exec(text)?.[1]);
    ratings = { standard: r('std'), rapid: r('rapid'), blitz: r('blitz') };
  }
  if (!name && !ratings.standard && !ratings.rapid && !ratings.blitz) return null;

  const federation = /Federation:?\s+(.+?)\s+(?:FIDE ID|B-Year|Birth year|Sex|World Rank)/i.exec(text)?.[1]?.trim() ?? null;
  const by =
    /(?:B-Year|Birth year):?\s+(\d{4})/i.exec(text)?.[1] ?? new RegExp(`${id}\\s+(\\d{4})\\s+(?:Male|Female)`).exec(text)?.[1];
  let title: string | null = null;
  for (const m of text.matchAll(/(?:FIDE title:?|Male|Female)\s+(.{0,40})/gi)) {
    const t = TITLES.find((x) => m[1]!.toLowerCase().startsWith(x.toLowerCase()));
    if (t) { title = t; break; }
  }
  return { name, federation, title, birth_year: by ? Number(by) : null, ratings };
}

export function createFideClient(fetchFn: typeof fetch = fetch, now: () => Date = () => new Date()): FederationClient {
  return {
    async fetchFide(id: string) {
      // Seule une suite de chiffres est acceptée : l'adresse appelée ne peut pas être détournée.
      if (!/^\d{1,10}$/.test(id)) throw new AppError(400, 'INVALID_FIDE_ID', 'Numéro FIDE invalide');
      const url = `https://ratings.fide.com/profile/${id}`;
      let res: Response;
      try {
        res = await fetchFn(url, {
          redirect: 'manual',
          headers: { accept: 'text/html', 'user-agent': 'Tournoyons/1.0 (profil joueur)' },
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        throw new AppError(502, 'FIDE_UNAVAILABLE', 'Le site de la FIDE ne répond pas');
      }
      if (res.status === 404) throw new AppError(404, 'FIDE_NOT_FOUND', 'Aucune fiche FIDE avec ce numéro');
      if (res.status !== 200) throw new AppError(502, 'FIDE_UNAVAILABLE', 'Le site de la FIDE ne répond pas');
      const html = await res.text();
      const parsed = html.length <= MAX_BYTES ? parseFideProfile(html, id) : null;
      if (!parsed) throw new AppError(502, 'FIDE_UNREADABLE', 'La fiche FIDE n’a pas pu être lue');
      return { source: 'FIDE', source_url: url, fetched_at: now().toISOString(), ...parsed };
    },
  };
}
