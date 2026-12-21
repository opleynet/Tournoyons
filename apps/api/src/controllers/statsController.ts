import { Hono } from 'hono';
import { z } from 'zod';
import type { StatsService } from '../services/statsService';
import { SPORTS } from '../types';
import { validate } from '../schemas/event';

/** Statistiques publiques : aucune authentification, aucune donnée personnelle. */
export function statsController(service: StatsService) {
  const r = new Hono();
  r.get('/', async (c) => {
    const { sport } = validate(z.object({ sport: z.enum(SPORTS).default('chess') }), c.req.query());
    const stats = await service.getStats(sport);
    c.header('Cache-Control', 'public, max-age=15');
    return c.json(stats);
  });
  return r;
}
