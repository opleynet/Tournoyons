import { Hono } from 'hono';
import { requireAdmin, requireAuth, type AppEnv } from '../middlewares/auth';
import { validate, uuidSchema } from '../schemas/event';
import { adminListSchema, adminPatchSchema } from '../schemas/profile';
import type { ProfileService } from '../services/profileService';
import type { TokenVerifier } from '../types';
import { readJson } from './http';

export function adminController(profiles: ProfileService, verify: TokenVerifier) {
  const r = new Hono<AppEnv>();
  // Autorisation d'abord : un non-admin ne voit même pas les erreurs de validation.
  r.use('*', requireAuth(verify), requireAdmin(profiles));

  r.get('/', async (c) => c.json(await profiles.adminList(validate(adminListSchema, c.req.query()))));

  r.patch('/:id', async (c) => {
    const id = validate(uuidSchema, c.req.param('id'));
    const patch = validate(adminPatchSchema, await readJson(c));
    return c.json(await profiles.adminSetUser(c.get('userId')!, id, patch));
  });

  r.delete('/:id', async (c) => {
    const id = validate(uuidSchema, c.req.param('id'));
    await profiles.adminDelete(c.get('userId')!, id);
    return c.body(null, 204);
  });

  return r;
}
