import type { SupabaseClient } from '@supabase/supabase-js';
import type { ListingSearchParams, ListingWithEvent, ListingStatsRepository, ListingKind, ListingRecord, ListingRepository, ListingStatus, NewListing, ReplyRecord, RequestRecord, MemberCard, StayRecord, Sport } from '../types';
import { AppError } from '../errors';

/** Le client doit porter le JWT de l'appelant : la RLS s'applique ; le nom d'auteur est posé par la base. */
export class SupabaseListingRepository implements ListingRepository, ListingStatsRepository {
  constructor(private db: SupabaseClient) {}

  /** Recherche par la fonction SQL `search_listings` (security invoker : la RLS s'applique). */
  async search(p: ListingSearchParams) {
    const { data, error } = await this.db.rpc('search_listings', {
      p_kind: p.kind, p_region: p.region ?? null, p_department: p.department ?? null, p_q: p.q || null,
      p_event: p.event ?? null, p_sport: p.sport, p_from: p.from ?? null, p_period: p.period ?? null, p_today: p.today ?? null, p_limit: p.pageSize, p_offset: (p.page - 1) * p.pageSize,
    });
    if (error) throw error;
    const rows = (data ?? []) as (ListingRecord & {
      total_count: number | string; event_name: string; event_city: string; event_country: string;
      event_start: string; event_end: string; event_department: string | null; event_region: string | null;
    })[];
    const items: ListingWithEvent[] = rows.map(({ total_count: _t, event_name, event_city, event_country, event_start, event_end, event_department, event_region, ...l }) => ({
      ...l,
      event: { id: l.event_id, name: event_name, city: event_city, country: event_country, start_date: event_start, end_date: event_end, department: event_department, region: event_region },
    }));
    return { items, total: rows.length ? Number(rows[0]!.total_count) : 0 };
  }

  async listingTotals(today: string, sport: Sport = 'chess') {
    const { data, error } = await this.db.rpc('public_listing_totals', { p_today: today, p_sport: sport });
    if (error) throw error;
    const row = (Array.isArray(data) ? data[0] : data) as { carpools_ongoing?: number | string; carpools_past?: number | string; housing_ongoing?: number | string; housing_past?: number | string } | null;
    return { carpoolsOngoing: Number(row?.carpools_ongoing ?? 0), carpoolsPast: Number(row?.carpools_past ?? 0), housingOngoing: Number(row?.housing_ongoing ?? 0), housingPast: Number(row?.housing_past ?? 0) };
  }

