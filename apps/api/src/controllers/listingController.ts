import { Hono } from 'hono';
import { requireAuth, type AppEnv } from '../middlewares/auth';
import { uuidSchema, validate } from '../schemas/event';
import { createListingSchema, farePreviewSchema, listingSearchSchema, listQuerySchema, replySchema, requestSchema, statusSchema, staySchema } from '../schemas/listing';
import type { ListingService } from '../services/listingService';
import type { TokenVerifier } from '../types';
import { readJson } from './http';

/** Annonces de covoiturage et d'hébergement : toutes les routes exigent un membre connecté (le statut est relu en base). */
export function listingController(service: ListingService, verify: TokenVerifier) {
  const r = new Hono<AppEnv>();
  for (const path of ['/events/:eventId/listings', '/events/:eventId/fare-preview', '/listings', '/listings/*', '/replies/*', '/requests/*', '/stay-requests/*']) r.use(path, requireAuth(verify));
  const me = (c: { get(k: 'userId'): string | undefined }) => c.get('userId')!;

  r.get('/listings', async (c) => c.json(await service.search(me(c), validate(listingSearchSchema, c.req.query()))));

  r.get('/events/:eventId/listings', async (c) =>
    c.json(await service.list(me(c), validate(uuidSchema, c.req.param('eventId')), validate(listQuerySchema, c.req.query()).kind)));

  r.get('/events/:eventId/fare-preview', async (c) => {
    const eventId = validate(uuidSchema, c.req.param('eventId'));
    const q = validate(farePreviewSchema, { city: c.req.query('city'), stop: c.req.queries('stop'), seats: c.req.query('seats'), km: c.req.query('km') });
    return c.json(await service.previewFares(me(c), eventId, { city: q.city, stops: q.stop, seats: q.seats, kmCostCents: q.km }));
  });

  r.post('/events/:eventId/listings', async (c) => {
    const eventId = validate(uuidSchema, c.req.param('eventId'));
    const input = validate(createListingSchema, await readJson(c));
    return c.json(await service.create(me(c), eventId, input), 201);
  });

  r.get('/listings/:id', async (c) => c.json(await service.detail(me(c), validate(uuidSchema, c.req.param('id')))));

  r.patch('/listings/:id', async (c) => {
    const id = validate(uuidSchema, c.req.param('id'));
    return c.json(await service.setStatus(me(c), id, validate(statusSchema, await readJson(c)).status));
  });

  r.delete('/listings/:id', async (c) => {
    await service.remove(me(c), validate(uuidSchema, c.req.param('id')));
    return c.body(null, 204);
  });

  r.post('/listings/:id/replies', async (c) => {
    const id = validate(uuidSchema, c.req.param('id'));
    return c.json(await service.reply(me(c), id, validate(replySchema, await readJson(c)).body), 201);
  });

  r.post('/listings/:id/requests', async (c) => {
    const id = validate(uuidSchema, c.req.param('id'));
    return c.json(await service.requestSeat(me(c), id, validate(requestSchema, await readJson(c))), 201);
  });
  r.post('/requests/:id/accept', async (c) => c.json(await service.acceptRequest(me(c), validate(uuidSchema, c.req.param('id')))));
  r.post('/requests/:id/decline', async (c) => c.json(await service.declineRequest(me(c), validate(uuidSchema, c.req.param('id')))));
  r.delete('/requests/:id', async (c) => {
    await service.withdrawRequest(me(c), validate(uuidSchema, c.req.param('id')));
    return c.body(null, 204);
  });

  r.post('/listings/:id/stay-requests', async (c) => {
    const id = validate(uuidSchema, c.req.param('id'));
    return c.json(await service.requestStay(me(c), id, validate(staySchema, await readJson(c))), 201);
  });
  r.post('/stay-requests/:id/accept', async (c) => c.json(await service.acceptStay(me(c), validate(uuidSchema, c.req.param('id')))));
  r.post('/stay-requests/:id/decline', async (c) => c.json(await service.declineStay(me(c), validate(uuidSchema, c.req.param('id')))));
  r.delete('/stay-requests/:id', async (c) => {
    await service.withdrawStay(me(c), validate(uuidSchema, c.req.param('id')));
    return c.body(null, 204);
  });

  r.delete('/replies/:id', async (c) => {
    await service.removeReply(me(c), validate(uuidSchema, c.req.param('id')));
    return c.body(null, 204);
  });

  return r;
}
