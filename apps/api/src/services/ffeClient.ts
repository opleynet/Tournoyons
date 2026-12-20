import { AppError } from '../errors';
import { toText, MAX_BYTES } from './html';
import { normalizeDepartment } from '../data/franceGeo';
import type { FfeRecord } from '../types';

const BASE = 'https://www.echecs.asso.fr';

export interface FfeListRow {
  licence: string;
  name: string | null;
  affiliation: string | null;
  ffe_id: string | null;
  category: string | null;
  club: string | null;
  ratings: FfeRecord['ratings'];
  rating_status: FfeRecord['rating_status'];
}

const clean = (s: string | undefined) => {
  const v = (s ?? '').trim();
  return v || null;
};

/** « 1889 F » → { value: 1889, status: 'F' } ; case vide ou illisible → null. */
function rating(cell: string): { value: number | null; status: string | null } {
  const m = /^(\d{3,4})\s*([A-Za-z])?$/.exec(cell);
  return m ? { value: Number(m[1]), status: m[2] ?? null } : { value: null, status: null };
}

/**
 * Lit la liste de résultats d'une recherche de joueur FFE (colonnes : NrFFE, Nom, Af., Info, Elo, Rapide, Blitz, Cat, M., Club).
 * Ne retient que la ligne dont le numéro FFE est exactement la licence demandée.
 */
export function parseFfeList(html: string, licence: string): FfeListRow | null {
  for (const tr of html.matchAll(/<tr[^>]*class="?liste_(?:clair|fonce)"?[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const row = tr[1]!;
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => c[1]!);
    if (cells.length < 10) continue;
    const text = cells.map((c) => toText(c));
    if (text[0]!.toUpperCase() !== licence.toUpperCase()) continue;
    const std = rating(text[4]!), rap = rating(text[5]!), blz = rating(text[6]!);
    return {
      licence: text[0]!.toUpperCase(),
      name: clean(text[1]),
      affiliation: clean(text[2]),
      ffe_id: /FicheJoueur\.aspx\?Id=(\d+)/i.exec(cells[3]!)?.[1] ?? null,
      category: clean(text[7]),
      club: clean(text[9]),
      ratings: { standard: std.value, rapid: rap.value, blitz: blz.value },
      rating_status: { standard: std.status, rapid: rap.status, blitz: blz.status },
    };
  }
  return null;
}

/** Fiche individuelle FFE : on n'y cherche que le lien vers la fiche FIDE (zéros initiaux retirés). */
export function parseFfeCard(html: string): { fide_id: string | null } {
  const m = /ratings\.fide\.com\/profile\/(\d+)/i.exec(html);
  return { fide_id: m ? m[1]!.replace(/^0+(?=\d)/, '') : null };
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Annuaire des clubs FFE (colonnes : Dep., Commune, Club, …) : département et commune du club au nom EXACT demandé.
 * Si le même nom existe dans plusieurs départements, on ne devine pas : null.
 */
export function parseFfeClubs(html: string, clubName: string): { department: string; city: string } | null {
  const wanted = fold(clubName);
  if (!wanted) return null;
  const found = new Map<string, string>();
  for (const tr of html.matchAll(/<tr[^>]*class="?liste_(?:clair|fonce)"?[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1]!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => toText(c[1]!));
    if (cells.length < 3 || fold(cells[2]!) !== wanted) continue;
    const dep = normalizeDepartment(cells[0]);
    if (dep) found.set(dep, cells[1]!);
    else return null;
  }
  if (found.size !== 1) return null;
  const [department, city] = [...found.entries()][0]!;
  return { department, city };
}

export function createFfeClient(fetchFn: typeof fetch = fetch) {
  const headers = { 'user-agent': 'Tournoyons/1.0 (profil joueur)' };
  const unavailable = () => new AppError(502, 'FFE_UNAVAILABLE', 'Le site de la FFE ne répond pas');
  const unreadable = () => new AppError(502, 'FFE_UNREADABLE', 'La fiche FFE n’a pas pu être lue');

  return {
    async fetchFfe(licence: string): Promise<{ record: FfeRecord; fide_id: string | null }> {
      // Lettres et chiffres seulement : rien ne peut s'ajouter à la requête envoyée à la FFE.
      if (!/^[A-Za-z0-9]{4,12}$/.test(licence)) throw new AppError(400, 'INVALID_FFE_LICENCE', 'Licence FFE invalide');
      let res: Response;
      try {
        res = await fetchFn(`${BASE}/ListeJoueurs.aspx?Action=FFE`, {
          method: 'POST',
          redirect: 'manual',
          headers: { ...headers, 'content-type': 'application/x-www-form-urlencoded', accept: 'text/html' },
          body: `JoueurNom=${licence}`,
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        throw unavailable();
      }
      if (res.status !== 200) throw unavailable();
      const html = await res.text();
      if (html.length > MAX_BYTES || !/liste_titre/i.test(html)) throw unreadable();
      const row = parseFfeList(html, licence);
      if (!row) throw new AppError(404, 'FFE_NOT_FOUND', 'Aucune licence FFE avec ce numéro');

      let fide_id: string | null = null;
      if (row.ffe_id) {
        try {
          const card = await fetchFn(`${BASE}/FicheJoueur.aspx?Id=${row.ffe_id}`, { redirect: 'manual', headers: { ...headers, accept: 'text/html' }, signal: AbortSignal.timeout(5000) });
          if (card.status === 200) fide_id = parseFfeCard(await card.text()).fide_id;
        } catch {
          /* la ligne de liste suffit : on garde les classements, sans le lien FIDE */
        }
      }
      let place: { department: string; city: string } | null = null;
      if (row.club) {
        try {
          const res = await fetchFn(`${BASE}/ListeClubs.aspx?Action=CLUB`, {
            method: 'POST',
            redirect: 'manual',
            headers: { ...headers, 'content-type': 'application/x-www-form-urlencoded', accept: 'text/html' },
            body: `ClubNom=${encodeURIComponent(row.club)}`,
            signal: AbortSignal.timeout(5000),
          });
          if (res.status === 200) {
            const clubsHtml = await res.text();
            if (clubsHtml.length <= MAX_BYTES) place = parseFfeClubs(clubsHtml, row.club);
          }
        } catch {
          /* la localisation du club est facultative */
        }
      }
      const { ffe_id, ...rest } = row;
      return {
        fide_id,
        record: {
          source: 'FFE',
          source_url: ffe_id ? `${BASE}/FicheJoueur.aspx?Id=${ffe_id}` : `${BASE}/Joueurs.aspx`,
          ...rest,
          club_department: place?.department ?? null,
          club_city: place?.city ?? null,
        },
      };
    },
  };
}
