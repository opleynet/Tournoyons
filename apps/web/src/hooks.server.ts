import type { Handle } from '@sveltejs/kit';
import { injectTheme, securityHeaders, themeFromCookie } from '$lib/server/security';

export const handle: Handle = async ({ event, resolve }) => {
  const theme = themeFromCookie(event.cookies.get('theme'));
  const response = await resolve(event, {
    transformPageChunk: ({ html }) => injectTheme(html, theme),
  });
  for (const [k, v] of Object.entries(securityHeaders())) response.headers.set(k, v);
  return response;
};
