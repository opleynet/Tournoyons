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

export type TokenVerifier = (token: string) => Promise<{ userId: string }>;
