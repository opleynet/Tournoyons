import { apiBase } from '$lib/api/apiBase';
import { createApiClient, ApiError } from '$lib/api/client';
import { withOrigin } from '$lib/api/withOrigin';
import { parseFilters } from '$lib/services/filters';
import { todayParis } from '$lib/services/today';
import type { FranceGeo } from '$lib/types';

export const load = async ({ fetch, url, parent }) => {
  const { sport } = await parent();
  fetch = withOrigin(fetch, url.origin);
  const filters = parseFilters(url.searchParams, todayParis());
  const api = createApiClient({ baseUrl: apiBase(), getToken: async () => null, fetch });
  // La liste des régions sert seulement aux menus : si elle manque, la recherche reste possible.
  const geo: FranceGeo | null = await api.getGeoFrance().catch(() => null);
  try {
    return { filters, geo, hasParams: url.search !== '', result: await api.searchEvents({ ...filters, sport }), error: null as string | null };
  } catch (e) {
    return { filters, geo, hasParams: url.search !== '', result: null, error: e instanceof ApiError ? e.message : 'Erreur inattendue.' };
  }
};
