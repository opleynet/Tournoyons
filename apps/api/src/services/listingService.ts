import { AppError } from '../errors';
import type { CreateListingInput } from '../schemas/listing';
import type { EventRepository, ListingKind, ListingSearchParams, ListingRepository, ListingStatus, Profile } from '../types';

const DAY = 86_400_000;
const WINDOW_DAYS = 7;
const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

export class ListingService {
  constructor(
    private repo: ListingRepository,
    private events: EventRepository,
    private profiles: { requireActive(id: string): Promise<Profile> },
  ) {}

  private async publishedEvent(eventId: string) {
    const e = await this.events.findById(eventId);
    if (!e || e.status !== 'published') throw new AppError(404, 'NOT_FOUND', 'Événement introuvable');
    return e;
  }
  private async listing(id: string) {
    const l = await this.repo.findById(id);
    if (!l) throw new AppError(404, 'NOT_FOUND', 'Annonce introuvable');
    return l;
  }

  async list(userId: string, eventId: string, kind?: ListingKind) {
    await this.profiles.requireActive(userId);
    await this.publishedEvent(eventId);
    return { items: await this.repo.listByEvent(eventId, kind) };
  }

  async search(userId: string, p: ListingSearchParams) {
    await this.profiles.requireActive(userId);
    const { items, total } = await this.repo.search(p);
    return { items, page: p.page, pageSize: p.pageSize, total };
  }

  async create(userId: string, eventId: string, input: CreateListingInput) {
    await this.profiles.requireActive(userId);
    const e = await this.publishedEvent(eventId);
    const min = shift(e.start_date, -WINDOW_DAYS);
    const max = shift(e.end_date, WINDOW_DAYS);
    const last = input.date_to ?? input.date_from;
    if (input.date_from < min || last > max) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Dates trop éloignées du tournoi', [{ path: 'date_from', message: `Entre le ${min} et le ${max}` }]);
    }
    return this.repo.create({
      event_id: eventId,
      user_id: userId,
      kind: input.kind,
      mode: input.mode,
      city: input.city,
      stops: input.stops ?? [],
      date_from: input.date_from,
      date_to: input.date_to ?? null,
      depart_time: input.depart_time ?? null,
      seats: input.seats,
      price_cents: input.price_cents ?? null,
      description: input.description || null,
      status: 'active',
    });
  }

  async detail(userId: string, id: string) {
    await this.profiles.requireActive(userId);
    const listing = await this.listing(id);
    return { listing, replies: await this.repo.listReplies(id) };
  }

  async setStatus(userId: string, id: string, status: ListingStatus) {
    await this.profiles.requireActive(userId);
    const l = await this.listing(id);
    if (l.user_id !== userId) throw new AppError(403, 'FORBIDDEN', 'Seul l’auteur peut modifier son annonce');
    return (await this.repo.setStatus(id, status))!;
  }

  async remove(userId: string, id: string) {
    const me = await this.profiles.requireActive(userId);
    const l = await this.listing(id);
    if (l.user_id !== userId && me.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'Droits insuffisants');
    await this.repo.remove(id);
  }

  async reply(userId: string, listingId: string, body: string) {
    await this.profiles.requireActive(userId);
    const l = await this.listing(listingId);
    if (l.status !== 'active') throw new AppError(409, 'LISTING_CLOSED', 'Cette annonce est clôturée');
    return this.repo.addReply({ listing_id: listingId, user_id: userId, body });
  }

  async removeReply(userId: string, replyId: string) {
    const me = await this.profiles.requireActive(userId);
    const r = await this.repo.findReply(replyId);
    if (!r) throw new AppError(404, 'NOT_FOUND', 'Réponse introuvable');
    const l = await this.repo.findById(r.listing_id);
    if (r.user_id !== userId && l?.user_id !== userId && me.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'Droits insuffisants');
    await this.repo.removeReply(replyId);
  }
}
