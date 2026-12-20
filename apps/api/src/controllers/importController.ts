import { Hono } from 'hono';
import { z } from 'zod';
import { requireAdmin, requireAuth, type AppEnv } from '../middlewares/auth';
import { validate } from '../schemas/event';
import type { ImportService } from '../services/importService';
import type { ProfileService } from '../services/profileService';
import type { TokenVerifier } from '../types';
import { readJson } from './http';

const bodySchema = z.discriminatedUnion('step', [
  z.object({ step: z.literal('list'), level: z.number().int().min(1).max(4) }).strict(),
  z.object({ step: z.literal('details'), limit: z.number().int().min(1).max(20).default(20) }).strict(),
]);

export function importController(imports: ImportService, profiles: ProfileService, verify: TokenVerifier) {
  const r = new Hono<AppEnv>();
  r.use('*', requireAuth(verify), requireAdmin(profiles));

  r.get('/status', async (c) => c.json(await imports.status()));

  r.post('/ffe', async (c) => {
    const body = validate(bodySchema, await readJson(c));
    return c.json(body.step === 'list' ? await imports.importList(body.level) : await imports.importDetails(body.limit));
  });

  return r;
}
