import { handleRequest, type Env } from './worker';

export default {
  fetch: (req: Request, env: Env) => handleRequest(req, env),
};
