import type { ListingFilters } from '../types';

export const EMPTY_LISTING_FILTERS: ListingFilters = { region: '', department: '', q: '', event: '', from: '', period: 'active', page: 1 };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `today` : sans `from` dans l'adresse, on cherche à partir d'aujourd'hui (le plus proche d'abord). `from=` vide = toutes les dates. Onglet « Passés » : toutes les dates par défaut. */
export function parseListingFilters(p: URLSearchParams, today = ''): ListingFilters {
  const page = Number.parseInt(p.get('page') ?? '1', 10);
  const dep = (p.get('department') ?? '').toUpperCase();
  const from = p.get('from');
  const period = p.get('period') === 'past' ? 'past' : 'active';
  return {
    region: /^\d{2}$/.test(p.get('region') ?? '') ? (p.get('region') as string) : '',
    department: /^(\d{2,3}|2[AB])$/.test(dep) ? dep : '',
    q: (p.get('q') ?? '').trim().slice(0, 100),
    event: UUID.test(p.get('event') ?? '') ? (p.get('event') as string) : '',
    from: from === '' ? '' : from !== null && DATE.test(from) ? from : period === 'past' ? '' : today,
    period,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

export function listingFiltersToString(f: ListingFilters): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.event) p.set('event', f.event);
  if (f.region) p.set('region', f.region);
  if (f.department) p.set('department', f.department);
  if (f.period === 'past') p.set('period', 'past');
  p.set('from', f.from);
  if (f.page > 1) p.set('page', String(f.page));
  return p.toString();
}
