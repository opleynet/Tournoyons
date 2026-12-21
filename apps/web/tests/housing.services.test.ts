import { describe, it, expect, vi } from 'vitest';
import { createApiClient } from '../src/lib/api/client';
import { housingSummary, nightPriceLabel, nightsBetween, stayTotalLabel, thumbOf } from '../src/lib/services/stay';
import { checkPhotoFile, photoPath, publishWithPhotos, uploadListingPhotos } from '../src/lib/services/photos';
import type { ListingInput } from '../src/lib/types';

const file = (name = 'a.jpg', type = 'image/jpeg', size = 1000) => new File([new Uint8Array(size)], name, { type });
const input: ListingInput = { kind: 'housing', mode: 'offer', city: 'Lyon', date_from: '2027-03-09', date_to: '2027-03-12', seats: 2, address: '12 rue X, Lyon', bedrooms: 1, beds: 1 };

describe('services du logement', () => {
  it('T2100 : nuits entre deux dates (jour de départ exclu, changement d’heure sans effet)', () => {
    expect(nightsBetween('2027-03-10', '2027-03-12')).toBe(2);
    expect(nightsBetween('2027-03-10', '2027-03-10')).toBe(0);
    expect(nightsBetween('2027-03-12', '2027-03-10')).toBe(0);
    expect(nightsBetween('2027-03-27', '2027-03-29')).toBe(2);
  });
  it('T2101 : résumé du logement', () => {
    expect(housingSummary({ bedrooms: 2, beds: 3, area_m2: 45 })).toBe('2 chambres · 3 lits · 45 m²');
    expect(housingSummary({ bedrooms: 0, beds: 1 })).toBe('Studio · 1 lit');
    expect(housingSummary({ bedrooms: 1, beds: 1, area_m2: null })).toBe('1 chambre · 1 lit');
    expect(housingSummary({})).toBe('');
  });
  it('T2102 : prix par nuit et par personne', () => {
    expect(nightPriceLabel(null)).toBe('Prix à discuter');
    expect(nightPriceLabel(0)).toBe('Gratuit');
    expect(nightPriceLabel(2000)).toBe('20 € par nuit et par personne');
    expect(nightPriceLabel(1250)).toBe('12,50 € par nuit et par personne');
  });
  it('T2103 : total du séjour', () => {
    expect(stayTotalLabel(2000, 2, 2)).toBe('80 €');
    expect(stayTotalLabel(0, 2, 2)).toBe('Gratuit');
    expect(stayTotalLabel(null, 2, 2)).toBe('Prix à discuter');
  });
  it('T2104 : vignette = première photo', () => {
    expect(thumbOf({ photos: ['a', 'b'] })).toBe('a');
    expect(thumbOf({ photos: [] })).toBeNull();
    expect(thumbOf({})).toBeNull();
  });
});

describe('photos du logement', () => {
  it('T2105 : fichier accepté : JPEG, PNG, WebP, 12 Mo au plus', () => {
    expect(checkPhotoFile(file())).toBeNull();
    expect(checkPhotoFile(file('a.webp', 'image/webp'))).toBeNull();
    expect(checkPhotoFile(file('a.gif', 'image/gif'))).toMatch(/JPEG, PNG ou WebP/);
    expect(checkPhotoFile(file('a.jpg', 'image/jpeg', 12 * 1024 * 1024 + 1))).toMatch(/trop lourd/);
  });
  it('T2106 : chemin = dossier du membre / dossier de l’annonce / nom aléatoire', () => {
    const a = photoPath('u1', 'f1', 'image/jpeg');
    expect(a).toMatch(/^u1\/f1\/[0-9a-f-]{36}\.jpg$/);
    expect(photoPath('u1', 'f1', 'image/webp')).toMatch(/\.webp$/);
    expect(photoPath('u1', 'f1', 'image/jpeg')).not.toBe(a);
  });
});

