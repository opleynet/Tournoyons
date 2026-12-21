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
  department?: string | null;
  region?: string | null;
  /** Détails des tournois importés (FFE) ; absents pour les tournois saisis à la main. */
  address?: string | null;
  organizer?: string | null;
  rounds?: number | null;
  time_control?: string | null;
  fee_senior?: string | null;
  fee_junior?: string | null;
  source?: string | null;
}

export interface Page<T> { items: T[]; page: number; pageSize: number; total: number }

type Ratings = { standard: number | null; rapid: number | null; blitz: number | null };

/** Fiche publique FIDE. */
export interface FideRecord {
  source: 'FIDE';
  source_url: string;
  name: string | null;
  federation: string | null;
  title: string | null;
  birth_year: number | null;
  ratings: Ratings;
}

/** Fiche publique FFE ; `rating_status` : lettre FFE (F fixe, E estimé, N nouveau…). */
export interface FfeRecord {
  source: 'FFE';
  source_url: string;
  licence: string;
  name: string | null;
  affiliation: string | null;
  category: string | null;
  club: string | null;
  /** Département et commune du club (annuaire FFE), si trouvés sans ambiguïté. */
  club_department?: string | null;
  club_city?: string | null;
  ratings: Ratings;
  rating_status: { standard: string | null; rapid: string | null; blitz: string | null };
}

/** Données de fédération : chaque fiche garde sa source ; `warnings` = sources qui ont échoué. */
export interface FederationData {
  fetched_at: string;
  key: string;
  fide: FideRecord | null;
  ffe: FfeRecord | null;
  warnings: string[];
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
  phone: string | null;
  contact_email: string | null;
  /** Sports affichés sur le site (au moins un). */
  sports: string[];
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
  avatar_url?: string | null;
  theme?: Theme | null;
  first_name?: string | null;
  last_name?: string | null;
  fide_id?: string | null;
  ffe_licence?: string | null;
  chessbar_username?: string | null;
  phone?: string | null;
  contact_email?: string | null;
  sports?: string[];
}

export interface SearchFilters { q: string; country: string; region: string; department: string; from: string; to: string; cadence: Cadence | ''; page: number }

export interface GeoDepartment { code: string; name: string }
export interface GeoRegion { code: string; name: string; departments: GeoDepartment[] }
export interface FranceGeo { regions: GeoRegion[] }
export interface AdminFilters { q: string; role: Role | ''; status: AccountStatus | ''; page: number }

/** Statistiques publiques de l'accueil. `null` = module pas encore disponible (« Bientôt »). */
export interface Stats {
  users: { total: number; recent: number };
  tournaments: { total: number; upcoming: number; past: number };
  carpools: { total: number; ongoing: number; past: number } | null;
  housing: { total: number; ongoing: number; past: number } | null;
  forum: number | null;
  market: number | null;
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

/** État de l'import des tournois, affiché dans l'administration. */
export interface ImportStatus {
  last_run_at: string | null;
  last_mode: 'manual' | 'auto' | null;
  last_admin: string | null;
  valid: number;
  past: number;
}

export type CarType = 'thermal' | 'hybrid' | 'electric';
export type ListingKind = 'carpool' | 'housing';
export type ListingMode = 'offer' | 'request';
export type ListingStatus = 'active' | 'closed';

export interface ListingItem {
  id: string;
  event_id: string;
  user_id: string;
  author_name: string;
  kind: ListingKind;
  mode: ListingMode;
  city: string;
  /** Quartier (facultatif). */
  district?: string | null;
  /** Étapes intermédiaires (covoiturage), dans l'ordre du trajet. */
  stops?: string[];
  km_cost_cents?: number;
  legs_km?: number[] | null;
  car_model?: string | null;
  car_type?: CarType | null;
  smoking_allowed?: boolean | null;
  /** Fiche du logement (hébergement) ; absents des annonces anciennes. */
  bedrooms?: number | null;
  beds?: number | null;
  area_m2?: number | null;
  /** Adresses des photos ; la première est la principale. */
  photos?: string[];
  date_from: string;
  date_to: string | null;
  depart_time: string | null;
  seats: number;
  price_cents: number | null;
  description: string | null;
  status: ListingStatus;
  created_at: string;
}
export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'withdrawn';
export interface RequestItem { id: string; listing_id: string; user_id: string; author_name: string; city: string; after_index: number; message: string | null; status: RequestStatus; created_at: string }
export interface PassengerItem { request_id: string; user_id: string; name: string; city: string; boarding_index: number }
export interface StayItem { id: string; listing_id: string; user_id: string; author_name: string; arrive: string; depart: string; guests: number; message: string | null; status: RequestStatus; created_at: string }
export interface StayGuest { request_id: string; user_id: string; name: string; arrive: string; depart: string; guests: number; nights: number; total_cents: number | null }
/** Hébergement : l'adresse n'est donnée qu'à l'auteur et aux invités validés (null sinon). */
export interface StayInfo { address: string | null; guests: StayGuest[]; requests: StayItem[]; full: boolean }
export interface FaresInfo { rate_cents: number; legs_km: number[]; full_car: number[]; passengers: Record<string, number> }
export interface MemberContact { phone: string | null; email: string | null }
export interface MemberCardInfo { name: string; avatar_url: string | null }
export interface ListingDetailData {
  listing: ListingItem; replies: ReplyItem[]; route: string[]; fares: FaresInfo | null;
  passengers: PassengerItem[]; requests: RequestItem[]; members: Record<string, MemberCardInfo>; stay: StayInfo | null;
  /** Coordonnées partagées après validation (par identifiant de membre). */
  contacts?: Record<string, MemberContact>;
}
export interface FarePreview { route: string[]; legs_km: number[] | null; full_car: number[] | null }
export interface ReplyItem { id: string; listing_id: string; user_id: string; author_name: string; body: string; created_at: string }
export interface ListingInput {
  district?: string;
  kind: ListingKind;
  mode: ListingMode;
  city: string;
  stops?: string[];
  date_from: string;
  date_to?: string;
  depart_time?: string;
  seats: number;
  price_cents?: number;
  /** Coût partagé par km, en centimes (covoiturage proposé). */
  km_cost_cents?: number;
  car_model?: string;
  car_type?: CarType;
  smoking_allowed?: boolean;
  /** Hébergement : adresse (privée), chambres, lits, surface, adresses des photos. */
  address?: string;
  bedrooms?: number;
  beds?: number;
  area_m2?: number;
  photos?: string[];
  description?: string;
}

export interface ListingEventInfo { id: string; name: string; city: string; country: string; start_date: string; end_date: string; department: string | null; region: string | null }
export type ListingWithEvent = ListingItem & { event: ListingEventInfo };
export type ListingPeriod = 'active' | 'past';
export interface ListingFilters { region: string; department: string; q: string; event: string; from: string; period: ListingPeriod; page: number }

export type HistorySection = 'annonces' | 'candidatures' | 'reponses' | 'trajets';
export interface HistoryItem {
  at: string;
  role?: 'author' | 'passenger';
  listing: { id: string; kind: ListingKind; mode: string; city: string; date_from: string; date_to: string | null; seats: number; status: ListingStatus };
  event: { id: string; name: string; city: string; country: string; start_date: string; end_date: string };
  request?: { id: string; status: RequestStatus; city: string };
  reply?: { id: string; body: string };
}
