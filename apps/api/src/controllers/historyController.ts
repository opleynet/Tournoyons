import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../schemas/event';
import { requireAuth, type AppEnv } from '../middlewares/auth';
import type { HistoryService } from '../services/historyService';
import type { TokenVerifier } from '../types';

const pageSchema = z.coerce.number().int().min(1).max(1000).default(1);

/** Historique du membre connecté (monté sur /me/history). */
export function historyController(service: HistoryService, verifyToken: TokenVerifier) {
  const r = new Hono<AppEnv>();
  r.use('*', requireAuth(verifyToken));
  r.get('/:section', async (c) => {
    const page = validate(pageSchema, c.req.query('page'));
    return c.json(await service.list(c.get('userId')!, c.req.param('section'), page));
  });
  return r;
}
