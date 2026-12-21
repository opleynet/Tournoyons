/** Directives CSP (utilisées par svelte.config.js, testées dans tests/security.test.ts). */
const origin = (u) => {
  try {
    return u ? new URL(u).origin : null;
  } catch {
    return null;
  }
};

export function buildCspDirectives({ apiUrl, supabaseUrl }) {
  const connect = ["'self'", origin(apiUrl), origin(supabaseUrl)].filter(Boolean);
  return {
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'font-src': ["'self'"],
    'connect-src': connect,
    'manifest-src': ["'self'"],
    'worker-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
}
