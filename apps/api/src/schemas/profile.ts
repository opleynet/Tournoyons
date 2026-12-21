import { z } from 'zod';
import { PROFILE_SPORTS, ROLES, STATUSES, THEMES } from '../types';
import { cleanText } from './event';

const username = z
  .string()
  .transform((s) => s.trim().toLowerCase())
  .pipe(z.string().regex(/^[a-z0-9_]{3,30}$/, '3 à 30 caractères : lettres, chiffres, _'));

const trimmed = (re: RegExp, msg: string, upper = false) =>
  z.string().transform((v) => (upper ? v.trim().toUpperCase() : v.trim())).pipe(z.string().regex(re, msg));

// Les champs inconnus (role, status, id…) sont retirés par zod : ils n'atteignent jamais le service.
export const updateProfileSchema = z
  .object({
    username: username.optional(),
    display_name: cleanText(1, 50).nullable().optional(),
    city: cleanText(1, 100).nullable().optional(),
    avatar_url: z.string().max(300).nullable().optional(),
    theme: z.enum(THEMES).nullable().optional(),
    first_name: cleanText(1, 60).nullable().optional(),
    last_name: cleanText(1, 60).nullable().optional(),
    fide_id: trimmed(/^\d{1,10}$/, '1 à 10 chiffres').nullable().optional(),
    ffe_licence: trimmed(/^[A-Z0-9]{4,12}$/, '4 à 12 lettres ou chiffres', true).nullable().optional(),
    chessbar_username: trimmed(/^[A-Za-z0-9_.-]{2,40}$/, '2 à 40 caractères : lettres, chiffres, _ . -').nullable().optional(),
    phone: z.string().transform((v) => v.trim()).pipe(z.string().regex(/^\+?[0-9][0-9 .()-]{4,19}$/, 'Numéro invalide (exemple : 06 12 34 56 78)')).nullable().optional(),
    contact_email: z.string().transform((v) => v.trim().toLowerCase()).pipe(z.string().max(120).email('Adresse e-mail invalide')).nullable().optional(),
    sports: z.array(z.enum(PROFILE_SPORTS)).min(1, 'Gardez au moins un sport').transform((a) => PROFILE_SPORTS.filter((s) => a.includes(s))).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: 'Aucun champ modifiable fourni',
  });

export const adminListSchema = z.object({
  q: z.string().max(100).transform((s) => s.trim()).optional(),
  role: z.enum(ROLES).optional(),
  status: z.enum(STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const adminPatchSchema = z
  .object({ role: z.enum(ROLES).optional(), status: z.enum(STATUSES).optional() })
  .refine((v) => v.role !== undefined || v.status !== undefined, {
    message: 'Fournir `role` et/ou `status`',
  });
