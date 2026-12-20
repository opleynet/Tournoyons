import { describe, expect, it, vi } from 'vitest';
import { USER_A, USER_B, SUSPENDED, call, makeApp, prof, seedProfiles } from './helpers';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';
import { AppError } from '../src/errors';
import type { FederationClient, FfeRecord, FideRecord } from '../src/types';

const FIDE_REC: FideRecord = {
  source: 'FIDE', source_url: 'https://ratings.fide.com/profile/4123456', name: 'Dupont, Marie', federation: 'France',
  title: null, birth_year: 1985, ratings: { standard: 1723, rapid: 1675, blitz: null },
};
const FFE_REC: FfeRecord = {
  source: 'FFE', source_url: 'https://www.echecs.asso.fr/FicheJoueur.aspx?Id=555123', licence: 'K12345', name: 'DUPONT Marie',
  affiliation: 'A', category: 'SenF', club: 'CE Vitrolles',
  ratings: { standard: 1889, rapid: 1948, blitz: 2140 }, rating_status: { standard: 'F', rapid: 'F', blitz: 'N' },
};
type Fed = FederationClient & { fetchFide: ReturnType<typeof vi.fn>; fetchFfe: ReturnType<typeof vi.fn> };
const fed = (o: { fide?: () => Promise<FideRecord>; ffe?: () => Promise<{ record: FfeRecord; fide_id: string | null }> } = {}): Fed => ({
  fetchFide: vi.fn(o.fide ?? (async () => FIDE_REC)),
  fetchFfe: vi.fn(o.ffe ?? (async () => ({ record: FFE_REC, fide_id: null }))),
});
const err = (status: 404 | 502, code: string) => async (): Promise<never> => { throw new AppError(status, code, 'x'); };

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
    const res = await call(app, 'PATCH', '/me', USER_A, { federation_data: { fide: FIDE_REC }, first_name: 'Marie' });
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
  const NOW = () => new Date('2026-12-20T13:00:30.000Z');
  const setup = (fide: string | null, ffe: string | null = null, f: Fed = fed()) => {
    const repo = new InMemoryProfileRepository([...seedProfiles().filter((p) => p.id !== USER_A), prof({ id: USER_A, username: 'alice', fide_id: fide, ffe_licence: ffe })]);
    return { ...makeApp(undefined, repo, f, NOW), f, repo };
  };
  const row = (repo: InMemoryProfileRepository) => repo.rows.find((r) => r.id === USER_A)!;
  const post = (app: ReturnType<typeof makeApp>['app'], who = USER_A) => call(app, 'POST', '/me/federation/refresh', who);

  it('[T530] sans jeton : 401', async () => {
    const { app } = setup('4123456');
    expect((await call(app, 'POST', '/me/federation/refresh')).status).toBe(401);
  });
  it('[T531] numéro FIDE seul : fiche FIDE enregistrée avec sa source ; la FFE n’est pas interrogée', async () => {
    const { app, f, repo } = setup('4123456');
    const res = await post(app);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ fetched_at: '2026-12-20T13:00:30.000Z', fide: { source: 'FIDE', source_url: FIDE_REC.source_url, ratings: { standard: 1723 } }, ffe: null, warnings: [] });
    expect(f.fetchFide).toHaveBeenCalledWith('4123456');
    expect(f.fetchFfe).not.toHaveBeenCalled();
    expect(row(repo).federation_data!.fide).toEqual(FIDE_REC);
    expect((await (await call(app, 'GET', '/me', USER_A)).json()).federation_data.fide.source).toBe('FIDE');
  });
  it('[T532] les deux numéros : les deux fiches sont lues et enregistrées', async () => {
    const { app, f } = setup('4123456', 'K12345');
    const body = await (await post(app)).json();
    expect(body.fide.source).toBe('FIDE');
    expect(body.ffe.source).toBe('FFE');
    expect(f.fetchFide).toHaveBeenCalledWith('4123456');
    expect(f.fetchFfe).toHaveBeenCalledWith('K12345');
  });
  it('[T533] licence seule, fiche FFE liée à la FIDE : on récupère aussi la FIDE et on retient le numéro FIDE', async () => {
    const { app, f, repo } = setup(null, 'K12345', fed({ ffe: async () => ({ record: FFE_REC, fide_id: '623750' }) }));
    const body = await (await post(app)).json();
    expect(f.fetchFide).toHaveBeenCalledWith('623750');
    expect(body.fide.source).toBe('FIDE');
    expect(body.ffe.licence).toBe('K12345');
    expect(row(repo).fide_id).toBe('623750');
  });
  it('[T534] licence seule, joueur sans fiche FIDE : seules les données FFE, sans numéro FIDE inventé', async () => {
    const { app, f, repo } = setup(null, 'K12345');
    const body = await (await post(app)).json();
    expect(body.fide).toBeNull();
    expect(body.ffe.source).toBe('FFE');
    expect(f.fetchFide).not.toHaveBeenCalled();
    expect(row(repo).fide_id).toBeNull();
  });
  it('[T535] licence seule, FFE ok mais FIDE en panne : FFE enregistrée + avertissement ; le numéro FIDE trouvé est gardé pour réessayer', async () => {
    const { app, repo } = setup(null, 'K12345', fed({ ffe: async () => ({ record: FFE_REC, fide_id: '623750' }), fide: err(502, 'FIDE_UNAVAILABLE') }));
    const res = await post(app);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ fide: null, ffe: { source: 'FFE' }, warnings: ['FIDE_UNAVAILABLE'] });
    expect(row(repo).fide_id).toBe('623750');
  });
  it('[T536] aucun numéro renseigné : 400 NO_FEDERATION_ID', async () => {
    const { app } = setup(null);
    const res = await post(app);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('NO_FEDERATION_ID');
  });
  it('[T537] toutes les sources en échec : erreur renvoyée, anciennes données conservées', async () => {
    const { app, repo } = setup('4123456', 'K12345', fed({ fide: err(502, 'FIDE_UNAVAILABLE'), ffe: err(502, 'FFE_UNAVAILABLE') }));
    const old = { fetched_at: '2026-12-01T00:00:00.000Z', key: 'fide:4123456|ffe:K12345', fide: FIDE_REC, ffe: null, warnings: [] };
    row(repo).federation_data = old;
    const res = await post(app);
    expect(res.status).toBe(502);
    expect((await res.json()).error.code).toBe('FIDE_UNAVAILABLE');
    expect(row(repo).federation_data).toEqual(old);
  });
  it('[T538] licence inconnue de la FFE (seule source) : 404 FFE_NOT_FOUND', async () => {
    const { app } = setup(null, 'K12345', fed({ ffe: err(404, 'FFE_NOT_FOUND') }));
    const res = await post(app);
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('FFE_NOT_FOUND');
  });
  it('[T539] une seule source en échec parmi deux : l’autre est enregistrée avec un avertissement', async () => {
    const { app } = setup('4123456', 'K12345', fed({ fide: err(404, 'FIDE_NOT_FOUND') }));
    expect(await (await post(app)).json()).toMatchObject({ fide: null, ffe: { source: 'FFE' }, warnings: ['FIDE_NOT_FOUND'] });
  });
  it('[T540] deux demandes identiques à moins d’une minute : 429 TOO_SOON, aucun appel externe', async () => {
    const { app, f, repo } = setup('4123456');
    row(repo).federation_data = { fetched_at: '2026-12-20T13:00:00.000Z', key: 'fide:4123456|ffe:', fide: FIDE_REC, ffe: null, warnings: [] };
    const res = await post(app);
    expect(res.status).toBe(429);
    expect((await res.json()).error.code).toBe('TOO_SOON');
    expect(f.fetchFide).not.toHaveBeenCalled();
  });
  it('[T541] numéros modifiés depuis la dernière récupération : pas de délai d’attente', async () => {
    const { app, f, repo } = setup('999');
    row(repo).federation_data = { fetched_at: '2026-12-20T13:00:00.000Z', key: 'fide:4123456|ffe:', fide: FIDE_REC, ffe: null, warnings: [] };
    expect((await post(app)).status).toBe(200);
    expect(f.fetchFide).toHaveBeenCalledWith('999');
  });
  it('[T542] compte suspendu : 403', async () => {
    const { app } = setup('4123456');
    expect((await post(app, SUSPENDED)).status).toBe(403);
  });
  it('[T543] un autre utilisateur ne voit jamais ces données via /me', async () => {
    const { app } = setup('4123456');
    await post(app);
    expect((await (await call(app, 'GET', '/me', USER_B)).json()).federation_data).toBeNull();
  });
});
