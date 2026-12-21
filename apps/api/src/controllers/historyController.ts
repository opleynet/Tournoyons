import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../schemas/event';
import { requireAuth, type AppEnv } from '../middlewares/auth';
import type { HistoryService } from '../services/historyService';
import { SPORTS, type TokenVerifier } from '../types';

const pageSchema = z.coerce.number().int().min(1).max(1000).default(1);

/** Historique du membre connecté (monté sur /me/history). */
export function historyController(service: HistoryService, verifyToken: TokenVerifier) {
  const r = new Hono<AppEnv>();
  r.use('*', requireAuth(verifyToken));
  r.get('/:section', async (c) => {
    const page = validate(pageSchema, c.req.query('page'));
    const sport = validate(z.enum(SPORTS).default('chess'), c.req.query('sport'));
    return c.json(await service.list(c.get('userId')!, c.req.param('section'), page, sport));
  });
  return r;
}
