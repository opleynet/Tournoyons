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

describe('safeReturnPath avec chemin par défaut (T420–T422)', () => {
  it('T420 : absent → chemin par défaut', () => {
    expect(safeReturnPath(null, '/profil')).toBe('/profil');
    expect(safeReturnPath('', '/profil')).toBe('/profil');
  });
  it('T421 : externe ou dangereux → chemin par défaut', () => {
    expect(safeReturnPath('https://evil.example', '/profil')).toBe('/profil');
    expect(safeReturnPath('//evil.example', '/profil')).toBe('/profil');
    expect(safeReturnPath('/connexion', '/profil')).toBe('/profil');
  });
  it('T422 : chemin interne valide conservé', () => {
    expect(safeReturnPath('/tournois', '/profil')).toBe('/tournois');
  });
});

describe('afterLoginPath', () => {
  it('T240b : sans page demandée → accueil (et non plus le profil)', async () => {
    const { afterLoginPath } = await import('../src/lib/services/safeReturn');
    expect(afterLoginPath(null)).toBe('/');
    expect(afterLoginPath('')).toBe('/');
    expect(afterLoginPath('/connexion')).toBe('/');
  });
  it('T241b : page interne demandée → conservée ; adresse externe refusée', async () => {
    const { afterLoginPath } = await import('../src/lib/services/safeReturn');
    expect(afterLoginPath('/tournois?q=paris')).toBe('/tournois?q=paris');
    expect(afterLoginPath('https://evil.example')).toBe('/');
    expect(afterLoginPath('//evil.example')).toBe('/');
  });
});
