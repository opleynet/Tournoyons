import { describe, it, expect } from 'vitest';
import { safeReturnPath } from '../src/lib/services/safeReturn';

describe('safeReturnPath (T234–T235)', () => {
  it.each([
    ['https://evil.example', '/'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    ['javascript:alert(1)', '/'],
    ['profil', '/'],
    ['', '/'],
    [null, '/'],
    [undefined, '/'],
    ['/connexion', '/'],
  ])('T234 : %s → %s', (input, expected) => {
    expect(safeReturnPath(input as string | null | undefined)).toBe(expected);
  });
  it('T235 : chemins internes acceptés', () => {
    expect(safeReturnPath('/profil')).toBe('/profil');
    expect(safeReturnPath('/tournois?q=paris&page=2')).toBe('/tournois?q=paris&page=2');
  });
});
