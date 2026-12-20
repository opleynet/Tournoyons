import { CADENCES, type SearchFilters, type Cadence } from '../types';

export const EMPTY_FILTERS: SearchFilters = { q: '', country: '', region: '', department: '', from: '', to: '', cadence: '', page: 1 };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Premier et dernier jour du mois de `today` (AAAA-MM-JJ). */
export function monthBounds(today: string): { from: string; to: string } {
  const [y, m] = today.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` };
}

/** `today` : sans `from` ni `to` dans l'adresse, la recherche porte sur le mois en cours. */
export function parseFilters(p: URLSearchParams, today = ''): SearchFilters {
  const cadence = p.get('cadence') ?? '';
  const page = Number.parseInt(p.get('page') ?? '1', 10);
  const date = (k: string) => (DATE.test(p.get(k) ?? '') ? (p.get(k) as string) : '');
  const country = (p.get('country') ?? '').trim().toUpperCase().slice(0, 2);
  const region = country === 'FR' && /^\d{2}$/.test(p.get('region') ?? '') ? (p.get('region') as string) : '';
  const department = country === 'FR' && /^(\d{2,3}|2[abAB])$/.test(p.get('department') ?? '') ? (p.get('department') as string).toUpperCase() : '';
  const noDates = !!today && !p.has('from') && !p.has('to');
  const month = today ? monthBounds(today) : { from: '', to: '' };
  return {
    q: (p.get('q') ?? '').trim().slice(0, 100),
    country,
    region,
    department,
    // `from=` explicite et vide = « toutes les dates » ; ni `from` ni `to` = mois en cours.
    from: p.get('from') === '' ? '' : date('from') || (noDates ? month.from : ''),
    to: date('to') || (noDates ? month.to : ''),
    cadence: (CADENCES as readonly string[]).includes(cadence) ? (cadence as Cadence) : '',
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** `keepEmptyFrom` : écrit `from=` quand la date de début est vide, pour ne pas la confondre avec « aujourd'hui ». */
export function toSearchString(f: SearchFilters, keepEmptyFrom = false): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.country) p.set('country', f.country);
  if (f.region) p.set('region', f.region);
  if (f.department) p.set('department', f.department);
  if (f.from) p.set('from', f.from);
  else if (keepEmptyFrom) p.set('from', '');
  if (f.to) p.set('to', f.to);
  if (f.cadence) p.set('cadence', f.cadence);
  if (f.page > 1) p.set('page', String(f.page));
  return p.toString();
}

export function validateFilters(f: SearchFilters): Partial<Record<'from' | 'to', string>> {
  if (f.from && f.to && f.from > f.to) return { from: 'La date de début doit précéder la date de fin.' };
  return {};
}
