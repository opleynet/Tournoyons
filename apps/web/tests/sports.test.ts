import { describe, it, expect } from 'vitest';
import { sportLabel, formatCount, pluralTournaments } from '../src/lib/services/sports';

describe('sports et compteurs', () => {
  it('libellés français des sports', () => {
    expect(sportLabel('chess')).toBe('Échecs');
    expect(sportLabel('table_tennis')).toBe('Tennis de table');
    expect(sportLabel('badminton')).toBe('Badminton');
  });
  it('sport inconnu : renvoyé tel quel', () => {
    expect(sportLabel('<b>x</b>')).toBe('<b>x</b>');
  });
  it('T321 : null → Bientôt', () => {
    expect(formatCount(null)).toBe('Bientôt');
  });
  it('T322 : séparation des milliers', () => {
    expect(formatCount(1240).replace(/\s/g, ' ')).toBe('1 240');
    expect(formatCount(0)).toBe('0');
  });
  it('T325 : pluriel', () => {
    expect(pluralTournaments(0)).toBe('0 tournoi à venir');
    expect(pluralTournaments(1)).toBe('1 tournoi à venir');
    expect(pluralTournaments(2)).toBe('2 tournois à venir');
  });
});
