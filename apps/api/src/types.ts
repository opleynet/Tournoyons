export const SPORTS = ['chess', 'poker', 'table_tennis', 'badminton'] as const;
/** Sports proposables dans les onglets du profil. */
export const PROFILE_SPORTS = ['chess', 'poker'] as const;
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
  /** Département (code INSEE) et région (code INSEE) : renseignés pour les tournois importés de France. */
  department?: string | null;
  region?: string | null;
  status: EventStatus;
  created_by: string;
  created_at: string;
}

export type NewEvent = Omit<EventRecord, 'id' | 'created_at'>;

export interface SearchParams {
  q?: string;
  sport: Sport;
  country?: string;
  region?: string;
  department?: string;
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

/** Tournois publiés : à venir (ou en cours : fin >= aujourd'hui) et passés (contrat du « Modèle »). */
export interface EventStatsRepository {
  eventTotals(today: string, sport?: Sport): Promise<{ upcoming: number; past: number }>;
}

/** Membres : comptes actifs, et nouveaux depuis une date. Aucune donnée personnelle. */
/** Annonces actives (covoiturage, hébergement) : deux nombres publics, aucune donnée personnelle. */
export interface ListingStatsRepository {
  /** `today` : date du jour (AAAA-MM-JJ) qui sépare « en cours » et « passés ». */
  listingTotals(today: string, sport?: Sport): Promise<{ carpoolsOngoing: number; carpoolsPast: number; housingOngoing: number; housingPast: number }>;
}

export interface UserStatsRepository {
  userTotals(sinceIso: string): Promise<{ total: number; recent: number }>;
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
  /** Coordonnées de contact : lisibles du seul propriétaire, partagées après validation d'une candidature. */
  phone: string | null;
  contact_email: string | null;
  /** Sports que le membre affiche sur le site (au moins un), dans l'ordre canonique. */
  sports: Sport[];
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
  avatar_url?: string | null;
  theme?: Theme | null;
  /** null efface la valeur. */
  first_name?: string | null;
  last_name?: string | null;
  fide_id?: string | null;
  ffe_licence?: string | null;
  chessbar_username?: string | null;
  phone?: string | null;
  contact_email?: string | null;
  sports?: Sport[];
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
  /** Département (code INSEE) et commune du club, d'après l'annuaire des clubs de la FFE (null si introuvable ou ambigu). */
  club_department?: string | null;
  club_city?: string | null;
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

export const LISTING_KINDS = ['carpool', 'housing'] as const;
export type ListingKind = (typeof LISTING_KINDS)[number];
export type ListingMode = 'offer' | 'request';
export type ListingStatus = 'active' | 'closed';

export interface ListingRecord {
  id: string;
  event_id: string;
  user_id: string;
  /** Instantané posé par la base (nom affiché ou pseudo) : seul champ d'identité exposé. */
  author_name: string;
  kind: ListingKind;
  mode: ListingMode;
  city: string;
  /** Quartier (facultatif). */
  district: string | null;
  /** Étapes intermédiaires d'un covoiturage, dans l'ordre du trajet (0 à 5). */
  stops: string[];
  /** Coût partagé par km (centimes) ; distances routières des tronçons (km), null si non calculées. */
  km_cost_cents: number;
  legs_km: number[] | null;
  /** Fiche de la voiture (covoiturage proposé seulement ; null sinon). */
  car_model: string | null;
  car_type: CarType | null;
  smoking_allowed: boolean | null;
  /** Fiche du logement (hébergement seulement ; null sinon). L'adresse est stockée à part et privée. */
  bedrooms: number | null;
  beds: number | null;
  area_m2: number | null;
  /** Adresses du stockage `listing-photos` ; la première est la photo principale. */
  photos: string[];
  date_from: string;
  date_to: string | null;
  depart_time: string | null;
  seats: number;
  price_cents: number | null;
  description: string | null;
  status: ListingStatus;
  created_at: string;
}
export const CAR_TYPES = ['thermal', 'hybrid', 'electric'] as const;
export type CarType = (typeof CAR_TYPES)[number];
export type NewListing = Omit<ListingRecord, 'id' | 'author_name' | 'created_at'>;

export interface ReplyRecord {
  id: string;
  listing_id: string;
  user_id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'withdrawn';
export interface RequestRecord {
  id: string;
  listing_id: string;
  user_id: string;
  author_name: string;
  city: string;
  /** Position d'insertion : 0 = après le départ, 1 = après la première étape… */
  after_index: number;
  message: string | null;
  status: RequestStatus;
  created_at: string;
}
/** Candidature à un hébergement : arrivée, départ (jour de départ exclu des nuits), couchages demandés. */
export interface StayRecord {
  id: string;
  listing_id: string;
  user_id: string;
  author_name: string;
  arrive: string;
  depart: string;
  guests: number;
  message: string | null;
  status: RequestStatus;
  created_at: string;
}
export interface MemberCard { id: string; name: string; avatar_url: string | null }

export interface ListingEventInfo {
  id: string;
  name: string;
  city: string;
  country: string;
  start_date: string;
  end_date: string;
  department: string | null;
  region: string | null;
}
export type ListingWithEvent = ListingRecord & { event: ListingEventInfo };

export interface ListingSearchParams {
  kind: ListingKind;
  region?: string;
  department?: string;
  /** Nom ou ville du tournoi. */
  q?: string;
  event?: string;
  /** Sport du tournoi (échecs par défaut). */
  sport: Sport;
  /** Annonces dont la date est à partir de ce jour. */
  from?: string;
  /** Actifs (ouverts, tournoi pas fini) ou passés (clôturés ou tournoi fini). */
  period?: 'active' | 'past';
  today?: string;
  page: number;
  pageSize: number;
}

export interface ListingRepository {
  search(p: ListingSearchParams): Promise<{ items: ListingWithEvent[]; total: number }>;
  listByEvent(eventId: string, kind?: ListingKind): Promise<ListingRecord[]>;
  findById(id: string): Promise<ListingRecord | null>;
  /** `address` : adresse privée d'un hébergement, enregistrée à part (annonce supprimée si l'enregistrement échoue). */
  create(data: NewListing, address?: string | null): Promise<ListingRecord>;
  /** Lue sous RLS : null pour qui n'est ni l'auteur ni un invité validé. */
  getAddress(listingId: string): Promise<string | null>;
  listStays(listingId: string): Promise<StayRecord[]>;
  findStay(id: string): Promise<StayRecord | null>;
  addStay(data: { listing_id: string; user_id: string; arrive: string; depart: string; guests: number; message: string | null }): Promise<StayRecord>;
  setStayStatus(id: string, status: 'declined' | 'withdrawn'): Promise<void>;
  /** Atomique : valide la candidature si la capacité de chaque nuit le permet. */
  acceptStay(id: string): Promise<void>;
  setStatus(id: string, status: ListingStatus): Promise<ListingRecord | null>;
  remove(id: string): Promise<void>;
  listReplies(listingId: string): Promise<ReplyRecord[]>;
  findReply(id: string): Promise<ReplyRecord | null>;
  addReply(data: { listing_id: string; user_id: string; body: string }): Promise<ReplyRecord>;
  removeReply(id: string): Promise<void>;
  listRequests(listingId: string): Promise<RequestRecord[]>;
  findRequest(id: string): Promise<RequestRecord | null>;
  addRequest(data: { listing_id: string; user_id: string; city: string; after_index: number; message: string | null }): Promise<RequestRecord>;
  setRequestStatus(id: string, status: 'declined' | 'withdrawn'): Promise<void>;
  /** Atomique : accepte la candidature et remplace les étapes et distances de l'annonce. */
  acceptRequest(id: string, stops: string[], legsKm: number[] | null): Promise<void>;
  memberCards(ids: string[]): Promise<MemberCard[]>;
  /** Coordonnées des membres demandés ; la base revérifie le lien validé avec l'appelant. */
  contactsOf(listingId: string, ids: string[]): Promise<{ user_id: string; phone: string | null; email: string | null }[]>;
}

export type HistorySection = 'annonces' | 'candidatures' | 'reponses' | 'trajets';
export interface HistoryItem {
  at: string;
  role?: 'author' | 'passenger';
  listing: { id: string; kind: ListingKind; mode: string; city: string; date_from: string; date_to: string | null; seats: number; status: ListingStatus };
  event: { id: string; name: string; city: string; country: string; start_date: string; end_date: string };
  request?: { id: string; status: RequestStatus; city: string };
  reply?: { id: string; body: string };
}
/** Historique du membre appelant : toujours filtré sur l'utilisateur, tournois publiés seulement. */
export interface HistoryRepository {
  list(userId: string, section: HistorySection, o: { today: string; limit: number; offset: number; sport: Sport }): Promise<{ items: HistoryItem[]; total: number }>;
}
