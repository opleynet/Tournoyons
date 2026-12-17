import { CADENCES, type SearchFilters, type Cadence } from '../types';

export const EMPTY_FILTERS: SearchFilters = { q: '', country: '', from: '', to: '', cadence: '', page: 1 };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseFilters(p: URLSearchParams): SearchFilters {
  const cadence = p.get('cadence') ?? '';
  const page = Number.parseInt(p.get('page') ?? '1', 10);
  const date = (k: string) => (DATE.test(p.get(k) ?? '') ? (p.get(k) as string) : '');
  return {
    q: (p.get('q') ?? '').trim().slice(0, 100),
    country: (p.get('country') ?? '').trim().toUpperCase().slice(0, 2),
    from: date('from'),
    to: date('to'),
    cadence: (CADENCES as readonly string[]).includes(cadence) ? (cadence as Cadence) : '',
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

export function toSearchString(f: SearchFilters): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.country) p.set('country', f.country);
  if (f.from) p.set('from', f.from);
  if (f.to) p.set('to', f.to);
  if (f.cadence) p.set('cadence', f.cadence);
  if (f.page > 1) p.set('page', String(f.page));
  return p.toString();
}

export function validateFilters(f: SearchFilters): Partial<Record<'from' | 'to', string>> {
  if (f.from && f.to && f.from > f.to) return { from: 'La date de début doit précéder la date de fin.' };
  return {};
}
