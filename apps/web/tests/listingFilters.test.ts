import { describe, it, expect } from 'vitest';
import { EMPTY_LISTING_FILTERS, parseListingFilters, listingFiltersToString } from '../src/lib/services/listingFilters';

describe('listingFilters', () => {
  it('T1450 : sans critères → à partir d’aujourd’hui, page 1', () => {
    expect(parseListingFilters(new URLSearchParams(''), '2027-03-10')).toEqual({ ...EMPTY_LISTING_FILTERS, from: '2027-03-10' });
    expect(EMPTY_LISTING_FILTERS.period).toBe('active');
  });
  it('T1451 : région, département, tournoi, date, page lus', () => {
    const f = parseListingFilters(new URLSearchParams('region=84&department=2a&q=lyon&event=0e000000-0000-4000-8000-000000000011&from=2027-05-01&page=3'), '2027-03-10');
    expect(f).toEqual({ region: '84', department: '2A', q: 'lyon', event: '0e000000-0000-4000-8000-000000000011', from: '2027-05-01', period: 'active', page: 3 });
  });
  it('T1452 : valeurs invalides ignorées', () => {
    const f = parseListingFilters(new URLSearchParams('region=x&department=zz&event=pas-un-uuid&page=-4&from=hier'), '2027-03-10');
    expect(f).toEqual({ region: '', department: '', q: '', event: '', from: '2027-03-10', period: 'active', page: 1 });
  });
  it('T1453 : `from=` vide = toutes les dates', () => {
    expect(parseListingFilters(new URLSearchParams('from='), '2027-03-10').from).toBe('');
  });
  it('T1454 : sérialisation ; `from=` écrit quand vide', () => {
    expect(listingFiltersToString({ ...EMPTY_LISTING_FILTERS, region: '84', department: '69', q: 'open', from: '2027-03-10', page: 2 })).toBe('q=open&region=84&department=69&from=2027-03-10&page=2');
    expect(listingFiltersToString(EMPTY_LISTING_FILTERS)).toBe('from=');
  });
  it('T2132 : period=past lu ; période invalide = actifs ; passés = toutes les dates par défaut', () => {
    const past = parseListingFilters(new URLSearchParams('period=past'), '2027-03-10');
    expect(past).toMatchObject({ period: 'past', from: '' });
    expect(parseListingFilters(new URLSearchParams('period=past&from=2027-01-01'), '2027-03-10')).toMatchObject({ period: 'past', from: '2027-01-01' });
    expect(parseListingFilters(new URLSearchParams('period=futur'), '2027-03-10')).toMatchObject({ period: 'active', from: '2027-03-10' });
  });
  it('T2133 : sérialisation : period=past écrit, actifs omis', () => {
    expect(listingFiltersToString({ ...EMPTY_LISTING_FILTERS, period: 'past' })).toBe('period=past&from=');
    expect(listingFiltersToString({ ...EMPTY_LISTING_FILTERS, from: '2027-03-10' })).toBe('from=2027-03-10');
  });
});
