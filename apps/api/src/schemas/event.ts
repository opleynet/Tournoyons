import { z } from 'zod';
import { AppError } from '../errors';
import { CADENCES, SPORTS } from '../types';

const stripTags = (s: string) => s.replace(/<[^>]*>/g, '').trim();
export const cleanText = (min: number, max: number) =>
  z.string().transform(stripTags).pipe(z.string().min(min).max(max));

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format attendu : AAAA-MM-JJ')
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, 'Date invalide');

const country = z
  .string()
  .regex(/^[A-Za-z]{2}$/, 'Code pays ISO à 2 lettres')
  .transform((s) => s.toUpperCase());

export const searchQuerySchema = z
  .object({
    q: z.string().max(100).transform((s) => s.trim()).optional(),
    sport: z.enum(SPORTS).default('chess'),
    country: country.optional(),
    region: z.string().regex(/^\d{2}$/, 'Code région à 2 chiffres').optional(),
    department: z
      .string()
      .regex(/^(\d{2,3}|2[abAB])$/, 'Code département invalide')
      .transform((s) => s.toUpperCase())
      .optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    cadence: z.enum(CADENCES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: '`from` doit précéder `to`',
    path: ['from'],
  });

export const createEventSchema = z
  .object({
    name: cleanText(3, 120),
    sport: z.enum(SPORTS).default('chess'),
    description: cleanText(0, 2000).optional(),
    start_date: isoDate,
    end_date: isoDate,
    country,
    city: cleanText(1, 100),
    cadence: z.enum(CADENCES).optional(),
    website_url: z
      .string()
      .url()
      .refine((u) => u.startsWith('https://'), 'URL https:// obligatoire')
      .optional(),
  })
  .refine((v) => v.start_date <= v.end_date, {
    message: '`end_date` doit être postérieure ou égale à `start_date`',
    path: ['end_date'],
  });

export const uuidSchema = z.string().uuid();

export function validate<T extends z.ZodTypeAny>(schema: T, data: unknown): z.output<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Paramètres invalides',
      r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
  return r.data;
}
