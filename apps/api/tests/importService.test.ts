import { describe, expect, it, vi } from 'vitest';
import { ImportService } from '../src/services/importService';
import type { FfeTournamentClient } from '../src/services/ffeTournamentClient';
import type { TournamentCard, TournamentListRow } from '../src/services/ffeTournamentParsers';
import { InMemoryImportRepository } from './inMemoryImportRepository';

const row = (n: number): TournamentListRow => ({ ref: String(n), city: `V${n}`, department: '69', name: `Open ${n}`, start_date: '2027-01-10' });
const card = (o: Partial<TournamentCard> = {}): TournamentCard => ({
  name: 'Open 1 (fiche)', city: 'LYON', department: '69', start_date: '2027-01-10', end_date: '2027-01-12', rounds: 5,
  time_control: '90\' + [30\'\']', pairing: 'Suisse', organizer: 'Club', referee: null, address: '1 rue X', contact: null,
  fee_senior: '20 €', fee_junior: null, announcement: 'Annonce', ...o,
});
const client = (rows: TournamentListRow[] = [], cards: Record<string, TournamentCard | null> = {}): FfeTournamentClient => ({
  fetchList: vi.fn(async () => rows),
  fetchCard: vi.fn(async (ref: string) => (ref in cards ? cards[ref]! : card())),
});
const NOW = () => new Date('2026-12-20T12:00:00Z');

describe('ImportService.importList', () => {
  it('T931 : transforme les lignes (cadence du niveau, lien FFE, publié par la base)', async () => {
    const repo = new InMemoryImportRepository();
    const r = await new ImportService(repo, client([row(1), row(2)]), NOW).importList(1);
    expect(r).toEqual({ found: 2, inserted: 2, updated: 0 });
    expect(repo.rows.get('1')).toMatchObject({
      name: 'Open 1', city: 'V1', start_date: '2027-01-10', end_date: '2027-01-10', cadence: 'classic',
      website_url: 'https://www.echecs.asso.fr/FicheTournoi.aspx?Ref=1', has_details: false,
    });
  });
  it('T931b : département normalisé et région déduite (liste)', async () => {
    const repo = new InMemoryImportRepository();
    const rows = [{ ...row(1), department: '69' }, { ...row(2), department: '1' }, { ...row(3), department: '2a' }, { ...row(4), department: '99' }, { ...row(5), department: '' }];
    await new ImportService(repo, client(rows), NOW).importList(1);
    const z = (ref: string) => [repo.rows.get(ref)!.department, repo.rows.get(ref)!.region];
    expect([z('1'), z('2'), z('3'), z('4'), z('5')]).toEqual([['69', '84'], ['01', '84'], ['2A', '94'], [null, null], [null, null]]);
  });
  it('T932 : niveau blitz → blitz ; niveau rapide → rapid', async () => {
    const repo = new InMemoryImportRepository();
    await new ImportService(repo, client([row(7)]), NOW).importList(4);
    await new ImportService(repo, client([row(8)]), NOW).importList(3);
    expect(repo.rows.get('7')!.cadence).toBe('blitz');
    expect(repo.rows.get('8')!.cadence).toBe('rapid');
  });
  it('T933 : réimport → mises à jour, pas de doublon', async () => {
    const repo = new InMemoryImportRepository();
    const s = new ImportService(repo, client([row(1)]), NOW);
    await s.importList(1);
    expect(await s.importList(1)).toEqual({ found: 1, inserted: 0, updated: 1 });
    expect(repo.rows.size).toBe(1);
  });
  it('T934 : par paquets de 200 lignes', async () => {
    const repo = new InMemoryImportRepository();
    await new ImportService(repo, client(Array.from({ length: 450 }, (_, i) => row(i + 1))), NOW).importList(3);
    expect(repo.calls.map((c) => c.length)).toEqual([200, 200, 50]);
  });
  it('T935 : niveau invalide → 400, aucun appel', async () => {
    const c = client();
    await expect(new ImportService(new InMemoryImportRepository(), c, NOW).importList(9)).rejects.toMatchObject({ status: 400 });
    expect(c.fetchList).not.toHaveBeenCalled();
  });
  it('T936 : erreur du client FFE remontée telle quelle', async () => {
    const c = client();
    (c.fetchList as ReturnType<typeof vi.fn>).mockRejectedValue(Object.assign(new Error('x'), { status: 502, code: 'FFE_UNAVAILABLE' }));
    await expect(new ImportService(new InMemoryImportRepository(), c, NOW).importList(1)).rejects.toMatchObject({ code: 'FFE_UNAVAILABLE' });
  });
});

