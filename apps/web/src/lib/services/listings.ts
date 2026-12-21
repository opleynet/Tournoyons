import { formatDate, formatRange } from './format';
import type { CarType, ListingItem, ListingKind } from '../types';

export function formatPrice(cents: number | null): string {
  if (cents === null) return 'Prix à discuter';
  if (cents === 0) return 'Gratuit';
  const euros = cents / 100;
  return `${Number.isInteger(euros) ? String(euros) : euros.toFixed(2).replace('.', ',')} €`;
}

export function listingWhen(l: Pick<ListingItem, 'kind' | 'date_from' | 'date_to' | 'depart_time'>): string {
  if (l.kind === 'housing' && l.date_to) return formatRange(l.date_from, l.date_to);
  return l.depart_time ? `${formatDate(l.date_from)} à ${l.depart_time}` : formatDate(l.date_from);
}

export const kindLabels: Record<ListingKind, { plural: string; propose: string; view: string; empty: string; units: string }> = {
  carpool: { plural: 'Covoiturages', propose: 'Proposer un covoiturage', view: 'Voir le covoiturage', empty: 'Aucun covoiturage pour ce tournoi.', units: 'places' },
  housing: { plural: 'Hébergements', propose: 'Proposer un hébergement', view: 'Voir l’hébergement', empty: 'Aucun hébergement pour ce tournoi.', units: 'couchages' },
};

/** « 3 places » / « 1 place » ; « 2 couchages » / « 1 couchage ». */
export const seatsLabel = (kind: ListingKind, n: number): string =>
  kind === 'carpool' ? `${n} place${n > 1 ? 's' : ''}` : `${n} couchage${n > 1 ? 's' : ''}`;

/** Prix saisi (« 12,50 ») → centimes ; vide → undefined ; invalide → null. */
export function parseEuros(raw: string): number | undefined | null {
  const t = raw.trim().replace(',', '.');
  if (t === '') return undefined;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return null;
  const cents = Math.round(Number(t) * 100);
  return cents > 100000 ? null : cents;
}

/** « Paris → Dijon → Mâcon » : départ puis étapes dans l'ordre. */
export const routeLabel = (city: string, stops: string[] | undefined): string => [city, ...(stops ?? [])].join(' → ');

export const carTypeLabels: Record<CarType, string> = { thermal: 'Thermique', hybrid: 'Hybride', electric: 'Électrique' };
export const CAR_TYPES: CarType[] = ['thermal', 'hybrid', 'electric'];

/** « Renault Zoé · Électrique » ; chaque partie est facultative (annonces anciennes : chaîne vide). */
export function carLabel(l: { car_model?: string | null; car_type?: CarType | null }): string {
  return [l.car_model?.trim(), l.car_type ? carTypeLabels[l.car_type] : null].filter(Boolean).join(' · ');
}
