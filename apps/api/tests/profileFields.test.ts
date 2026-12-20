import { describe, expect, it, vi } from 'vitest';
import { USER_A, USER_B, SUSPENDED, call, makeApp, prof, seedProfiles } from './helpers';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';
import { AppError } from '../src/errors';
import type { FederationClient, FederationData } from '../src/types';

const DATA: FederationData = {
  source: 'FIDE', source_url: 'https://ratings.fide.com/profile/4123456', fetched_at: '2026-12-20T13:00:00.000Z',
  name: 'Dupont, Marie', federation: 'France', title: null, birth_year: 1985,
  ratings: { standard: 1723, rapid: 1675, blitz: null },
};
const fed = (impl?: () => Promise<FederationData>): FederationClient & { fetchFide: ReturnType<typeof vi.fn> } => ({
  fetchFide: vi.fn(impl ?? (async () => DATA)),
});

describe('champs du profil : identité, numéros, ChessBar', () => {
  it('[T520] nom et prénom séparés, enregistrés et relus', async () => {
    const { app } = makeApp();
    const res = await call(app, 'PATCH', '/me', USER_A, { first_name: 'Marie', last_name: 'Dupont' });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ first_name: 'Marie', last_name: 'Dupont' });
    expect(await (await call(app, 'GET', '/me', USER_A)).json()).toMatchObject({ first_name: 'Marie', last_name: 'Dupont' });
  });
  it('[T521] numéro FIDE : chiffres seulement (1 à 10)', async () => {
    const { app } = makeApp();
    expect((await call(app, 'PATCH', '/me', USER_A, { fide_id: '4123456' })).status).toBe(200);
    for (const bad of ['abc', '12a', '12345678901', '../x', '']) {
      expect((await call(app, 'PATCH', '/me', USER_A, { fide_id: bad })).status, bad).toBe(400);
    }
  });
  it('[T522] licence FFE : 4 à 12 lettres ou chiffres, mise en majuscules', async () => {
    const { app } = makeApp();
    const res = await call(app, 'PATCH', '/me', USER_A, { ffe_licence: 'k12345' });
    expect(res.status).toBe(200);
    expect((await res.json()).ffe_licence).toBe('K12345');
    expect((await call(app, 'PATCH', '/me', USER_A, { ffe_licence: 'a b' })).status).toBe(400);
  });
  it('[T523] pseudo ChessBar : 2 à 40 caractères autorisés', async () => {
    const { app } = makeApp();
    expect((await call(app, 'PATCH', '/me', USER_A, { chessbar_username: 'Marie_Dupont.75' })).status).toBe(200);
    for (const bad of ['a', '<script>', 'x'.repeat(41)]) {
      expect((await call(app, 'PATCH', '/me', USER_A, { chessbar_username: bad })).status, bad).toBe(400);
    }
  });
  it('[T524] null efface un champ', async () => {
    const { app } = makeApp();
    await call(app, 'PATCH', '/me', USER_A, { first_name: 'Marie', chessbar_username: 'marie' });
    const res = await call(app, 'PATCH', '/me', USER_A, { first_name: null, chessbar_username: null });
    expect(await res.json()).toMatchObject({ first_name: null, chessbar_username: null });
  });
  it('[T525] federation_data ne peut pas être écrit par l’utilisateur', async () => {
    const { app } = makeApp();
    const res = await call(app, 'PATCH', '/me', USER_A, { federation_data: DATA, first_name: 'Marie' });
    expect(res.status).toBe(200);
    expect((await res.json()).federation_data).toBeNull();
  });
  it('[T526] un compte suspendu ne peut pas modifier ces champs', async () => {
    const { app } = makeApp();
    expect((await call(app, 'PATCH', '/me', SUSPENDED, { first_name: 'X' })).status).toBe(403);
  });
});

describe('envoi complet du formulaire du site', () => {
  it('[T527] ville vide (null) avec nom et prénom : accepté et tout est enregistré', async () => {
    const { app } = makeApp();
    const res = await call(app, 'PATCH', '/me', USER_A, { first_name: 'Marie', last_name: 'Dupont', username: 'alice', city: null, theme: null });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ first_name: 'Marie', last_name: 'Dupont', city: null });
  });
});

