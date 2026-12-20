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

/** Données publiques copiées depuis une fédération ; la source et la date sont toujours conservées. */
export interface FederationData {
  source: 'FIDE';
  source_url: string;
  fetched_at: string;
  name: string | null;
  federation: string | null;
  title: string | null;
  birth_year: number | null;
  ratings: { standard: number | null; rapid: number | null; blitz: number | null };
}

export interface FederationClient {
  fetchFide(id: string): Promise<FederationData>;
}
