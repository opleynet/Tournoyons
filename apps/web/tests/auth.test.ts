import { describe, it, expect, vi } from 'vitest';
import { createAuthService } from '../src/lib/services/auth';

const fake = () => {
  const auth = {
    signInWithOAuth: vi.fn().mockResolvedValue({ error: null }),
    signInWithOtp: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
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
      options: { redirectTo: 'https://site.test/auth/callback?retour=%2Fprofil' },
    });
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
      options: { emailRedirectTo: 'https://site.test/auth/callback?retour=%2F' },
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
});
