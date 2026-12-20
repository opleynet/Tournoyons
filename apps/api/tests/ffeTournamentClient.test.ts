import { describe, expect, it, vi } from 'vitest';
import liste from './fixtures/ffe-tournois-liste.html?raw';
import listeFin from './fixtures/ffe-tournois-liste-fin.html?raw';
import fiche from './fixtures/ffe-tournoi-fiche.html?raw';
import { createFfeTournamentClient } from '../src/services/ffeTournamentClient';

const NOW = new Date('2026-12-20T12:00:00Z');
const html = (b: string, status = 200) => new Response(b, { status });
const page = (refs: number[], next: 'd' | number | null, pages = [1, 2, 3]) =>
  liste
    .replace(/<tr class="liste_(?:clair|fonce)">[\s\S]*<\/table><\/form>/, refs.map((r) => `<tr class="liste_clair"><td>${r}</td><td>V</td><td>01</td><td><a href="FicheTournoi.aspx?Ref=${r}">N${r}</a></td><td>3 déc.</td><td>FFE</td></tr>`).join('') + '</table></form>')
    .replace(/(<a href="javascript:__doPostBack[^\n]*\n)+/, pages.map((p) => `<a href="javascript:__doPostBack('ctl00$ContentPlaceHolderMain$PagerHeader','${p}')">${p}</a>`).join('') + (next === 'd' ? `<a href="javascript:__doPostBack('ctl00$ContentPlaceHolderMain$PagerHeader','d')">»</a>` : ''));

describe('client FFE tournois', () => {
  it('T923 : une seule page → un seul appel GET, adresse fixe', async () => {
    const f = vi.fn(async () => html(listeFin.replace(/<a href="javascript[^\n]*\n/g, '')));
    const rows = await createFfeTournamentClient(f as unknown as typeof fetch).fetchList(1, NOW);
    expect(rows.map((r) => r.ref)).toEqual(['72288', '73129', '73900']);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://www.echecs.asso.fr/ListeTournois.aspx?Action=ANNONCE&Level=1');
    expect(init.redirect).toBe('manual');
  });
  it('T924 : suit les pages suivantes avec les champs cachés et la cible du pager', async () => {
    const calls: { url: string; body?: string }[] = [];
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body?.toString() });
      if (!init?.body) return html(page([1, 2], null, [1, 2]));
      return html(page([3], null, [1, 2]));
    });
    const rows = await createFfeTournamentClient(f as unknown as typeof fetch).fetchList(3, NOW);
    expect(rows.map((r) => r.ref)).toEqual(['1', '2', '3']);
    expect(calls).toHaveLength(2);
    const body = new URLSearchParams(calls[1]!.body);
    expect(body.get('__EVENTTARGET')).toBe('ctl00$ContentPlaceHolderMain$PagerHeader');
    expect(body.get('__EVENTARGUMENT')).toBe('2');
    expect(body.get('__VIEWSTATE')).toBe('/wEPDwUKLTI1+abc==');
    expect(calls[1]!.url).toContain('Level=3');
  });
  it('T925 : s’arrête quand une page n’apporte aucune ligne nouvelle', async () => {
    const f = vi.fn(async () => html(page([1, 2], null, [1, 2, 3])));
    const rows = await createFfeTournamentClient(f as unknown as typeof fetch).fetchList(1, NOW);
    expect(rows).toHaveLength(2);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('T926 : plafond de pages (30) et d’appels', async () => {
    let n = 0;
    const f = vi.fn(async () => html(page([++n * 10 + 1], null, Array.from({ length: 200 }, (_, i) => i + 1))));
    await createFfeTournamentClient(f as unknown as typeof fetch).fetchList(1, NOW);
    expect(f.mock.calls.length).toBeLessThanOrEqual(30);
  });
  it('T927 : réseau coupé → FFE_UNAVAILABLE', async () => {
    const f = vi.fn(async () => { throw new Error('boom'); });
    await expect(createFfeTournamentClient(f as unknown as typeof fetch).fetchList(1, NOW)).rejects.toMatchObject({ status: 502, code: 'FFE_UNAVAILABLE' });
  });
  it('T928 : statut ≠ 200 → FFE_UNAVAILABLE ; page sans tableau → FFE_UNREADABLE', async () => {
    await expect(createFfeTournamentClient((async () => html('x', 503)) as unknown as typeof fetch).fetchList(1, NOW)).rejects.toMatchObject({ code: 'FFE_UNAVAILABLE' });
    await expect(createFfeTournamentClient((async () => html('<html>rien</html>')) as unknown as typeof fetch).fetchList(1, NOW)).rejects.toMatchObject({ code: 'FFE_UNREADABLE' });
  });
  it('T929 : niveau invalide → 400', async () => {
    await expect(createFfeTournamentClient(vi.fn() as unknown as typeof fetch).fetchList(7 as never, NOW)).rejects.toMatchObject({ status: 400 });
  });
  it('T930 : fiche lue ; Ref non numérique refusée sans appel', async () => {
    const f = vi.fn(async () => html(fiche));
    const c = createFfeTournamentClient(f as unknown as typeof fetch);
    expect((await c.fetchCard('73638'))?.name).toContain('Rueil');
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe('https://www.echecs.asso.fr/FicheTournoi.aspx?Ref=73638');
    await expect(c.fetchCard('../x')).rejects.toMatchObject({ status: 400 });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('T931 : fiche illisible ou absente → null ; indisponible → erreur', async () => {
    expect(await createFfeTournamentClient((async () => html('<html></html>')) as unknown as typeof fetch).fetchCard('1')).toBeNull();
    expect(await createFfeTournamentClient((async () => html('', 404)) as unknown as typeof fetch).fetchCard('1')).toBeNull();
    await expect(createFfeTournamentClient((async () => html('', 500)) as unknown as typeof fetch).fetchCard('1')).rejects.toMatchObject({ code: 'FFE_UNAVAILABLE' });
  });
});
