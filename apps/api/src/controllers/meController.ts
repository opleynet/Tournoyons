import { Hono } from 'hono';
import { requireAuth, type AppEnv } from '../middlewares/auth';
import { updateProfileSchema } from '../schemas/profile';
import { validate } from '../schemas/event';
import type { ProfileService } from '../services/profileService';
import type { TokenVerifier } from '../types';
import { readJson } from './http';

export function meController(profiles: ProfileService, verify: TokenVerifier) {
  const r = new Hono<AppEnv>();
  r.use('*', requireAuth(verify));

  r.get('/', async (c) => c.json(await profiles.getMe(c.get('userId')!)));

  r.patch('/', async (c) => {
    const patch = validate(updateProfileSchema, await readJson(c));
    return c.json(await profiles.updateMe(c.get('userId')!, patch));
  });

  r.post('/federation/refresh', async (c) => c.json(await profiles.refreshFederation(c.get('userId')!)));

  r.delete('/', async (c) => {
    await profiles.deleteMe(c.get('userId')!);
    return c.body(null, 204);
  });

  return r;
}
