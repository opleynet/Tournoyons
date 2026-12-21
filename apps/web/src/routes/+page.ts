import { apiBase } from '$lib/api/apiBase';
import { createApiClient, ApiError } from '$lib/api/client';
import { withOrigin } from '$lib/api/withOrigin';

export const load = async ({ fetch, url, parent }) => {
  const { sport } = await parent();
  const api = createApiClient({ baseUrl: apiBase(), getToken: async () => null, fetch: withOrigin(fetch, url.origin) });
  try {
    return { stats: await api.getStats(sport), error: null as string | null };
  } catch (e) {
    return { stats: null, error: e instanceof ApiError ? e.message : 'Erreur inattendue.' };
  }
};
