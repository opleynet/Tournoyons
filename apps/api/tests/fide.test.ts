import { describe, expect, it, vi } from 'vitest';
import newPage from './fixtures/fide-new.html?raw';
import oldPage from './fixtures/fide-old.html?raw';
import realPage from './fixtures/fide-real.html?raw';
import { createFideClient, parseFideProfile } from '../src/services/fideClient';

const fx = (n: string) => (n === 'fide-new.html' ? newPage : n === 'fide-real.html' ? realPage : oldPage);
const page = (html: string, status = 200) => vi.fn().mockResolvedValue(new Response(html, { status }));

describe('lecture d’une fiche FIDE', () => {
  it('[T500] page récente : nom, fédération, classements, titre, année', () => {
    expect(parseFideProfile(fx('fide-new.html'), '4123456')).toEqual({
      name: 'Dupont, Marie', federation: 'France', title: 'Candidate Master', birth_year: 1985,
      ratings: { standard: 1723, rapid: 1675, blitz: 1740 },
    });
  });
  it('[T501] page ancienne : « Not rated » devient null, titre « None » devient null', () => {
    expect(parseFideProfile(fx('fide-old.html'), '684724')).toEqual({
      name: 'Martin, Paul', federation: 'France', title: null, birth_year: 1995,
      ratings: { standard: 1724, rapid: 1793, blitz: null },
    });
  });
  it('[T502] page qui ne mentionne pas ce numéro FIDE : illisible (null)', () => {
    expect(parseFideProfile(fx('fide-new.html'), '999999')).toBeNull();
  });
  it('[T503] page vide ou sans données : null', () => {
    expect(parseFideProfile('<html><body>Maintenance</body></html>', '1')).toBeNull();
  });
});

describe('page FIDE réelle (décembre 2026)', () => {
  it('[T504] titre h1 « player-title », « Not rated », titre None, zéros initiaux du numéro', () => {
    expect(parseFideProfile(fx('fide-real.html'), '623750')).toEqual({
      name: 'Dupont, Marie', federation: 'France', title: null, birth_year: 1979,
      ratings: { standard: 1889, rapid: 1948, blitz: null },
    });
  });
});

describe('client FIDE', () => {
  it('[T518] numéro avec zéros initiaux (liens FFE) : normalisé avant l’appel', async () => {
    const f = page(fx('fide-real.html'));
    const d = await createFideClient(f as never).fetchFide('00623750');
    expect(f.mock.calls[0]![0]).toBe('https://ratings.fide.com/profile/623750');
    expect(d.ratings.standard).toBe(1889);
  });
  it('[T510] appelle uniquement ratings.fide.com/profile/<numéro> et renvoie la source et la date', async () => {
    const f = page(fx('fide-new.html'));
    const d = await createFideClient(f as never).fetchFide('4123456');
    expect(f.mock.calls[0]![0]).toBe('https://ratings.fide.com/profile/4123456');
    expect(d).toMatchObject({ source: 'FIDE', source_url: 'https://ratings.fide.com/profile/4123456', name: 'Dupont, Marie' });
  });
  it.each(['abc', '12/../x', '', '1'.repeat(11), '12 3'])('[T511] numéro invalide %j : refusé sans appel réseau', async (id) => {
    const f = page('');
    await expect(createFideClient(f as never).fetchFide(id)).rejects.toMatchObject({ status: 400, code: 'INVALID_FIDE_ID' });
    expect(f).not.toHaveBeenCalled();
  });
  it('[T512] fiche inexistante (404) : FIDE_NOT_FOUND', async () => {
    await expect(createFideClient(page('', 404) as never).fetchFide('1')).rejects.toMatchObject({ status: 404, code: 'FIDE_NOT_FOUND' });
  });
  it('[T513] site FIDE injoignable : FIDE_UNAVAILABLE', async () => {
    const f = vi.fn().mockRejectedValue(new Error('down'));
    await expect(createFideClient(f as never).fetchFide('1')).rejects.toMatchObject({ status: 502, code: 'FIDE_UNAVAILABLE' });
  });
  it('[T514] erreur 5xx côté FIDE : FIDE_UNAVAILABLE', async () => {
    await expect(createFideClient(page('', 503) as never).fetchFide('1')).rejects.toMatchObject({ code: 'FIDE_UNAVAILABLE' });
  });
  it('[T515] page non reconnue : FIDE_UNREADABLE (on n’enregistre rien d’inventé)', async () => {
    await expect(createFideClient(page('<html>autre</html>') as never).fetchFide('1')).rejects.toMatchObject({ status: 502, code: 'FIDE_UNREADABLE' });
  });
  it('[T516] réponse démesurée : refusée', async () => {
    await expect(createFideClient(page('x'.repeat(3_000_000)) as never).fetchFide('1')).rejects.toMatchObject({ code: 'FIDE_UNREADABLE' });
  });
  it('[T517] redirection non suivie vers un autre site', async () => {
    const f = page('');
    await createFideClient(f as never).fetchFide('1').catch(() => {});
    expect(f.mock.calls[0]![1]).toMatchObject({ redirect: 'manual' });
  });
});

describe('diagnostic FIDE_UNREADABLE', () => {
  it('T519 : page inattendue → le message indique le titre reçu', async () => {
    const f = (async () => new Response('<html><title>Just a moment...</title></html>', { status: 200 })) as unknown as typeof fetch;
    await expect(createFideClient(f).fetchFide('623750')).rejects.toMatchObject({ code: 'FIDE_UNREADABLE', message: expect.stringContaining('Just a moment') });
  });
});

describe('en-têtes FIDE', () => {
  it('T520 : la requête se présente comme un navigateur', async () => {
    const f = vi.fn(async () => new Response(realPage, { status: 200 }));
    await createFideClient(f as unknown as typeof fetch).fetchFide('623750');
    const h = (f.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(h['user-agent']).toMatch(/^Mozilla\/5\.0/);
  });
});
