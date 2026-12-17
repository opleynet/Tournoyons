import { Hono, type MiddlewareHandler } from 'hono';
import { AppError } from '../errors';
import { optionalAuth, requireAuth, type AppEnv } from '../middlewares/auth';
import { createEventSchema, searchQuerySchema, uuidSchema, validate } from '../schemas/event';
import type { EventService } from '../services/eventService';
import type { TokenVerifier } from '../types';

export function eventController(service: EventService, verify: TokenVerifier, active: MiddlewareHandler<AppEnv>) {
  const r = new Hono<AppEnv>();

  // /search doit être déclarée avant /:id
  r.get('/search', async (c) => {
    const params = validate(searchQuerySchema, c.req.query());
    return c.json(await service.search(params));
  });

  r.get('/:id', optionalAuth(verify), async (c) => {
    const id = validate(uuidSchema, c.req.param('id'));
    return c.json(await service.getById(id, c.get('userId')));
  });

  r.post('/', requireAuth(verify), active, async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      throw new AppError(400, 'INVALID_JSON', 'Corps JSON invalide');
    }
    const input = validate(createEventSchema, body);
    return c.json(await service.create(input, c.get('userId')!), 201);
  });

  return r;
}
