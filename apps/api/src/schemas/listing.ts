import { z } from 'zod';
import { CAR_TYPES, LISTING_KINDS, SPORTS } from '../types';
import { cleanText } from './event';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format attendu : AAAA-MM-JJ')
  .refine((s) => !Number.isNaN(new Date(`${s}T00:00:00Z`).getTime()) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s, 'Date invalide');

export const kindSchema = z.enum(LISTING_KINDS);

export const createListingSchema = z
  .object({
    kind: kindSchema,
    mode: z.enum(['offer', 'request']),
    city: cleanText(1, 100),
    /** Quartier ou lieu-dit (facultatif) : précise la ville, sans la remplacer. */
    district: cleanText(0, 80).optional(),
    stops: z.array(cleanText(1, 100)).max(5).optional(),
    date_from: isoDate,
    date_to: isoDate.optional(),
    depart_time: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, 'Heure HH:MM').optional(),
    seats: z.number().int(),
    /** Coût partagé par kilomètre, en centimes (covoiturage). */
    km_cost_cents: z.number().int().min(0).max(100).optional(),
    price_cents: z.number().int().min(0).max(100000).optional(),
    /** Fiche de la voiture : covoiturage proposé uniquement. */
    car_model: cleanText(0, 60).optional(),
    car_type: z.enum(CAR_TYPES).optional(),
    smoking_allowed: z.boolean().optional(),
    /** Fiche du logement : hébergement uniquement. */
    address: cleanText(5, 200).optional(),
    bedrooms: z.number().int().min(0).max(20).optional(),
    beds: z.number().int().min(1).max(30).optional(),
    area_m2: z.number().int().min(5).max(1000).optional(),
    photos: z.array(z.string().max(400)).max(9).optional(),
    description: cleanText(0, 1000).optional(),
  })
  .superRefine((v, ctx) => {
    const bad = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (v.kind === 'housing') {
      for (const f of ['car_model', 'car_type', 'smoking_allowed'] as const) if (v[f] !== undefined) bad(f, 'Réservé aux covoiturages proposés');
      if (v.mode !== 'offer') bad('mode', 'Un hébergement ne peut être que proposé');
      if (!v.date_to) bad('date_to', 'Date de fin obligatoire');
      else if (v.date_to <= v.date_from) bad('date_to', 'La fin doit être au moins une nuit après le début');
      if (v.depart_time) bad('depart_time', 'Pas d’heure de départ pour un hébergement');
      if (v.stops?.length) bad('stops', 'Pas d’étapes pour un hébergement');
      if (v.seats < 1 || v.seats > 20) bad('seats', 'Entre 1 et 20 couchages');
      if (v.address === undefined) bad('address', 'Adresse obligatoire');
      if (v.bedrooms === undefined) bad('bedrooms', 'Nombre de chambres obligatoire');
      if (v.beds === undefined) bad('beds', 'Nombre de lits obligatoire');
    } else {
      for (const f of ['address', 'bedrooms', 'beds', 'area_m2', 'photos'] as const) if (v[f] !== undefined) bad(f, 'Réservé aux hébergements');
      if (v.mode !== 'offer') for (const f of ['car_model', 'car_type', 'smoking_allowed'] as const) if (v[f] !== undefined) bad(f, 'Réservé aux covoiturages proposés');
      if (v.date_to) bad('date_to', 'Pas de date de fin pour un covoiturage');
      if (v.seats < 1 || v.seats > 8) bad('seats', 'Entre 1 et 8 places');
    }
  });
export type CreateListingInput = z.output<typeof createListingSchema>;

export const listQuerySchema = z.object({ kind: kindSchema.optional() });
export const statusSchema = z.object({ status: z.enum(['active', 'closed']) });
export const replySchema = z.object({ body: cleanText(1, 1000) });

export const listingSearchSchema = z.object({
  kind: kindSchema,
  region: z.string().regex(/^\d{2}$/, 'Code région à 2 chiffres').optional(),
  department: z.string().regex(/^(\d{2,3}|2[abAB])$/, 'Code département invalide').transform((s) => s.toUpperCase()).optional(),
  q: z.string().max(100).transform((s) => s.trim()).optional(),
  event: z.string().uuid().optional(),
  sport: z.enum(SPORTS).default('chess'),
  from: isoDate.optional(),
  /** Actifs (ouverts, tournoi pas fini) ou passés (clôturés ou tournoi fini) ; absent = pas de filtre. */
  period: z.enum(['active', 'past']).optional(),
  /** Jour de référence de la période (serveur : aujourd'hui). */
  today: isoDate.default(() => new Date().toISOString().slice(0, 10)),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const requestSchema = z.object({
  city: cleanText(1, 100),
  after: z.number().int().min(0).max(5),
  message: cleanText(0, 300).optional(),
});

/** Candidature à un hébergement. */
export const staySchema = z
  .object({
    arrive: isoDate,
    depart: isoDate,
    guests: z.number().int().min(1).max(20),
    message: cleanText(0, 300).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.depart <= v.arrive) ctx.addIssue({ code: 'custom', path: ['depart'], message: 'Le départ doit être après l’arrivée' });
  });

const many = (v: unknown) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
export const farePreviewSchema = z.object({
  city: cleanText(1, 100),
  stop: z.preprocess(many, z.array(cleanText(1, 100)).max(5)),
  seats: z.coerce.number().int().min(1).max(8),
  km: z.coerce.number().int().min(0).max(100).default(15),
});
