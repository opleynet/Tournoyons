export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const AVATAR_INPUT_MAX = 8 * 1024 * 1024;
export const AVATAR_SIZE = 256;
export const AVATAR_OUTPUT_MAX = 300 * 1024;

/** « Alice Martin » → « AM » ; un seul mot → une lettre ; vide → « ? ». */
export function initials(name: string): string {
  const words = name.trim().split(/[\s-]+/).filter(Boolean);
  if (!words.length) return '?';
  const letters = words.length === 1 ? [words[0]!] : [words[0]!, words[words.length - 1]!];
  return letters.map((w) => [...w][0]!.toLocaleUpperCase('fr')).join('');
}

/** Teinte stable déduite du nom (0–359) pour la pastille d'initiales. */
export function avatarHue(name: string): number {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

export function checkAvatarFile(f: { type: string; size: number }): string | null {
  if (!(AVATAR_TYPES as readonly string[]).includes(f.type)) return 'Format non pris en charge : JPEG, PNG ou WebP.';
  if (f.size > AVATAR_INPUT_MAX) return 'Fichier trop lourd (8 Mo maximum).';
  return null;
}

/** Dossier du membre + nom aléatoire : jamais le nom d'origine du fichier. */
export function avatarPath(userId: string, mime: string): string {
  const ext = mime === 'image/webp' ? 'webp' : mime === 'image/png' ? 'png' : 'jpg';
  return `${userId}/${crypto.randomUUID()}.${ext}`;
}

/** Recadre au centre en carré 256 px et compresse en JPEG (≤ 300 Ko). Navigateur uniquement. */
export async function resizeAvatar(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bmp.close();
  for (const q of [0.9, 0.8, 0.7, 0.55]) {
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', q));
    if (blob && blob.size <= AVATAR_OUTPUT_MAX) return blob;
  }
  throw new Error('trop lourd');
}
