import { describe, it, expect } from 'vitest';
import { formatPrice, listingWhen, kindLabels, routeLabel } from '../src/lib/services/listings';

describe('formatPrice', () => {
  it('T1440 : gratuit, montant en euros, à discuter', () => {
    expect(formatPrice(0)).toBe('Gratuit');
    expect(formatPrice(1500)).toBe('15 €');
    expect(formatPrice(1250)).toBe('12,50 €');
    expect(formatPrice(null)).toBe('Prix à discuter');
  });
});
describe('listingWhen', () => {
  it('T1441 : covoiturage = date (+ heure) ; hébergement = du … au …', () => {
    expect(listingWhen({ kind: 'carpool', date_from: '2027-03-10', date_to: null, depart_time: '07:30' })).toBe('10 mars 2027 à 07:30');
    expect(listingWhen({ kind: 'carpool', date_from: '2027-03-10', date_to: null, depart_time: null })).toBe('10 mars 2027');
    expect(listingWhen({ kind: 'housing', date_from: '2027-03-09', date_to: '2027-03-12', depart_time: null })).toBe('9 mars 2027 au 12 mars 2027');
  });
});
describe('kindLabels', () => {
  it('T1442 : libellés', () => {
    expect(kindLabels.carpool.propose).toBe('Proposer un covoiturage');
    expect(kindLabels.housing.propose).toBe('Proposer un hébergement');
    expect(kindLabels.carpool.view).toBe('Voir le covoiturage');
    expect(kindLabels.housing.view).toBe('Voir l’hébergement');
  });
});

describe('routeLabel', () => {
  it('T1443 : départ → étapes dans l’ordre', () => {
    expect(routeLabel('Paris (75)', ['Dijon (21)', 'Mâcon (71)'])).toBe('Paris (75) → Dijon (21) → Mâcon (71)');
    expect(routeLabel('Paris (75)', [])).toBe('Paris (75)');
    expect(routeLabel('Paris (75)', undefined)).toBe('Paris (75)');
  });
});
