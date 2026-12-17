import { createMiddleware } from 'hono/factory';
import { jwtVerify } from 'jose';
import { AppError } from '../errors';
import type { TokenVerifier } from '../types';

export type AppEnv = { Variables: { userId?: string } };

/** Vérifie un JWT Supabase (HS256). Pour les projets à clés asymétriques : remplacer par createRemoteJWKSet. */
export function createJwtVerifier(secret: string): TokenVerifier {
  const key = new TextEncoder().encode(secret);
  return async (token) => {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'], audience: 'authenticated' });
    if (!payload.sub) throw new Error('sub manquant');
    return { userId: payload.sub };
  };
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
