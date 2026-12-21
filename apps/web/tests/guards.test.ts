import { describe, it, expect } from 'vitest';
import { loginRedirectTarget, isAdmin } from '../src/lib/services/guards';
import type { Profile } from '../src/lib/types';

const p = (o: Partial<Profile>): Profile => ({ id: 'u', username: 'x', display_name: null, city: null, avatar_url: null, theme: null, first_name: null, last_name: null, fide_id: null, ffe_licence: null, chessbar_username: null, phone: null, contact_email: null, show_federation: true, show_chessbar: true, federation_data: null,  role: 'user', status: 'active', created_at: '', ...o });

describe('gardes d’accès (T233, T250)', () => {
  it('T233 : redirige vers /connexion avec le chemin demandé', () => {
    expect(loginRedirectTarget('/profil', '')).toBe('/connexion?retour=%2Fprofil');
    expect(loginRedirectTarget('/tournois', '?q=paris')).toBe('/connexion?retour=%2Ftournois%3Fq%3Dparis');
  });
  it('T250 : seul le rôle admin actif passe', () => {
    expect(isAdmin(p({ role: 'admin' }))).toBe(true);
    expect(isAdmin(p({ role: 'moderator' }))).toBe(false);
    expect(isAdmin(p({ role: 'user' }))).toBe(false);
    expect(isAdmin(p({ role: 'admin', status: 'suspended' }))).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });
});
