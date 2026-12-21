import type { City, FederationData, ImportStatus, Stats, AdminFilters, AdminUser, EventItem, Page, Profile, ProfilePatch, Role, AccountStatus, SearchFilters, FranceGeo, ListingItem, ListingInput, ListingKind, ListingStatus, ReplyItem, ListingFilters, ListingPeriod, ListingWithEvent, ListingDetailData, RequestItem, StayItem, FarePreview, HistoryItem, HistorySection } from '../types';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export interface ApiDeps {
  baseUrl: string;
  getToken: () => Promise<string | null>;
  fetch: typeof fetch;
}

export function createApiClient(d: ApiDeps) {
  async function call<T>(method: string, path: string, opts: { query?: Record<string, string | number | undefined>; body?: unknown } = {}): Promise<T> {
    if (!d.baseUrl) throw new ApiError(0, 'CONFIG', 'Le site n’est pas configuré : adresse de l’API manquante.');
    const url = new URL(path, d.baseUrl);
    for (const [k, v] of Object.entries(opts.query ?? {})) {
      if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
    }
    const headers: Record<string, string> = {};
    const token = await d.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const init: { method: string; headers: Record<string, string>; body?: string } = { method, headers };
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.body);
    }
    let res: Response;
    try {
      res = await d.fetch(url.toString(), init);
    } catch {
      throw new ApiError(0, 'NETWORK', 'Impossible de joindre le serveur.');
    }
    if (res.status === 204) return undefined as T;
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      /* corps non JSON */
    }
    if (!res.ok) {
      const e = (data as { error?: { code?: string; message?: string } } | null)?.error;
      throw new ApiError(res.status, e?.code ?? 'HTTP_ERROR', e?.message ?? `Erreur ${res.status}`);
    }
    return data as T;
  }

  return {
    searchEvents: (f: SearchFilters & { sport?: string }) =>
      call<Page<EventItem>>('GET', '/events/search', { query: { q: f.q, country: f.country, region: f.region, department: f.department, from: f.from, to: f.to, cadence: f.cadence, page: f.page, sport: f.sport } }),
    searchListings: (f: Omit<ListingFilters, 'period'> & { kind: ListingKind; sport?: string; period?: ListingPeriod; today?: string }) =>
      call<Page<ListingWithEvent>>('GET', '/listings', { query: { kind: f.kind, region: f.region, department: f.department, q: f.q, event: f.event, from: f.from, period: f.period, today: f.today, page: f.page, sport: f.sport } }),
    listListings: (eventId: string, kind?: ListingKind) =>
      call<{ items: ListingItem[] }>('GET', `/events/${encodeURIComponent(eventId)}/listings`, { query: { kind } }),
    previewFares: (eventId: string, i: { city: string; stops: string[]; seats: number; kmCostCents: number }) => {
      const url = new URLSearchParams({ city: i.city, seats: String(i.seats), km: String(i.kmCostCents) });
      for (const s of i.stops) url.append('stop', s);
      return call<FarePreview>('GET', `/events/${encodeURIComponent(eventId)}/fare-preview?${url}`);
    },
    createListing: (eventId: string, b: ListingInput) => call<ListingItem>('POST', `/events/${encodeURIComponent(eventId)}/listings`, { body: b }),
    getHistory: (section: HistorySection, page: number, sport?: string) => call<Page<HistoryItem>>('GET', `/me/history/${section}`, { query: { page, sport } }),
    getListing: (id: string) => call<ListingDetailData>('GET', `/listings/${encodeURIComponent(id)}`),
    requestSeat: (id: string, b: { city: string; after: number; message?: string }) => call<RequestItem>('POST', `/listings/${encodeURIComponent(id)}/requests`, { body: b }),
    requestStay: (id: string, b: { arrive: string; depart: string; guests: number; message?: string }) => call<StayItem>('POST', `/listings/${encodeURIComponent(id)}/stay-requests`, { body: b }),
    acceptStay: (id: string) => call<unknown>('POST', `/stay-requests/${encodeURIComponent(id)}/accept`),
    declineStay: (id: string) => call<unknown>('POST', `/stay-requests/${encodeURIComponent(id)}/decline`),
    withdrawStay: (id: string) => call<void>('DELETE', `/stay-requests/${encodeURIComponent(id)}`),
    acceptRequest: (id: string) => call<unknown>('POST', `/requests/${encodeURIComponent(id)}/accept`),
    declineRequest: (id: string) => call<unknown>('POST', `/requests/${encodeURIComponent(id)}/decline`),
    withdrawRequest: (id: string) => call<void>('DELETE', `/requests/${encodeURIComponent(id)}`),
    setListingStatus: (id: string, status: ListingStatus) => call<ListingItem>('PATCH', `/listings/${encodeURIComponent(id)}`, { body: { status } }),
    deleteListing: (id: string) => call<void>('DELETE', `/listings/${encodeURIComponent(id)}`),
    replyToListing: (id: string, body: string) => call<ReplyItem>('POST', `/listings/${encodeURIComponent(id)}/replies`, { body: { body } }),
    deleteReply: (id: string) => call<void>('DELETE', `/replies/${encodeURIComponent(id)}`),
    getGeoFrance: () => call<FranceGeo>('GET', '/geo/france'),
    getStats: (sport?: string) => call<Stats>('GET', '/stats', { query: { sport } }),
    getEvent: (id: string) => call<EventItem>('GET', `/events/${encodeURIComponent(id)}`),
    getMe: () => call<Profile>('GET', '/me'),
    patchMe: (p: ProfilePatch) => call<Profile>('PATCH', '/me', { body: p }),
    searchCities: (q: string) => call<City[]>('GET', '/cities', { query: { q } }),
    refreshFederation: () => call<FederationData>('POST', '/me/federation/refresh'),
    deleteMe: () => call<void>('DELETE', '/me'),
    adminListUsers: (f: AdminFilters) =>
      call<Page<AdminUser>>('GET', '/admin/users', { query: { q: f.q, role: f.role, status: f.status, page: f.page } }),
    adminPatchUser: (id: string, p: { role?: Role; status?: AccountStatus }) =>
      call<AdminUser>('PATCH', `/admin/users/${encodeURIComponent(id)}`, { body: p }),
    adminImportStatus: () => call<ImportStatus>('GET', '/admin/import/status'),
    adminImportFfe: (b: { step: 'list'; level: number } | { step: 'details'; limit: number }) =>
      call<Record<string, number>>('POST', '/admin/import/ffe', { body: b }),
    adminDeleteUser: (id: string) => call<void>('DELETE', `/admin/users/${encodeURIComponent(id)}`),
  };
}
export type ApiClient = ReturnType<typeof createApiClient>;
