/**
 * Lors du rendu serveur, la requête n'a pas d'en-tête Origin (c'est le navigateur qui l'ajoute).
 * On l'ajoute pour que l'API réponde avec l'en-tête CORS que SvelteKit vérifie.
 */
export const withOrigin =
  (base: typeof fetch, origin: string): typeof fetch =>
  (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set('Origin', origin);
    return base(input, { ...init, headers });
  };
