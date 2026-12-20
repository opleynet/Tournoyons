export const SPORTS = ['chess', 'table_tennis', 'badminton'] as const;
export const CADENCES = ['blitz', 'rapid', 'classic'] as const;
export type Sport = (typeof SPORTS)[number];
export type Cadence = (typeof CADENCES)[number];
export type EventStatus = 'pending' | 'published' | 'rejected';

export interface EventRecord {
  id: string;
  name: string;
  sport: Sport;
  description: string | null;
  start_date: string;
  end_date: string;
  country: string;
  city: string;
  cadence: Cadence | null;
  website_url: string | null;
  status: EventStatus;
  created_by: string;
  created_at: string;
}

export type NewEvent = Omit<EventRecord, 'id' | 'created_at'>;

export interface SearchParams {
  q?: string;
  sport: Sport;
  country?: string;
  from?: string;
  to?: string;
  cadence?: Cadence;
  page: number;
  pageSize: number;
}

/** Contrat du « Modèle » : implémenté par Supabase en production, en mémoire dans les tests. */
export interface EventRepository {
  search(p: SearchParams): Promise<{ items: EventRecord[]; total: number }>;
  findById(id: string): Promise<EventRecord | null>;
  create(data: NewEvent): Promise<EventRecord>;
}

/** Compte des tournois publiés et non terminés, par sport (contrat du « Modèle »). */
export interface StatsRepository {
  countPublishedBySport(today: string): Promise<Partial<Record<Sport, number>>>;
}

export type TokenVerifier = (token: string) => Promise<{ userId: string }>;

export const ROLES = ['user', 'moderator', 'admin'] as const;
export const STATUSES = ['active', 'suspended'] as const;
export const THEMES = ['club', 'chaleureux'] as const;
export type Role = (typeof ROLES)[number];
export type AccountStatus = (typeof STATUSES)[number];
export type Theme = (typeof THEMES)[number];

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  city: string | null;
  avatar_url: string | null;
  /** null = thème par défaut du site. */
  theme: Theme | null;
  first_name: string | null;
  last_name: string | null;
  fide_id: string | null;
  ffe_licence: string | null;
  chessbar_username: string | null;
  federation_data: FederationData | null;
  role: Role;
  status: AccountStatus;
  created_at: string;
}

/** Vue administrateur : ajoute l'e-mail, visible uniquement des admins. */
export interface AdminUser extends Profile {
  email: string | null;
}

export interface ProfilePatch {
  username?: string;
  display_name?: string | null;
  city?: string | null;
  theme?: Theme | null;
  /** null efface la valeur. */
  first_name?: string | null;
  last_name?: string | null;
  fide_id?: string | null;
  ffe_licence?: string | null;
  chessbar_username?: string | null;
}

export interface AdminListParams {
  q?: string;
  role?: Role;
  status?: AccountStatus;
  page: number;
  pageSize: number;
}

export interface ProfileRepository {
  findById(id: string): Promise<Profile | null>;
  /** Lève AppError(409, 'USERNAME_TAKEN') si le pseudo existe déjà. */
  update(id: string, patch: ProfilePatch): Promise<Profile | null>;
  adminList(p: AdminListParams): Promise<{ items: AdminUser[]; total: number }>;
  adminSetUser(id: string, patch: { role?: Role; status?: AccountStatus }): Promise<Profile | null>;
  adminDelete(id: string): Promise<boolean>;
  /** Supprime le compte de connexion de l'appelant (profil et données liées en cascade). */
  /** Enregistre les données de fédération de l'appelant (seul le serveur peut les écrire). */
  saveFederation(id: string, data: FederationData | null): Promise<void>;
  deleteOwn(id: string): Promise<'deleted' | 'not_found' | 'last_admin'>;
}

type Ratings = { standard: number | null; rapid: number | null; blitz: number | null };

/** Fiche publique FIDE (ratings.fide.com). */
export interface FideRecord {
  source: 'FIDE';
  source_url: string;
  name: string | null;
  federation: string | null;
  title: string | null;
  birth_year: number | null;
  ratings: Ratings;
}

/** Fiche publique FFE (echecs.asso.fr). `rating_status` : lettre FFE (F fixe, E estimé, N nouveau…). */
export interface FfeRecord {
  source: 'FFE';
  source_url: string;
  licence: string;
  name: string | null;
  affiliation: string | null;
  category: string | null;
  club: string | null;
  ratings: Ratings;
  rating_status: { standard: string | null; rapid: string | null; blitz: string | null };
}

export type FederationWarning =
  | 'FIDE_NOT_FOUND' | 'FIDE_UNAVAILABLE' | 'FIDE_UNREADABLE'
  | 'FFE_NOT_FOUND' | 'FFE_UNAVAILABLE' | 'FFE_UNREADABLE';

/** Données de fédération d'un joueur : chaque fiche garde sa source ; `key` identifie les numéros utilisés. */
export interface FederationData {
  fetched_at: string;
  key: string;
  fide: FideRecord | null;
  ffe: FfeRecord | null;
  warnings: FederationWarning[];
}

export interface FederationClient {
  fetchFide(id: string): Promise<FideRecord>;
  /** Cherche la licence à la FFE ; `fide_id` = numéro FIDE lié à la fiche FFE, s'il existe. */
  fetchFfe(licence: string): Promise<{ record: FfeRecord; fide_id: string | null }>;
}
