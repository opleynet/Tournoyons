import { env } from '$env/dynamic/public';
import { createApiClient, ApiError } from '$lib/api/client';
import { withOrigin } from '$lib/api/withOrigin';

export const load = async ({ fetch, url }) => {
  const api = createApiClient({ baseUrl: env.PUBLIC_API_URL ?? '', getToken: async () => null, fetch: withOrigin(fetch, url.origin) });
  try {
    return { stats: await api.getStats(), error: null as string | null };
  } catch (e) {
    return { stats: null, error: e instanceof ApiError ? e.message : 'Erreur inattendue.' };
  }
};
