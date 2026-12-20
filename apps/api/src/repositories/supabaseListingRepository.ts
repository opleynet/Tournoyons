import type { SupabaseClient } from '@supabase/supabase-js';
import type { ListingKind, ListingRecord, ListingRepository, ListingStatus, NewListing, ReplyRecord } from '../types';

/** Le client doit porter le JWT de l'appelant : la RLS s'applique ; le nom d'auteur est posé par la base. */
export class SupabaseListingRepository implements ListingRepository {
  constructor(private db: SupabaseClient) {}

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
  async create(d: NewListing) {
    const { data, error } = await this.db.from('listings').insert(d).select().single();
    if (error) throw error;
    return data as ListingRecord;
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
}
