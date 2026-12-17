import { describe, it, expect, vi } from 'vitest';
import { withOrigin } from '../src/lib/api/withOrigin';

describe('withOrigin (rendu serveur)', () => {
  it('ajoute l’en-tête Origin du site, en conservant les autres en-têtes', async () => {
    const base = vi.fn().mockResolvedValue(new Response('{}'));
    await withOrigin(base as unknown as typeof fetch, 'https://site.dev')('https://api.dev/events/search', { headers: { Accept: 'x' } });
    const init = base.mock.calls[0]![1];
    expect(new Headers(init.headers).get('origin')).toBe('https://site.dev');
    expect(new Headers(init.headers).get('accept')).toBe('x');
  });
  it('transmet l’URL et les autres options inchangées', async () => {
    const base = vi.fn().mockResolvedValue(new Response('{}'));
    await withOrigin(base as unknown as typeof fetch, 'https://site.dev')('https://api.dev/me', { method: 'PATCH' });
    expect(base.mock.calls[0]![0]).toBe('https://api.dev/me');
    expect(base.mock.calls[0]![1].method).toBe('PATCH');
  });
});