describe('POST /me/federation/refresh', () => {
  const setup = (fide: string | null, ffe: string | null = null, f = fed(), now = () => new Date('2026-12-20T13:00:30.000Z')) => {
    const repo = new InMemoryProfileRepository([...seedProfiles().filter((p) => p.id !== USER_A), prof({ id: USER_A, username: 'alice', fide_id: fide, ffe_licence: ffe })]);
    return { ...makeApp(undefined, repo, f, now), f, repo };
  };
  it('[T530] sans jeton : 401', async () => {
    const { app } = setup('4123456');
    expect((await call(app, 'POST', '/me/federation/refresh')).status).toBe(401);
  });
  it('[T531] numéro FIDE : récupère, enregistre et renvoie les données avec la source', async () => {
    const { app, f, repo } = setup('4123456');
    const res = await call(app, 'POST', '/me/federation/refresh', USER_A);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ source: 'FIDE', source_url: DATA.source_url, ratings: { standard: 1723 } });
    expect(f.fetchFide).toHaveBeenCalledWith('4123456');
    expect(repo.rows.find((r) => r.id === USER_A)!.federation_data).toEqual(DATA);
    expect((await (await call(app, 'GET', '/me', USER_A)).json()).federation_data.source).toBe('FIDE');
  });
  it('[T532] FIDE prioritaire : avec les deux numéros, seule la FIDE est interrogée', async () => {
    const { app, f } = setup('4123456', 'K12345');
    await call(app, 'POST', '/me/federation/refresh', USER_A);
    expect(f.fetchFide).toHaveBeenCalledTimes(1);
  });
  it('[T533] licence FFE seule : récupération automatique non disponible (501), rien d’enregistré', async () => {
    const { app, f, repo } = setup(null, 'K12345');
    const res = await call(app, 'POST', '/me/federation/refresh', USER_A);
    expect(res.status).toBe(501);
    expect((await res.json()).error.code).toBe('FFE_NOT_AVAILABLE');
    expect(f.fetchFide).not.toHaveBeenCalled();
    expect(repo.rows.find((r) => r.id === USER_A)!.federation_data).toBeNull();
  });
  it('[T534] aucun numéro renseigné : 400 NO_FEDERATION_ID', async () => {
    const { app } = setup(null);
    const res = await call(app, 'POST', '/me/federation/refresh', USER_A);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('NO_FEDERATION_ID');
  });
  it('[T535] échec de la FIDE : l’erreur est renvoyée et les anciennes données sont conservées', async () => {
    const { app, repo } = setup('4123456', null, fed(async () => { throw new AppError(502, 'FIDE_UNAVAILABLE', 'x'); }));
    repo.rows.find((r) => r.id === USER_A)!.federation_data = { ...DATA, fetched_at: '2026-12-01T00:00:00.000Z', ratings: { standard: 1500, rapid: null, blitz: null } };
    const res = await call(app, 'POST', '/me/federation/refresh', USER_A);
    expect(res.status).toBe(502);
    expect(repo.rows.find((r) => r.id === USER_A)!.federation_data!.ratings.standard).toBe(1500);
  });
  it('[T536] deux demandes à moins d’une minute : 429 TOO_SOON, la FIDE n’est interrogée qu’une fois', async () => {
    const { app, f, repo } = setup('4123456');
    repo.rows.find((r) => r.id === USER_A)!.federation_data = DATA; // récupéré à 13:00:00, maintenant 13:00:30
    const res = await call(app, 'POST', '/me/federation/refresh', USER_A);
    expect(res.status).toBe(429);
    expect((await res.json()).error.code).toBe('TOO_SOON');
    expect(f.fetchFide).not.toHaveBeenCalled();
  });
  it('[T537] si le numéro a changé depuis la dernière récupération, pas de limite de délai', async () => {
    const { app, f, repo } = setup('999', null);
    repo.rows.find((r) => r.id === USER_A)!.federation_data = DATA; // données d'un autre numéro
    expect((await call(app, 'POST', '/me/federation/refresh', USER_A)).status).toBe(200);
    expect(f.fetchFide).toHaveBeenCalledWith('999');
  });
  it('[T538] compte suspendu : 403', async () => {
    const { app } = setup('4123456');
    expect((await call(app, 'POST', '/me/federation/refresh', SUSPENDED)).status).toBe(403);
  });
  it('[T539] un autre utilisateur ne voit jamais ces données via /me', async () => {
    const { app } = setup('4123456');
    await call(app, 'POST', '/me/federation/refresh', USER_A);
    expect((await (await call(app, 'GET', '/me', USER_B)).json()).federation_data).toBeNull();
  });
});
