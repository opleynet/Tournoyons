import { formatPrice } from './listings';

const roundTo10 = (cents: number) => Math.round(cents / 10) * 10;

/** Frais « voiture pleine » par point de montée : chaque tronçon est partagé entre le conducteur et toutes les places. */
export function fullCarFares(legsKm: number[], ratePerKmCents: number, seats: number): number[] {
  const costs = legsKm.map((km) => km * ratePerKmCents);
  return costs.map((_, from) => roundTo10(costs.slice(from).reduce((sum, c) => sum + c / (1 + seats), 0)));
}

/** Frais affichés dans les listes : à partir du départ, voiture pleine. */
export function fareLabel(l: { legs_km?: number[] | null; km_cost_cents: number; seats: number }): string {
  if (!l.legs_km?.length) return 'Frais à discuter';
  const cents = fullCarFares(l.legs_km, l.km_cost_cents, l.seats)[0]!;
  return cents === 0 ? 'Gratuit' : `Dès ${formatPrice(cents)} par personne`;
}
