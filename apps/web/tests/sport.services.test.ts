import { describe, it, expect } from 'vitest';
import { effectiveSport, nextSports, sportCookie, sportFromCookie, SPORT_OPTIONS } from '../src/lib/services/sport';
import { sportLabel } from '../src/lib/services/sports';

describe('services de sport', () => {
  it('T2090 : cookie de sport : valeurs connues seulement, échecs par défaut', () => {
    expect(sportFromCookie('poker')).toBe('poker');
    expect(sportFromCookie('chess')).toBe('chess');
    for (const bad of [undefined, '', 'golf', 'POKER', 'poker; x=1']) expect(sportFromCookie(bad)).toBe('chess');
  });
  it('T2091 : sport effectif : le choix courant s’il est coché, sinon le premier sport coché', () => {
    expect(effectiveSport('poker', ['chess', 'poker'])).toBe('poker');
    expect(effectiveSport('poker', ['chess'])).toBe('chess');
    expect(effectiveSport('chess', ['poker'])).toBe('poker');
    expect(effectiveSport('poker', [])).toBe('poker');
  });
  it('T2092 : cases à cocher : ordre canonique, jamais zéro sport', () => {
    expect(nextSports(['chess'], 'poker', true)).toEqual(['chess', 'poker']);
    expect(nextSports(['poker'], 'chess', true)).toEqual(['chess', 'poker']);
    expect(nextSports(['chess', 'poker'], 'chess', false)).toEqual(['poker']);
    expect(nextSports(['chess'], 'chess', false)).toBeNull();
  });
  it('T2093 : cookie posé pour le serveur, libellés', () => {
    expect(sportCookie('poker')).toBe('sport=poker; Path=/; Max-Age=31536000; SameSite=Lax; Secure');
    expect(SPORT_OPTIONS.map((o) => o.id)).toEqual(['chess', 'poker']);
    expect(sportLabel('poker')).toBe('Poker');
    expect(sportLabel('chess')).toBe('Échecs');
  });
});
