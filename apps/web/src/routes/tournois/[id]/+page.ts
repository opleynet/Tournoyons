import { error } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';
import { createApiClient, ApiError } from '$lib/api/client';
import { withOrigin } from '$lib/api/withOrigin';

export const load = async ({ fetch, params, url }) => {
  fetch = withOrigin(fetch, url.origin);
  const api = createApiClient({ baseUrl: env.PUBLIC_API_URL ?? '', getToken: async () => null, fetch });
  try {
    return { event: await api.getEvent(params.id) };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) error(404, 'Tournoi introuvable');
    error(502, 'Le service est momentanément indisponible');
  }
};
