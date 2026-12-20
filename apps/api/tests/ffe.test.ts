import { describe, expect, it, vi } from 'vitest';
import liste from './fixtures/ffe-liste.html?raw';
import fiche from './fixtures/ffe-fiche.html?raw';
import ficheSans from './fixtures/ffe-fiche-sans-fide.html?raw';
import { createFfeClient, parseFfeList, parseFfeCard } from '../src/services/ffeClient';

const resp = (body: string, status = 200) => new Response(body, { status });

describe('lecture FFE', () => {
  it('[T800] liste : la ligne de la licence demandée, classements et statuts', () => {
    expect(parseFfeList(liste, 'J03290')).toEqual({
      licence: 'J03290', name: 'DUPONT Marie', affiliation: 'A', ffe_id: '555123', category: 'SenF', club: 'CE Vitrolles',
      ratings: { standard: 1889, rapid: 1948, blitz: 2140 }, rating_status: { standard: 'F', rapid: 'F', blitz: 'N' },
    });
  });
  it('[T801] liste : cases vides → null ; la licence est comparée sans tenir compte de la casse', () => {
    const r = parseFfeList(liste, 'k99999')!;
    expect(r.ratings).toEqual({ standard: 1500, rapid: null, blitz: null });
    expect(r.rating_status.standard).toBe('E');
  });
  it('[T802] liste : licence absente ou page inattendue → null', () => {
    expect(parseFfeList(liste, 'Z00000')).toBeNull();
    expect(parseFfeList('<html>erreur</html>', 'J03290')).toBeNull();
  });
  it('[T803] fiche : numéro FIDE trouvé (zéros initiaux retirés)', () => {
    expect(parseFfeCard(fiche)).toEqual({ fide_id: '623750' });
  });
  it('[T804] fiche sans lien FIDE → fide_id null', () => {
    expect(parseFfeCard(ficheSans)).toEqual({ fide_id: null });
  });
});

describe('client FFE', () => {
  it('[T810] une recherche par licence (POST), puis la fiche : renvoie fiche + numéro FIDE', async () => {
    const f = vi.fn().mockResolvedValueOnce(resp(liste)).mockResolvedValueOnce(resp(fiche));
    const out = await createFfeClient(f as never).fetchFfe('J03290');
    expect(f.mock.calls[0]![0]).toBe('https://www.echecs.asso.fr/ListeJoueurs.aspx?Action=FFE');
    expect(f.mock.calls[0]![1]).toMatchObject({ method: 'POST', redirect: 'manual' });
    expect(String(f.mock.calls[0]![1].body)).toBe('JoueurNom=J03290');
    expect(f.mock.calls[1]![0]).toBe('https://www.echecs.asso.fr/FicheJoueur.aspx?Id=555123');
    expect(out.fide_id).toBe('623750');
    expect(out.record).toMatchObject({ source: 'FFE', source_url: 'https://www.echecs.asso.fr/FicheJoueur.aspx?Id=555123', licence: 'J03290', name: 'DUPONT Marie', club: 'CE Vitrolles' });
  });
  it.each(['', 'a b', 'K1', 'x'.repeat(13), 'J03290&Action=X', "J03290'"])('[T811] licence invalide %j : refusée sans appel réseau', async (l) => {
    const f = vi.fn();
    await expect(createFfeClient(f as never).fetchFfe(l)).rejects.toMatchObject({ status: 400, code: 'INVALID_FFE_LICENCE' });
    expect(f).not.toHaveBeenCalled();
  });
  it('[T812] licence inconnue de la FFE → 404 FFE_NOT_FOUND', async () => {
    const f = vi.fn().mockResolvedValue(resp(liste));
    await expect(createFfeClient(f as never).fetchFfe('Z00000')).rejects.toMatchObject({ status: 404, code: 'FFE_NOT_FOUND' });
  });
  it('[T813] site FFE injoignable ou en erreur → 502 FFE_UNAVAILABLE', async () => {
    await expect(createFfeClient(vi.fn().mockRejectedValue(new Error('x')) as never).fetchFfe('J03290')).rejects.toMatchObject({ code: 'FFE_UNAVAILABLE' });
    await expect(createFfeClient(vi.fn().mockResolvedValue(resp('', 503)) as never).fetchFfe('J03290')).rejects.toMatchObject({ code: 'FFE_UNAVAILABLE' });
  });
  it('[T814] page inattendue → 502 FFE_UNREADABLE', async () => {
    await expect(createFfeClient(vi.fn().mockResolvedValue(resp('<html>maintenance</html>')) as never).fetchFfe('J03290')).rejects.toMatchObject({ code: 'FFE_UNREADABLE' });
  });
  it('[T815] la fiche en panne ne fait pas perdre la ligne de liste : numéro FIDE inconnu (null)', async () => {
    const f = vi.fn().mockResolvedValueOnce(resp(liste)).mockRejectedValueOnce(new Error('x'));
    const out = await createFfeClient(f as never).fetchFfe('J03290');
    expect(out.fide_id).toBeNull();
    expect(out.record.ratings.standard).toBe(1889);
  });
  it('[T816] réponse démesurée refusée', async () => {
    await expect(createFfeClient(vi.fn().mockResolvedValue(resp('x'.repeat(3_000_000))) as never).fetchFfe('J03290')).rejects.toMatchObject({ code: 'FFE_UNREADABLE' });
  });
});
