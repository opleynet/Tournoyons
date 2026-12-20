import { handleRequest, handleScheduled, type Env } from './worker';

export default {
  fetch: (req: Request, env: Env) => handleRequest(req, env),
  // Déclencheur Cloudflare (cron) : voir wrangler.toml
  scheduled: (event: { scheduledTime?: number }, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) => {
    ctx.waitUntil(handleScheduled(env, event.scheduledTime ? new Date(event.scheduledTime) : new Date()));
  },
};
