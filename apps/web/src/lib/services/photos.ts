import type { ListingInput } from '../types';

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const PHOTO_INPUT_MAX = 12 * 1024 * 1024;
export const PHOTO_EDGE = 1280;
export const PHOTO_OUTPUT_MAX = 500 * 1024;
export const PHOTO_OTHERS_MAX = 8;
export const PHOTO_BUCKET = 'listing-photos';

export function checkPhotoFile(f: { type: string; size: number }): string | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(f.type)) return 'Format non pris en charge : JPEG, PNG ou WebP.';
  if (f.size > PHOTO_INPUT_MAX) return 'Fichier trop lourd (12 Mo maximum).';
  return null;
}

/** Dossier du membre / dossier de l'annonce / nom aléatoire : jamais le nom d'origine du fichier. */
export function photoPath(userId: string, folderId: string, mime: string): string {
  const ext = mime === 'image/webp' ? 'webp' : mime === 'image/png' ? 'png' : 'jpg';
  return `${userId}/${folderId}/${crypto.randomUUID()}.${ext}`;
}

/** Réduit à 1280 px de large ou de haut au plus et compresse en JPEG (≤ 500 Ko). Navigateur uniquement. */
export async function resizePhoto(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_EDGE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  for (const q of [0.85, 0.75, 0.65, 0.5, 0.4]) {
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', q));
    if (blob && blob.size <= PHOTO_OUTPUT_MAX) return blob;
  }
  throw new Error('trop lourd');
}

export interface StorageLike {
  from(bucket: string): {
    upload(path: string, body: Blob, options: { contentType: string; upsert: boolean }): Promise<{ error: unknown }>;
    getPublicUrl(path: string): { data: { publicUrl: string } };
    remove(paths: string[]): Promise<unknown>;
  };
}

/** Envoie les photos (redimensionnées) dans un même dossier ; au premier échec, retire celles déjà envoyées. */
export async function uploadListingPhotos(storage: StorageLike, userId: string, files: File[], resize: (f: File) => Promise<Blob> = resizePhoto): Promise<{ urls: string[]; paths: string[] }> {
  const bucket = storage.from(PHOTO_BUCKET);
  const folder = crypto.randomUUID();
  const paths: string[] = [];
  try {
    for (const f of files) {
      const blob = await resize(f);
      const path = photoPath(userId, folder, 'image/jpeg');
      const { error } = await bucket.upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw error;
      paths.push(path);
    }
  } catch {
    if (paths.length) await bucket.remove(paths).catch(() => undefined);
    throw new Error('Envoi des photos impossible. Réessayez.');
  }
  return { urls: paths.map((p) => bucket.getPublicUrl(p).data.publicUrl), paths };
}

/** Envoie les photos puis crée l'annonce avec leurs adresses ; si la création échoue, les photos sont retirées. */
export async function publishWithPhotos<T>(
  d: { storage: StorageLike; userId: string; create: (i: ListingInput) => Promise<T>; resize?: (f: File) => Promise<Blob> },
  input: ListingInput,
  files: File[],
): Promise<T> {
  if (!files.length) return d.create(input);
  const { urls, paths } = await uploadListingPhotos(d.storage, d.userId, files, d.resize);
  try {
    return await d.create({ ...input, photos: urls });
  } catch (e) {
    await d.storage.from(PHOTO_BUCKET).remove(paths).catch(() => undefined);
    throw e;
  }
}
