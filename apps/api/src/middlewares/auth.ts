import { createMiddleware } from 'hono/factory';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { AppError } from '../errors';
import type { TokenVerifier } from '../types';

export type AppEnv = { Variables: { userId?: string } };

/** Émetteur et URL des clés publiques (JWKS) d'un projet Supabase. */
export function supabaseAuthUrls(projectUrl: string) {
  const base = projectUrl.replace(/\/+$/, '');
  return { issuer: `${base}/auth/v1`, jwksUrl: `${base}/auth/v1/.well-known/jwks.json` };
}

/**
 * Vérifie un JWT Supabase signé en ES256 (clés asymétriques).
 * Seul ES256 est accepté : un jeton HS256 est refusé (anti « confusion d'algorithme »).
 */
export function createJwtVerifier(getKey: JWTVerifyGetKey, issuer: string): TokenVerifier {
  return async (token) => {
    const { payload } = await jwtVerify(token, getKey, {
      algorithms: ['ES256'],
      audience: 'authenticated',
      issuer,
    });
    if (!payload.sub) throw new Error('sub manquant');
    return { userId: payload.sub };
  };
}

// Le jeu de clés distant est gardé en mémoire de l'isolat Worker entre les requêtes.
const keySets = new Map<string, JWTVerifyGetKey>();

/** Vérificateur de production : clés publiques récupérées depuis le projet Supabase. */
export function createSupabaseVerifier(projectUrl: string): TokenVerifier {
  const { issuer, jwksUrl } = supabaseAuthUrls(projectUrl);
  let getKey = keySets.get(jwksUrl);
  if (!getKey) {
    getKey = createRemoteJWKSet(new URL(jwksUrl));
    keySets.set(jwksUrl, getKey);
  }
  return createJwtVerifier(getKey, issuer);
}

const bearer = (h: string | undefined) => h?.match(/^Bearer (.+)$/)?.[1];

export const requireAuth = (verify: TokenVerifier) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const t = bearer(c.req.header('authorization'));
    if (!t) throw new AppError(401, 'UNAUTHORIZED', 'Authentification requise');
    try {
      c.set('userId', (await verify(t)).userId);
    } catch {
      throw new AppError(401, 'UNAUTHORIZED', 'Jeton invalide ou expiré');
    }
    await next();
  });

/** Identifie l'utilisateur s'il fournit un jeton valide, sinon reste anonyme. */
export const optionalAuth = (verify: TokenVerifier) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const t = bearer(c.req.header('authorization'));
    if (t) {
      try {
        c.set('userId', (await verify(t)).userId);
      } catch {
        /* jeton invalide : traité comme anonyme */
      }
    }
    await next();
  });

/** Refuse les comptes suspendus ou sans profil (statut lu en base). */
export const requireActive = (profiles: { requireActive(id: string): Promise<unknown> }) =>
  createMiddleware<AppEnv>(async (c, next) => {
    await profiles.requireActive(c.get('userId')!);
    await next();
  });

/** Réserve la route aux admins (rôle lu en base, jamais dans le jeton). */
export const requireAdmin = (profiles: { assertAdmin(id: string): Promise<void> }) =>
  createMiddleware<AppEnv>(async (c, next) => {
    await profiles.assertAdmin(c.get('userId')!);
    await next();
  });
