import type { StayRecord } from '../types';

const DAY = 86_400_000;
const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** Nuits entre deux dates : le jour de départ n'est pas une nuit. */
export const nightsBetween = (arrive: string, depart: string): number => Math.max(0, Math.round((at(depart) - at(arrive)) / DAY));

/** Chaque nuit de [arrive, depart[ au format AAAA-MM-JJ. */
export function eachNight(arrive: string, depart: string): string[] {
  return Array.from({ length: nightsBetween(arrive, depart) }, (_, i) => new Date(at(arrive) + i * DAY).toISOString().slice(0, 10));
}

/** Couchages pris chaque nuit par les séjours validés. */
export function occupancy(stays: Pick<StayRecord, 'arrive' | 'depart' | 'guests' | 'status'>[], arrive: string, depart: string): Map<string, number> {
  const taken = new Map(eachNight(arrive, depart).map((d) => [d, 0]));
  for (const s of stays) {
    if (s.status !== 'accepted') continue;
    for (const d of eachNight(s.arrive, s.depart)) if (taken.has(d)) taken.set(d, taken.get(d)! + s.guests);
  }
  return taken;
}

/** Vrai si `guests` couchages de plus tiennent chaque nuit de la période. */
export const fits = (seats: number, stays: Pick<StayRecord, 'arrive' | 'depart' | 'guests' | 'status'>[], arrive: string, depart: string, guests: number): boolean =>
  [...occupancy(stays, arrive, depart).values()].every((n) => n + guests <= seats);

/** Prix par nuit et par personne × nuits × couchages ; null si le prix est à discuter. */
export const stayTotal = (priceCents: number | null, nights: number, guests: number): number | null =>
  priceCents === null ? null : priceCents * nights * guests;
