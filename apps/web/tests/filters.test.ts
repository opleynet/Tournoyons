import { describe, it, expect } from 'vitest';
import { parseFilters, toSearchString, validateFilters } from '../src/lib/services/filters';

describe('filtres de recherche (T210, T211, T216)', () => {
  it('T210 : lit les filtres dans l’adresse', () => {
    const f = parseFilters(new URLSearchParams('q=paris&cadence=rapid&country=fr&page=2'));
    expect(f).toEqual({ q: 'paris', country: 'FR', from: '', to: '', cadence: 'rapid', page: 2 });
  });
  it('ignore une cadence inconnue et une page invalide', () => {
    const f = parseFilters(new URLSearchParams('cadence=zzz&page=-4'));
    expect(f.cadence).toBe('');
    expect(f.page).toBe(1);
  });
  it('T211 : n’écrit que les filtres non vides', () => {
    const s = toSearchString({ q: 'paris', country: '', from: '', to: '', cadence: '', page: 1 });
    expect(s).toBe('q=paris');
  });
  it('T211 : la page 1 n’est pas écrite, les autres oui', () => {
    expect(toSearchString({ q: '', country: '', from: '', to: '', cadence: 'blitz', page: 3 })).toBe('cadence=blitz&page=3');
  });
  it('T216 : from après to → erreur sur from', () => {
    const e = validateFilters({ q: '', country: '', from: '2027-05-01', to: '2027-03-01', cadence: '', page: 1 });
    expect(e.from).toBeTruthy();
  });
  it('dates cohérentes → aucune erreur', () => {
    expect(validateFilters({ q: '', country: '', from: '2027-03-01', to: '2027-05-01', cadence: '', page: 1 })).toEqual({});
  });
});
