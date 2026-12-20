import { describe, expect, it } from 'vitest';
import { fullCarFares, passengerFares, roundTo10 } from '../src/services/fare';

describe('frais de covoiturage', () => {
  it('[T1600] arrondi au 10 centimes le plus proche', () => {
    expect(roundTo10(1875)).toBe(1880);
    expect(roundTo10(712.5)).toBe(710);
    expect(roundTo10(4)).toBe(0);
    expect(roundTo10(5)).toBe(10);
  });
  it('[T1601] voiture pleine : tronçons partagés entre (1 + places), par point de montée', () => {
    // 310 km puis 190 km à 0,15 €/km ; 3 places → 4 personnes
    expect(fullCarFares([310, 190], 15, 3)).toEqual([1880, 710]);
  });
  it('[T1602] une seule place : on partage à deux', () => {
    expect(fullCarFares([200], 15, 1)).toEqual([1500]);
  });
  it('[T1603] coût nul ou aucun tronçon', () => {
    expect(fullCarFares([310, 190], 0, 3)).toEqual([0, 0]);
    expect(fullCarFares([], 15, 3)).toEqual([]);
  });
  it('[T1604] passagers réels : chaque tronçon partagé entre les personnes à bord', () => {
    // un passager monté à l'étape 1 : tronçon 2 à deux (conducteur + lui)
    expect(passengerFares([310, 190], 15, [1])).toEqual([1430]);
    // un passager au départ : tronçon 1 à deux ; tronçon 2 à deux
    expect(passengerFares([310, 190], 15, [0])).toEqual([3750]);
  });
  it('[T1605] deux passagers : les frais baissent quand la voiture se remplit', () => {
    // A monte au départ, B à l'étape 1 : tronçon 1 = 2 pers, tronçon 2 = 3 pers
    // A : 4650/2 + 2850/3 = 2325 + 950 = 3275 → 3280 ; B : 2850/3 = 950 → 950
    expect(passengerFares([310, 190], 15, [0, 1])).toEqual([3280, 950]);
  });
  it('[T1606] point de montée hors limites ramené dans le trajet', () => {
    expect(passengerFares([100, 100], 10, [9])).toEqual([500]);
    expect(passengerFares([100, 100], 10, [-3])).toEqual([1000]);
    expect(passengerFares([], 10, [0])).toEqual([0]);
  });
});
