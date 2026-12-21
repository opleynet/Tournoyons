import type { EventRepository, HistoryItem, HistoryRepository, HistorySection } from '../src/types';
import type { InMemoryListingRepository } from './inMemoryListingRepository';

/** Double de test : même contrat que SupabaseHistoryRepository (filtrage sur l'utilisateur appelant, tournois publiés seulement). */
export class InMemoryHistoryRepository implements HistoryRepository {
  constructor(private listings: InMemoryListingRepository, private events: EventRepository) {}

  async list(userId: string, section: HistorySection, o: { today: string; limit: number; offset: number; sport: string }) {
    const rows: { at: string; seq: number; item: HistoryItem }[] = [];
    const build = async (listingId: string) => {
      const l = this.listings.listings.find((x) => x.id === listingId);
      const e = l && (await this.events.findById(l.event_id));
      if (!l || !e || e.status !== 'published' || e.sport !== o.sport) return null;
      return {
        listing: { id: l.id, kind: l.kind, mode: l.mode, city: l.city, date_from: l.date_from, date_to: l.date_to, seats: l.seats, status: l.status },
        event: { id: e.id, name: e.name, city: e.city, country: e.country, start_date: e.start_date, end_date: e.end_date },
      };
    };
    let seq = 0;
    if (section === 'annonces' || section === 'trajets') {
      for (const l of this.listings.listings) {
        seq++;
        const b = await build(l.id);
        if (!b) continue;
        if (section === 'annonces' && l.user_id === userId) rows.push({ at: l.created_at, seq, item: { at: l.created_at, ...b } });
        if (section === 'trajets' && b.event.end_date < o.today) {
          const passenger = this.listings.requests.some((r) => r.listing_id === l.id && r.user_id === userId && r.status === 'accepted')
            || this.listings.stays.some((r) => r.listing_id === l.id && r.user_id === userId && r.status === 'accepted');
          if (l.user_id === userId || passenger) rows.push({ at: b.event.end_date, seq, item: { at: b.event.end_date, role: l.user_id === userId ? 'author' : 'passenger', ...b } });
        }
      }
    }
    if (section === 'candidatures') {
      for (const r of this.listings.requests.filter((x) => x.user_id === userId)) {
        seq++;
        const b = await build(r.listing_id);
        if (b) rows.push({ at: r.created_at, seq, item: { at: r.created_at, ...b, request: { id: r.id, status: r.status, city: r.city } } });
      }
    }
    if (section === 'candidatures') {
      for (const r of this.listings.stays.filter((x) => x.user_id === userId)) {
        seq++;
        const b = await build(r.listing_id);
        if (b) rows.push({ at: r.created_at, seq, item: { at: r.created_at, ...b, request: { id: r.id, status: r.status, city: b.listing.city } } });
      }
    }
    if (section === 'reponses') {
      for (const r of this.listings.replies.filter((x) => x.user_id === userId)) {
        seq++;
        const b = await build(r.listing_id);
        if (b) rows.push({ at: r.created_at, seq, item: { at: r.created_at, ...b, reply: { id: r.id, body: r.body.slice(0, 300) } } });
      }
    }
    rows.sort((a, b) => b.at.localeCompare(a.at) || b.seq - a.seq);
    return { items: rows.slice(o.offset, o.offset + o.limit).map((r) => r.item), total: rows.length };
  }
}
