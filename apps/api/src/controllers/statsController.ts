import { Hono } from 'hono';
import type { StatsService } from '../services/statsService';

/** Statistiques publiques : aucune authentification, aucune donnée personnelle. */
export function statsController(service: StatsService) {
  const r = new Hono();
  r.get('/', async (c) => {
    const stats = await service.getStats();
    c.header('Cache-Control', 'public, max-age=15');
    return c.json(stats);
  });
  return r;
}
