export const THEMES = ['club', 'chaleureux'] as const;
export type Theme = (typeof THEMES)[number];
export const CADENCES = ['blitz', 'rapid', 'classic'] as const;
export type Cadence = (typeof CADENCES)[number];
export type Role = 'user' | 'moderator' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export interface EventItem {
  id: string;
  name: string;
  sport: string;
  description: string | null;
  start_date: string;
  end_date: string;
  country: string;
  city: string;
  cadence: Cadence | null;
  website_url: string | null;
}

export interface Page<T> { items: T[]; page: number; pageSize: number; total: number }

/** Données publiques copiées d'une fédération, toujours accompagnées de leur source et de leur date. */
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

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  city: string | null;
  avatar_url: string | null;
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
export interface AdminUser extends Profile { email: string | null }
export interface ProfilePatch {
  username?: string;
  display_name?: string;
  city?: string | null;
  theme?: Theme | null;
  first_name?: string | null;
  last_name?: string | null;
  fide_id?: string | null;
  ffe_licence?: string | null;
  chessbar_username?: string | null;
}

export interface SearchFilters { q: string; country: string; from: string; to: string; cadence: Cadence | ''; page: number }
export interface AdminFilters { q: string; role: Role | ''; status: AccountStatus | ''; page: number }

export interface SportStats {
  sport: string;
  tournaments: number;
  carpools: number | null;
  housing: number | null;
  forum: number | null;
  market: number | null;
}
export interface Stats {
  sports: SportStats[];
  totals: Omit<SportStats, 'sport'>;
  generatedAt: string;
}

/** Commune de France proposée à la recherche. `label` est la valeur enregistrée dans le profil. */
export interface City {
  code: string;
  name: string;
  department_code: string | null;
  department_name: string | null;
  postcodes: string[];
  label: string;
}
