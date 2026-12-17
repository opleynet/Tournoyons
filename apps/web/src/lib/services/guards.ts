import type { Profile } from '../types';

export const loginRedirectTarget = (pathname: string, search: string): string =>
  `/connexion?retour=${encodeURIComponent(pathname + search)}`;

export const isAdmin = (p: Profile | null | undefined): boolean => !!p && p.role === 'admin' && p.status === 'active';
