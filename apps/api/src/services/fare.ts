/** Arrondi au 10 centimes le plus proche. */
export const roundTo10 = (cents: number): number => Math.round(cents / 10) * 10;

const legCosts = (legsKm: number[], ratePerKmCents: number) => legsKm.map((km) => km * ratePerKmCents);
const clamp = (i: number, n: number) => Math.min(Math.max(0, Math.trunc(i)), Math.max(0, n - 1));

/**
 * Frais « voiture pleine » par point de montée (0 = départ, 1 = première étape…) :
 * chaque tronçon jusqu'à l'arrivée est partagé entre le conducteur et toutes les places.
 */
export function fullCarFares(legsKm: number[], ratePerKmCents: number, seats: number): number[] {
  const costs = legCosts(legsKm, ratePerKmCents);
  const people = 1 + seats;
  return costs.map((_, from) => roundTo10(costs.slice(from).reduce((sum, c) => sum + c / people, 0)));
}

/**
 * Frais de chaque passager accepté (dans l'ordre donné), `boardings` = point de montée de chacun.
 * Un tronçon est partagé entre le conducteur et les passagers déjà montés.
 */
export function passengerFares(legsKm: number[], ratePerKmCents: number, boardings: number[]): number[] {
  const costs = legCosts(legsKm, ratePerKmCents);
  const idx = boardings.map((b) => clamp(b, costs.length));
  const riders = costs.map((_, leg) => 1 + idx.filter((b) => b <= leg).length);
  return idx.map((from) => roundTo10(costs.slice(from).reduce((sum, c, k) => sum + c / riders[from + k]!, 0)));
}
