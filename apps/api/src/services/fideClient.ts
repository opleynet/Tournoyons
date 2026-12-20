import { AppError } from '../errors';
import { decode, toText, MAX_BYTES } from './html';
import type { FideRecord } from '../types';

export type FideParsed = Omit<FideRecord, 'source' | 'source_url'>;

const TITLES = [
  'Woman Grandmaster', 'Woman International Master', 'Woman FIDE Master', 'Woman Candidate Master',
  'Grandmaster', 'International Master', 'FIDE Master', 'Candidate Master',
];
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

export function createFideClient(fetchFn: typeof fetch = fetch) {
  return {
    async fetchFide(rawId: string): Promise<FideRecord> {
      // Seule une suite de chiffres est acceptée : l'adresse appelée ne peut pas être détournée.
      if (!/^\d{1,10}$/.test(rawId)) throw new AppError(400, 'INVALID_FIDE_ID', 'Numéro FIDE invalide');
      const id = rawId.replace(/^0+(?=\d)/, ''); // les liens de la FFE donnent des zéros initiaux
      const url = `https://ratings.fide.com/profile/${id}`;
      let res: Response;
      try {
        res = await fetchFn(url, {
          redirect: 'manual',
          headers: {
            accept: 'text/html,application/xhtml+xml',
            'accept-language': 'en,fr;q=0.8',
            // La FIDE renvoie une page vide aux clients qui ne se présentent pas comme un navigateur.
            'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 Tournoyons/1.0',
          },
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        throw new AppError(502, 'FIDE_UNAVAILABLE', 'Le site de la FIDE ne répond pas');
      }
      if (res.status === 404) throw new AppError(404, 'FIDE_NOT_FOUND', 'Aucune fiche FIDE avec ce numéro');
      if (res.status !== 200) throw new AppError(502, 'FIDE_UNAVAILABLE', 'Le site de la FIDE ne répond pas');
      const html = await res.text();
      const parsed = html.length <= MAX_BYTES ? parseFideProfile(html, id) : null;
      if (!parsed) {
        // Diagnostic court (titre de la page reçue) : aide à comprendre un changement de page ou un blocage.
        const title = decode(/<title>\s*([^<]{0,80})/i.exec(html)?.[1] ?? '').trim();
        throw new AppError(502, 'FIDE_UNREADABLE', `La fiche FIDE n’a pas pu être lue (reçu : ${html.length} octets, titre « ${title} »)`);
      }
      return { source: 'FIDE', source_url: url, ...parsed };
    },
  };
}
