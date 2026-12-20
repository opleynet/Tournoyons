import { describe, it, expect } from 'vitest';
import { fareLabel, fullCarFares } from '../src/lib/services/fare';

describe('frais (liste)', () => {
  it('T1700 : voiture pleine, tronçons partagés entre 1 + places', () => {
    expect(fullCarFares([310, 190], 15, 3)).toEqual([1880, 710]);
    expect(fullCarFares([200], 15, 1)).toEqual([1500]);
    expect(fullCarFares([], 15, 3)).toEqual([]);
  });
  it('T1701 : libellé « à partir de » pour le départ, ou « Frais à discuter »', () => {
    expect(fareLabel({ legs_km: [310, 190], km_cost_cents: 15, seats: 3 })).toBe('Dès 18,80 € par personne');
    expect(fareLabel({ legs_km: [200], km_cost_cents: 0, seats: 1 })).toBe('Gratuit');
    expect(fareLabel({ legs_km: null, km_cost_cents: 15, seats: 3 })).toBe('Frais à discuter');
    expect(fareLabel({ km_cost_cents: 15, seats: 3 })).toBe('Frais à discuter');
  });
});
