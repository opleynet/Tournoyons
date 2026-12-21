import { formatPrice } from './listings';
import type { ListingItem } from '../types';

const DAY = 86_400_000;
const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** Nuits entre deux dates (le jour de départ n'est pas une nuit). Calcul en UTC : le changement d'heure n'y change rien. */
export const nightsBetween = (arrive: string, depart: string): number => Math.max(0, Math.round((at(depart) - at(arrive)) / DAY));

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** « 2 chambres · 3 lits · 45 m² » ; « Studio » pour 0 chambre ; vide pour une annonce ancienne. */
export function housingSummary(l: Pick<ListingItem, 'bedrooms' | 'beds' | 'area_m2'>): string {
  const parts: string[] = [];
  if (l.bedrooms !== null && l.bedrooms !== undefined) parts.push(l.bedrooms === 0 ? 'Studio' : plural(l.bedrooms, 'chambre', 'chambres'));
  if (l.beds !== null && l.beds !== undefined) parts.push(plural(l.beds, 'lit', 'lits'));
  if (l.area_m2 !== null && l.area_m2 !== undefined) parts.push(`${l.area_m2} m²`);
  return parts.join(' · ');
}

/** Ville suivie du quartier s'il y en a un : « Lyon (Part-Dieu) ». */
export const placeLabel = (city: string, district?: string | null): string => (district ? `${city} (${district})` : city);

/** Prix d'une nuit pour une personne. */
export function nightPriceLabel(cents: number | null): string {
  return cents === null || cents === 0 ? formatPrice(cents) : `${formatPrice(cents)} par nuit et par personne`;
}

/** Total d'un séjour : prix × nuits × couchages. */
export function stayTotalLabel(priceCents: number | null, nights: number, guests: number): string {
  return priceCents === null ? formatPrice(null) : formatPrice(priceCents * nights * guests);
}

export const guestsLabel = (n: number) => plural(n, 'couchage', 'couchages');
export const nightsLabel = (n: number) => plural(n, 'nuit', 'nuits');

/** Vignette d'une annonce : sa photo principale. */
export const thumbOf = (l: Pick<ListingItem, 'photos'>): string | null => l.photos?.[0] ?? null;
