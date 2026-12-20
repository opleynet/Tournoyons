import { apiBase } from '$lib/api/apiBase';
import { createApiClient, ApiError } from '$lib/api/client';
import { withOrigin } from '$lib/api/withOrigin';
import { parseFilters } from '$lib/services/filters';

export const load = async ({ fetch, url }) => {
  fetch = withOrigin(fetch, url.origin);
  const filters = parseFilters(url.searchParams);
  const api = createApiClient({ baseUrl: apiBase(), getToken: async () => null, fetch });
  try {
    return { filters, result: await api.searchEvents(filters), error: null as string | null };
  } catch (e) {
    return { filters, result: null, error: e instanceof ApiError ? e.message : 'Erreur inattendue.' };
  }
};
