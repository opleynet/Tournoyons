import type { ListingStatsRepository, ListingKind, ListingRecord, ListingRepository, ListingStatus, NewListing, ReplyRecord } from '../src/types';
import type { InMemoryProfileRepository } from './inMemoryProfileRepository';

/** Double de test : même contrat que SupabaseListingRepository (le nom d'auteur vient du profil, comme le déclencheur SQL). */
export class InMemoryListingRepository implements ListingRepository, ListingStatsRepository {
  listings: ListingRecord[] = [];
  replies: ReplyRecord[] = [];
  constructor(private profiles: InMemoryProfileRepository) {}

  async listingTotals() {
    const active = this.listings.filter((l) => l.status === 'active');
    return { carpools: active.filter((l) => l.kind === 'carpool').length, housing: active.filter((l) => l.kind === 'housing').length };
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
  async create(d: NewListing) {
    const row: ListingRecord = { ...d, id: crypto.randomUUID(), author_name: this.name(d.user_id), created_at: new Date().toISOString() };
    this.listings.push(row);
    return row;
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
}