  async listByEvent(eventId: string, kind?: ListingKind) {
    let q = this.db.from('listings').select('*').eq('event_id', eventId);
    if (kind) q = q.eq('kind', kind);
    const { data, error } = await q.order('date_from', { ascending: true }).order('created_at', { ascending: true }).limit(200);
    if (error) throw error;
    return (data ?? []) as ListingRecord[];
  }
  async findById(id: string) {
    const { data, error } = await this.db.from('listings').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return (data as ListingRecord | null) ?? null;
  }
  async create(d: NewListing, address?: string | null) {
    const { data, error } = await this.db.from('listings').insert(d).select().single();
    if (error) throw error;
    const row = data as ListingRecord;
    if (address) {
      const { error: e2 } = await this.db.from('listing_addresses').insert({ listing_id: row.id, address });
      if (e2) {
        await this.db.from('listings').delete().eq('id', row.id);
        throw e2;
      }
    }
    return row;
  }
  async getAddress(listingId: string) {
    const { data, error } = await this.db.from('listing_addresses').select('address').eq('listing_id', listingId).maybeSingle();
    if (error) throw error;
    return (data as { address: string } | null)?.address ?? null;
  }
  async listStays(listingId: string) {
    const { data, error } = await this.db.from('stay_requests').select('*').eq('listing_id', listingId).order('created_at', { ascending: true }).limit(200);
    if (error) throw error;
    return (data ?? []) as StayRecord[];
  }
  async findStay(id: string) {
    const { data, error } = await this.db.from('stay_requests').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return (data as StayRecord | null) ?? null;
  }
  async addStay(d: { listing_id: string; user_id: string; arrive: string; depart: string; guests: number; message: string | null }) {
    const { data, error } = await this.db.from('stay_requests').insert(d).select().single();
    if (error?.code === '23505') throw new AppError(409, 'ALREADY_REQUESTED', 'Vous avez déjà une candidature sur cette annonce');
    if (error) throw error;
    return data as StayRecord;
  }
  async setStayStatus(id: string, status: 'declined' | 'withdrawn') {
    const { error } = await this.db.from('stay_requests').update({ status }).eq('id', id);
    if (error) throw error;
  }
  async acceptStay(id: string) {
    const { error } = await this.db.rpc('accept_stay_request', { p_request: id });
    if (error?.code === '55000') throw new AppError(409, 'ALREADY_HANDLED', 'Plus de couchage ou candidature déjà traitée');
    if (error?.code === '42501') throw new AppError(403, 'FORBIDDEN', 'Droits insuffisants');
    if (error) throw error;
  }
  async setStatus(id: string, status: ListingStatus) {
    const { data, error } = await this.db.from('listings').update({ status }).eq('id', id).select().maybeSingle();
    if (error) throw error;
    return (data as ListingRecord | null) ?? null;
  }
  async remove(id: string) {
    const { error } = await this.db.from('listings').delete().eq('id', id);
    if (error) throw error;
  }
  async listReplies(listingId: string) {
    const { data, error } = await this.db.from('listing_replies').select('*').eq('listing_id', listingId).order('created_at', { ascending: true }).limit(500);
    if (error) throw error;
    return (data ?? []) as ReplyRecord[];
  }
  async findReply(id: string) {
    const { data, error } = await this.db.from('listing_replies').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return (data as ReplyRecord | null) ?? null;
  }
  async addReply(d: { listing_id: string; user_id: string; body: string }) {
    const { data, error } = await this.db.from('listing_replies').insert(d).select().single();
    if (error) throw error;
    return data as ReplyRecord;
  }
  async removeReply(id: string) {
    const { error } = await this.db.from('listing_replies').delete().eq('id', id);
    if (error) throw error;
  }

  async listRequests(listingId: string) {
    const { data, error } = await this.db.from('carpool_requests').select('*').eq('listing_id', listingId).order('created_at', { ascending: true }).limit(200);
    if (error) throw error;
    return (data ?? []) as RequestRecord[];
  }
  async findRequest(id: string) {
    const { data, error } = await this.db.from('carpool_requests').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return (data as RequestRecord | null) ?? null;
  }
  async addRequest(d: { listing_id: string; user_id: string; city: string; after_index: number; message: string | null }) {
    const { data, error } = await this.db.from('carpool_requests').insert(d).select().single();
    if (error?.code === '23505') throw new AppError(409, 'ALREADY_REQUESTED', 'Vous avez déjà une candidature sur cette annonce');
    if (error) throw error;
    return data as RequestRecord;
  }
  async setRequestStatus(id: string, status: 'declined' | 'withdrawn') {
    const { error } = await this.db.from('carpool_requests').update({ status }).eq('id', id);
    if (error) throw error;
  }
  async acceptRequest(id: string, stops: string[], legsKm: number[] | null) {
    const { error } = await this.db.rpc('accept_carpool_request', { p_request: id, p_stops: stops, p_legs: legsKm });
    if (error?.code === '55000') throw new AppError(409, 'ALREADY_HANDLED', 'Plus de place ou candidature déjà traitée');
    if (error?.code === '42501') throw new AppError(403, 'FORBIDDEN', 'Droits insuffisants');
    if (error) throw error;
  }
  async contactsOf(listingId: string, ids: string[]) {
    if (!ids.length) return [];
    const { data, error } = await this.db.rpc('member_contacts', { p_listing: listingId, p_ids: ids });
    if (error) throw error;
    return ((data ?? []) as { user_id: string; phone: string | null; email: string | null }[]).filter((c) => c.phone || c.email);
  }

  async memberCards(ids: string[]): Promise<MemberCard[]> {
    if (!ids.length) return [];
    const { data, error } = await this.db.rpc('member_cards', { p_ids: ids });
    if (error) throw error;
    return (data ?? []) as MemberCard[];
  }
}
