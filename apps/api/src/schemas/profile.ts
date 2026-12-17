import { z } from 'zod';
import { ROLES, STATUSES, THEMES } from '../types';
import { cleanText } from './event';

const username = z
  .string()
  .transform((s) => s.trim().toLowerCase())
  .pipe(z.string().regex(/^[a-z0-9_]{3,30}$/, '3 à 30 caractères : lettres, chiffres, _'));

// Les champs inconnus (role, status, id…) sont retirés par zod : ils n'atteignent jamais le service.
export const updateProfileSchema = z
  .object({
    username: username.optional(),
    display_name: cleanText(1, 50).optional(),
    city: cleanText(1, 100).optional(),
    theme: z.enum(THEMES).nullable().optional(),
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