function fakeStorage(failAt = -1) {
  const uploaded: string[] = [];
  const upload = vi.fn(async (path: string, _b: Blob, _o: unknown) => {
    if (uploaded.length === failAt) return { error: { message: 'boom' } };
    uploaded.push(path);
    return { error: null };
  });
  const remove = vi.fn(async (_p: string[]) => ({ error: null }));
  const storage = { from: (b: string) => ({ upload, remove, getPublicUrl: (p: string) => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/${b}/${p}` } }) }) };
  return { storage, upload, remove, uploaded };
}
const resize = vi.fn(async (_f: File) => new Blob(['x'], { type: 'image/jpeg' }));

describe('envoi des photos', () => {
  it('T2107 : redimensionne, envoie dans un même dossier de l’annonce, renvoie les adresses dans l’ordre', async () => {
    const s = fakeStorage();
    const r = await uploadListingPhotos(s.storage, 'u1', [file('1.jpg'), file('2.png', 'image/png'), file('3.webp', 'image/webp')], resize);
    expect(resize).toHaveBeenCalledTimes(3);
    expect(s.upload).toHaveBeenCalledTimes(3);
    const folders = new Set(s.uploaded.map((p) => p.split('/').slice(0, 2).join('/')));
    expect(folders.size).toBe(1);
    expect([...folders][0]).toMatch(/^u1\/[0-9a-f-]{36}$/);
    expect(s.upload.mock.calls[0]![2]).toMatchObject({ contentType: 'image/jpeg', upsert: false });
    expect(r.paths).toEqual(s.uploaded);
    expect(r.urls).toEqual(s.uploaded.map((p) => `https://x.supabase.co/storage/v1/object/public/listing-photos/${p}`));
  });
  it('T2108 : un envoi échoue → les fichiers déjà envoyés sont retirés, erreur lisible', async () => {
    const s = fakeStorage(1);
    await expect(uploadListingPhotos(s.storage, 'u1', [file(), file(), file()], resize)).rejects.toThrow(/Envoi des photos impossible/);
    expect(s.remove).toHaveBeenCalledWith(s.uploaded);
    expect(s.uploaded).toHaveLength(1);
  });
  it('T2109 : publication : photos envoyées puis annonce créée avec leurs adresses ; sans photo, aucun envoi', async () => {
    const s = fakeStorage();
    const create = vi.fn(async (i: ListingInput) => ({ id: 'l1', ...i }));
    const done = await publishWithPhotos({ storage: s.storage, userId: 'u1', create, resize }, input, [file(), file()]);
    expect(create).toHaveBeenCalledWith({ ...input, photos: s.uploaded.map((p) => `https://x.supabase.co/storage/v1/object/public/listing-photos/${p}`) });
    expect(done.id).toBe('l1');
    const none = fakeStorage();
    const c2 = vi.fn(async (i: ListingInput) => i);
    await publishWithPhotos({ storage: none.storage, userId: 'u1', create: c2, resize }, input, []);
    expect(c2).toHaveBeenCalledWith(input);
    expect(none.upload).not.toHaveBeenCalled();
  });
  it('T2110 : création refusée → photos retirées du stockage, erreur relancée', async () => {
    const s = fakeStorage();
    const create = vi.fn().mockRejectedValue(new Error('Photo non reconnue'));
    await expect(publishWithPhotos({ storage: s.storage, userId: 'u1', create, resize }, input, [file(), file()])).rejects.toThrow('Photo non reconnue');
    expect(s.remove).toHaveBeenCalledWith(s.uploaded);
  });
});

describe('client API : candidatures d’hébergement', () => {
  const res = (status: number, body: unknown) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  it('T2111 : requestStay, acceptStay, declineStay, withdrawStay', async () => {
    const f = vi.fn().mockImplementation(async () => res(200, {}));
    const api = createApiClient({ baseUrl: 'https://api.test', getToken: async () => 'tok', fetch: f });
    await api.requestStay('l 1', { arrive: '2027-03-10', depart: '2027-03-12', guests: 2, message: 'Bonjour' });
    await api.acceptStay('r1');
    await api.declineStay('r1');
    f.mockResolvedValueOnce(res(204, null));
    await api.withdrawStay('r1');
    const seen = f.mock.calls.map(([u, i]) => `${(i as { method: string }).method} ${new URL(u).pathname}`);
    expect(seen).toEqual(['POST /listings/l%201/stay-requests', 'POST /stay-requests/r1/accept', 'POST /stay-requests/r1/decline', 'DELETE /stay-requests/r1']);
    expect(JSON.parse((f.mock.calls[0]![1] as { body: string }).body)).toEqual({ arrive: '2027-03-10', depart: '2027-03-12', guests: 2, message: 'Bonjour' });
  });
});
