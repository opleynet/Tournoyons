import { Hono } from 'hono';
import { z } from 'zod';
import { AppError } from '../errors';
import type { CityService } from '../services/cityService';

const querySchema = z.object({ q: z.string().max(60) });

/** Recherche de communes : publique, sans donnée personnelle, mise en cache une heure. */
export function cityController(service: CityService) {
  const r = new Hono();
  r.get('/', async (c) => {
    const parsed = querySchema.safeParse({ q: c.req.query('q') ?? '' });
    if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Recherche trop longue (60 caractères au maximum)');
    const cities = await service.search(parsed.data.q);
    c.header('Cache-Control', 'public, max-age=3600');
    return c.json(cities);
  });
  return r;
}