describe('ImportService.importDetails', () => {
  async function seeded(cards: Record<string, TournamentCard | null> = {}) {
    const repo = new InMemoryImportRepository();
    const c = client([row(1), row(2), row(3)], cards);
    const s = new ImportService(repo, c, NOW);
    await s.importList(1);
    return { repo, c, s };
  }
  it('T937 : complète les fiches (dates, rondes, adresse, annonce…)', async () => {
    const { repo, s } = await seeded();
    const r = await s.importDetails(10);
    expect(r).toMatchObject({ processed: 3, missing: 0 });
    expect(repo.rows.get('1')).toMatchObject({ department: '69', region: '84', end_date: '2027-01-12', rounds: 5, address: '1 rue X', description: 'Annonce', has_details: true, cadence: 'classic' });
  });
  it('T938 : limite par appel (20 maximum)', async () => {
    const repo = new InMemoryImportRepository();
    const s = new ImportService(repo, client(Array.from({ length: 30 }, (_, i) => row(i + 1))), NOW);
    await s.importList(3);
    expect((await s.importDetails(500)).processed).toBe(20);
    expect((await s.importDetails(500)).processed).toBe(10);
    expect((await s.importDetails(500)).processed).toBe(0);
  });
  it('T939 : fiche introuvable → marquée vue avec les données de liste (pas de boucle)', async () => {
    const { repo, s } = await seeded({ '2': null });
    const r = await s.importDetails(10);
    expect(r.missing).toBe(1);
    expect(repo.rows.get('2')).toMatchObject({ name: 'Open 2', end_date: '2027-01-10', has_details: true });
    expect((await s.importDetails(10)).processed).toBe(0);
  });
  it('T940 : rien à compléter → aucun appel FFE ni écriture', async () => {
    const repo = new InMemoryImportRepository();
    const c = client();
    expect(await new ImportService(repo, c, NOW).importDetails(10)).toEqual({ processed: 0, updated: 0, missing: 0 });
    expect(c.fetchCard).not.toHaveBeenCalled();
  });
});

describe('ImportService.importAll', () => {
  it('T941 : 4 listes puis fiches jusqu’à épuisement', async () => {
    const repo = new InMemoryImportRepository();
    const c = client([row(1), row(2)]);
    const r = await new ImportService(repo, c, NOW).importAll();
    expect(r.lists.map((l) => l.level)).toEqual([1, 2, 3, 4]);
    expect(r.details_processed).toBe(2);
    expect([...repo.rows.values()].every((x) => x.has_details)).toBe(true);
  });
  it('T942 : plafond de lots', async () => {
    const repo = new InMemoryImportRepository();
    const s = new ImportService(repo, client(Array.from({ length: 100 }, (_, i) => row(i + 1))), NOW);
    expect((await s.importAll(2)).details_processed).toBe(40);
  });
});

describe('ImportService.tick', () => {
  it('T943b : pas 0–3 = listes des niveaux 1–4 ; ensuite fiches', async () => {
    const repo = new InMemoryImportRepository();
    const c = client([row(1)]);
    const s = new ImportService(repo, c, NOW);
    for (const [slot, level] of [[0, 1], [1, 2], [2, 3], [3, 4]] as const) {
      expect(await s.tick(slot)).toMatchObject({ step: 'list' });
      expect((c.fetchList as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0]).toBe(level);
    }
    expect(await s.tick(4)).toMatchObject({ step: 'details', processed: 1 });
    expect(await s.tick(-3)).toMatchObject({ step: 'details' });
  });
});
