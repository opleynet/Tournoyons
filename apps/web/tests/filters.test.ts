import { describe, it, expect } from 'vitest';
import { EMPTY_FILTERS, parseFilters, toSearchString, validateFilters } from '../src/lib/services/filters';

describe('filtres de recherche (T210, T211, T216)', () => {
  it('T210 : lit les filtres dans l’adresse', () => {
    const f = parseFilters(new URLSearchParams('q=paris&cadence=rapid&country=fr&page=2'));
    expect(f).toEqual({ q: 'paris', country: 'FR', region: '', department: '', from: '', to: '', cadence: 'rapid', page: 2 });
  });
  it('ignore une cadence inconnue et une page invalide', () => {
    const f = parseFilters(new URLSearchParams('cadence=zzz&page=-4'));
    expect(f.cadence).toBe('');
    expect(f.page).toBe(1);
  });
  it('T211 : n’écrit que les filtres non vides', () => {
    const s = toSearchString({ ...EMPTY_FILTERS, q: 'paris' });
    expect(s).toBe('q=paris');
  });
  it('T211 : la page 1 n’est pas écrite, les autres oui', () => {
    expect(toSearchString({ ...EMPTY_FILTERS, cadence: 'blitz', page: 3 })).toBe('cadence=blitz&page=3');
  });
  it('T216 : from après to → erreur sur from', () => {
    const e = validateFilters({ ...EMPTY_FILTERS, from: '2027-05-01', to: '2027-03-01' });
    expect(e.from).toBeTruthy();
  });
  it('dates cohérentes → aucune erreur', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, from: '2027-03-01', to: '2027-05-01' })).toEqual({});
  });
  it('T1110 : région et département lus et écrits (département en majuscules)', () => {
    const f = parseFilters(new URLSearchParams('country=fr&region=84&department=2a'));
    expect(f).toMatchObject({ country: 'FR', region: '84', department: '2A' });
    expect(toSearchString(f)).toBe('country=FR&region=84&department=2A');
  });
  it('T1111 : région ou département invalides ignorés', () => {
    const f = parseFilters(new URLSearchParams('region=abc&department=x1'));
    expect(f).toMatchObject({ region: '', department: '' });
  });
  it('T1112 : ni début ni fin dans l’adresse → mois en cours (1er au dernier jour)', () => {
    const f = parseFilters(new URLSearchParams('q=paris'), '2027-02-10');
    expect(f).toMatchObject({ from: '2027-02-01', to: '2027-02-28' });
    expect(parseFilters(new URLSearchParams(''), '2028-02-10')).toMatchObject({ from: '2028-02-01', to: '2028-02-29' });
    expect(parseFilters(new URLSearchParams(''), '2026-12-20')).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
  });
  it('T1115 : dates données dans l’adresse → respectées, sans mois par défaut', () => {
    expect(parseFilters(new URLSearchParams('from=2027-01-05'), '2027-03-10')).toMatchObject({ from: '2027-01-05', to: '' });
    expect(parseFilters(new URLSearchParams('to=2027-06-30'), '2027-03-10')).toMatchObject({ from: '', to: '2027-06-30' });
    expect(parseFilters(new URLSearchParams('from='), '2027-03-10')).toMatchObject({ from: '', to: '' });
  });
  it('T1113 : la date du jour par défaut est aussi écrite dans l’adresse seulement si choisie', () => {
    expect(toSearchString({ ...EMPTY_FILTERS, from: '2027-03-10' })).toBe('from=2027-03-10');
  });
  it('T1114 : région et département n’ont de sens qu’en France', () => {
    const f = parseFilters(new URLSearchParams('country=BE&region=84&department=69'));
    expect(f).toMatchObject({ country: 'BE', region: '', department: '' });
  });
});
