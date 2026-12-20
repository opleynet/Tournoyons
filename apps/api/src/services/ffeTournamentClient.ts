import { AppError } from '../errors';
import { MAX_BYTES } from './html';
import {
  parseTournamentCard, parseTournamentList, type Level, type TournamentCard, type TournamentListRow,
} from './ffeTournamentParsers';

const BASE = 'https://www.echecs.asso.fr';
const MAX_PAGES = 30;
const PAGER = 'ctl00$ContentPlaceHolderMain$PagerHeader';

export function createFfeTournamentClient(fetchFn: typeof fetch = fetch) {
  async function get(url: string, init: RequestInit = {}): Promise<string> {
    let res: Response;
    try {
      res = await fetchFn(url, {
        ...init,
        redirect: 'manual',
        headers: { accept: 'text/html', 'user-agent': 'Tournoyons/1.0 (annonces de tournois)', ...(init.headers as Record<string, string>) },
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new AppError(502, 'FFE_UNAVAILABLE', 'Le site de la FFE ne répond pas');
    }
    if (res.status === 404) return '';
    if (res.status !== 200) throw new AppError(502, 'FFE_UNAVAILABLE', 'Le site de la FFE ne répond pas');
    const text = await res.text();
    if (text.length > MAX_BYTES) throw new AppError(502, 'FFE_UNREADABLE', 'La page FFE n’a pas pu être lue');
    return text;
  }

  return {
    /** Toutes les annonces d'un niveau (1 lente, 2 « 1 h K.O. », 3 rapide, 4 blitz), page après page. */
    async fetchList(level: Level, now: Date = new Date()): Promise<TournamentListRow[]> {
      if (![1, 2, 3, 4].includes(level)) throw new AppError(400, 'INVALID_LEVEL', 'Niveau inconnu');
      const url = `${BASE}/ListeTournois.aspx?Action=ANNONCE&Level=${level}`;
      const html = await get(url);
      if (!/liste_titre|liste_(?:clair|fonce)/i.test(html) && !/PagerHeader/.test(html)) {
        throw new AppError(502, 'FFE_UNREADABLE', 'La liste FFE n’a pas pu être lue');
      }
      let page = parseTournamentList(html, now);
      const seen = new Map<string, TournamentListRow>(page.rows.map((r) => [r.ref, r]));
      for (let current = 1; current < MAX_PAGES; current++) {
        const next = page.pages.includes(current + 1) ? String(current + 1) : page.hasNextBlock ? 'd' : null;
        if (!next) break;
        const body = new URLSearchParams({ ...page.form, __EVENTTARGET: PAGER, __EVENTARGUMENT: next });
        const res = await get(url, { method: 'POST', body, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
        page = parseTournamentList(res, now);
        const fresh = page.rows.filter((r) => !seen.has(r.ref));
        if (!fresh.length) break;
        for (const r of fresh) seen.set(r.ref, r);
      }
      return [...seen.values()];
    },

    /** Fiche d'un tournoi ; null si elle n'existe pas ou n'est pas lisible. */
    async fetchCard(ref: string): Promise<TournamentCard | null> {
      if (!/^\d{1,9}$/.test(ref)) throw new AppError(400, 'INVALID_REF', 'Numéro de tournoi invalide');
      const html = await get(`${BASE}/FicheTournoi.aspx?Ref=${ref}`);
      return html ? parseTournamentCard(html) : null;
    },
  };
}
export type FfeTournamentClient = ReturnType<typeof createFfeTournamentClient>;
