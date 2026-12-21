import type { EventRepository, ListingSearchParams, ListingWithEvent, ListingStatsRepository, ListingKind, ListingRecord, ListingRepository, ListingStatus, NewListing, ReplyRecord, RequestRecord, MemberCard, StayRecord } from '../src/types';
import type { InMemoryProfileRepository } from './inMemoryProfileRepository';

/** Double de test : même contrat que SupabaseListingRepository (le nom d'auteur vient du profil, comme le déclencheur SQL). */
export class InMemoryListingRepository implements ListingRepository, ListingStatsRepository {
  listings: ListingRecord[] = [];
  replies: ReplyRecord[] = [];
  requests: RequestRecord[] = [];
  stays: StayRecord[] = [];
  addresses = new Map<string, string>();
  constructor(private profiles: InMemoryProfileRepository, private events?: EventRepository) {}

  async search(p: ListingSearchParams) {
    const q = p.q?.toLowerCase();
    const rows: ListingWithEvent[] = [];
    for (const l of this.listings) {
      if (l.kind !== p.kind) continue;
      const e = await this.events?.findById(l.event_id);
      if (!e || e.status !== 'published') continue;
      if (p.region && e.region !== p.region) continue;
      if (p.department && e.department !== p.department) continue;
      if (p.event && e.id !== p.event) continue;
      if (e.sport !== p.sport) continue;
      if (p.from && l.date_from < p.from) continue;
      if (p.period) {
        const today = p.today ?? new Date().toISOString().slice(0, 10);
        const active = l.status === 'active' && e.end_date >= today;
        if (active !== (p.period === 'active')) continue;
      }
      if (q && !e.name.toLowerCase().includes(q) && !e.city.toLowerCase().includes(q)) continue;
      rows.push({ ...l, event: { id: e.id, name: e.name, city: e.city, country: e.country, start_date: e.start_date, end_date: e.end_date, department: e.department ?? null, region: e.region ?? null } });
    }
    rows.sort((a, b) => a.date_from.localeCompare(b.date_from) || a.created_at.localeCompare(b.created_at));
    const start = (p.page - 1) * p.pageSize;
    return { items: rows.slice(start, start + p.pageSize), total: rows.length };
  }

  async listingTotals(today: string, sport: string = 'chess') {
    let carpoolsOngoing = 0, carpoolsPast = 0, housingOngoing = 0, housingPast = 0;
    for (const l of this.listings) {
      const e = await this.events?.findById(l.event_id);
      if (!e || e.status !== 'published' || e.sport !== sport) continue;
      if (l.kind === 'carpool' && e.end_date >= today) carpoolsOngoing++;
      if (l.kind === 'carpool' && e.end_date < today) carpoolsPast++;
      if (l.kind === 'housing') (l.status === 'active' && e.end_date >= today ? housingOngoing++ : housingPast++);
    }
    return { carpoolsOngoing, carpoolsPast, housingOngoing, housingPast };
  }
  private name(userId: string) {
    const p = this.profiles.rows.find((r) => r.id === userId);
    return p?.display_name?.trim() || p?.username || '';
  }
  async listByEvent(eventId: string, kind?: ListingKind) {
    return this.listings
      .filter((l) => l.event_id === eventId && (!kind || l.kind === kind))
      .sort((a, b) => a.date_from.localeCompare(b.date_from) || a.created_at.localeCompare(b.created_at));
  }
  async findById(id: string) { return this.listings.find((l) => l.id === id) ?? null; }
  async create(d: NewListing, address?: string | null) {
    const row: ListingRecord = { ...d, id: crypto.randomUUID(), author_name: this.name(d.user_id), created_at: new Date().toISOString() };
    this.listings.push(row);
    if (address) this.addresses.set(row.id, address);
    return row;
  }
  async getAddress(listingId: string) { return this.addresses.get(listingId) ?? null; }
  async listStays(listingId: string) {
    return this.stays.filter((r) => r.listing_id === listingId).sort((a, b) => a.created_at.localeCompare(b.created_at));
  }
  async findStay(id: string) { return this.stays.find((r) => r.id === id) ?? null; }
  async addStay(d: { listing_id: string; user_id: string; arrive: string; depart: string; guests: number; message: string | null }) {
    const row: StayRecord = { ...d, id: crypto.randomUUID(), author_name: this.name(d.user_id), status: 'pending', created_at: new Date(Date.now() + this.stays.length).toISOString() };
    this.stays.push(row);
    return row;
  }
  async setStayStatus(id: string, status: 'declined' | 'withdrawn') {
    const r = this.stays.find((x) => x.id === id);
    if (r) r.status = status;
  }
  async acceptStay(id: string) {
    const r = this.stays.find((x) => x.id === id);
    if (r) r.status = 'accepted';
  }
  async setStatus(id: string, status: ListingStatus) {
    const l = this.listings.find((x) => x.id === id);
    if (!l) return null;
    l.status = status;
    return l;
  }
  async remove(id: string) {
    this.listings = this.listings.filter((l) => l.id !== id);
    this.replies = this.replies.filter((r) => r.listing_id !== id);
    this.requests = this.requests.filter((r) => r.listing_id !== id);
    this.stays = this.stays.filter((r) => r.listing_id !== id);
    this.addresses.delete(id);
  }
  async listReplies(listingId: string) {
    return this.replies.filter((r) => r.listing_id === listingId).sort((a, b) => a.created_at.localeCompare(b.created_at));
  }
  async findReply(id: string) { return this.replies.find((r) => r.id === id) ?? null; }
  async addReply(d: { listing_id: string; user_id: string; body: string }) {
    const row: ReplyRecord = { ...d, id: crypto.randomUUID(), author_name: this.name(d.user_id), created_at: new Date().toISOString() };
    this.replies.push(row);
    return row;
  }
  async removeReply(id: string) { this.replies = this.replies.filter((r) => r.id !== id); }
  async listRequests(listingId: string) {
    return this.requests.filter((r) => r.listing_id === listingId).sort((a, b) => a.created_at.localeCompare(b.created_at));
  }
  async findRequest(id: string) { return this.requests.find((r) => r.id === id) ?? null; }
  async addRequest(d: { listing_id: string; user_id: string; city: string; after_index: number; message: string | null }) {
    const row: RequestRecord = { ...d, id: crypto.randomUUID(), author_name: this.name(d.user_id), status: 'pending', created_at: new Date(Date.now() + this.requests.length).toISOString() };
    this.requests.push(row);
    return row;
  }
  async setRequestStatus(id: string, status: 'declined' | 'withdrawn') {
    const r = this.requests.find((x) => x.id === id);
    if (r) r.status = status;
  }
  async acceptRequest(id: string, stops: string[], legsKm: number[] | null) {
    const r = this.requests.find((x) => x.id === id)!;
    const l = this.listings.find((x) => x.id === r.listing_id)!;
    r.status = 'accepted';
    l.stops = stops;
    l.legs_km = legsKm;
  }
  async contactsOf(_listingId: string, ids: string[]) {
    return ids.flatMap((id) => {
      const p = this.profiles.rows.find((r) => r.id === id);
      return p && (p.phone || p.contact_email) ? [{ user_id: id, phone: p.phone, email: p.contact_email }] : [];
    });
  }

  async memberCards(ids: string[]): Promise<MemberCard[]> {
    return ids.flatMap((id) => {
      const p = this.profiles.rows.find((r) => r.id === id && r.status === 'active');
      return p ? [{ id, name: p.display_name?.trim() || p.username, avatar_url: p.avatar_url }] : [];
    });
  }
}
