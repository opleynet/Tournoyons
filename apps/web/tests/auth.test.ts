import { describe, it, expect, vi } from 'vitest';
import { createAuthService, completeSignIn } from '../src/lib/services/auth';

const fake = () => {
  const auth = {
    signInWithOAuth: vi.fn().mockResolvedValue({ error: null }),
    signInWithOtp: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }),
    getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: 'jwt-123' } } }),
  };
  return { auth, svc: createAuthService({ auth } as never, 'https://site.test') };
};

describe('service d’authentification', () => {
  it('T230 : Google avec retour sécurisé', async () => {
    const { auth, svc } = fake();
    await svc.signInWithGoogle('/profil');
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'https://site.test/auth/callback?retour=%2Fprofil', queryParams: { prompt: 'select_account' } },
    });
  });
  it('T246 : Google propose toujours le choix du compte', async () => {
    const { auth, svc } = fake();
    await svc.signInWithGoogle('/');
    expect(auth.signInWithOAuth.mock.calls[0]![0].options.queryParams).toEqual({ prompt: 'select_account' });
  });
  it('T234 : un retour externe est neutralisé', async () => {
    const { auth, svc } = fake();
    await svc.signInWithGoogle('https://evil.example');
    expect(auth.signInWithOAuth.mock.calls[0]![0].options.redirectTo).toBe('https://site.test/auth/callback?retour=%2F');
  });
  it('T231 : lien magique', async () => {
    const { auth, svc } = fake();
    await svc.sendMagicLink('alice@exemple.fr', '/');
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'alice@exemple.fr',
      options: { emailRedirectTo: 'https://site.test/auth/callback?retour=%2F', shouldCreateUser: true },
    });
  });
  it('une erreur Supabase est propagée', async () => {
    const { auth, svc } = fake();
    auth.signInWithOtp.mockResolvedValue({ error: new Error('rate limit') });
    await expect(svc.sendMagicLink('a@b.fr', '/')).rejects.toThrow('rate limit');
  });
  it('T236 : déconnexion', async () => {
    const { auth, svc } = fake();
    await svc.signOut();
    expect(auth.signOut).toHaveBeenCalled();
  });
  it('T238 : le jeton vient de la session', async () => {
    const { svc } = fake();
    expect(await svc.getToken()).toBe('jwt-123');
  });
  it('T424 : oublier la session efface seulement la session locale', async () => {
    const { auth, svc } = fake();
    await svc.forgetSession();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
  it('T424 : oublier la session ne lève pas d’erreur même si Supabase en renvoie une', async () => {
    const { auth, svc } = fake();
    auth.signOut.mockResolvedValue({ error: new Error('user not found') });
    await expect(svc.forgetSession()).resolves.toBeUndefined();
  });
  it('T240 : inscription par e-mail autorise la création du compte', async () => {
    const { auth, svc } = fake();
    await svc.sendMagicLink('alice@exemple.fr', '/', true);
    expect(auth.signInWithOtp.mock.calls[0]![0].options.shouldCreateUser).toBe(true);
  });
  it('T241 : connexion par e-mail ne crée pas de compte', async () => {
    const { auth, svc } = fake();
    await svc.sendMagicLink('alice@exemple.fr', '/', false);
    expect(auth.signInWithOtp.mock.calls[0]![0].options.shouldCreateUser).toBe(false);
  });
});

describe('fin de connexion (retour de Google / lien e-mail)', () => {
  const sess = { access_token: 'jwt' };
  it('T242 : session déjà établie par le client → succès sans second échange du code', async () => {
    const { auth } = fake();
    expect(await completeSignIn({ auth } as never, 'abc')).toBe(true);
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });
  it('T243 : pas de session + code → échange puis succès', async () => {
    const { auth } = fake();
    auth.getSession.mockResolvedValueOnce({ data: { session: null } }).mockResolvedValueOnce({ data: { session: sess } });
    expect(await completeSignIn({ auth } as never, 'abc')).toBe(true);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
  });
  it('T244 : échange refusé et toujours pas de session → échec', async () => {
    const { auth } = fake();
    auth.getSession.mockResolvedValue({ data: { session: null } });
    auth.exchangeCodeForSession.mockResolvedValue({ error: new Error('x') });
    expect(await completeSignIn({ auth } as never, 'abc')).toBe(false);
  });
  it('T245 : ni session ni code → échec', async () => {
    const { auth } = fake();
    auth.getSession.mockResolvedValue({ data: { session: null } });
    expect(await completeSignIn({ auth } as never, null)).toBe(false);
  });
});
