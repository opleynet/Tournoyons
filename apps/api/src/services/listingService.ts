import { AppError } from '../errors';
import type { CreateListingInput } from '../schemas/listing';
import { fullCarFares, passengerFares } from './fare';
import type { RoutingService } from './routingService';
import type { EventRepository, ListingKind, ListingRecord, ListingSearchParams, ListingRepository, ListingStatus, Profile, RequestRecord } from '../types';

const DAY = 86_400_000;
const WINDOW_DAYS = 7;
const MAX_STOPS = 5;
const DEFAULT_KM_COST = 15;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

export class ListingService {
  constructor(
    private repo: ListingRepository,
    private events: EventRepository,
    private profiles: { requireActive(id: string): Promise<Profile> },
    private routing?: RoutingService,
  ) {}

  private eventLabel(e: { city: string; department?: string | null }) {
    return e.department ? `${e.city} (${e.department})` : e.city;
  }
  /** Distances des tronçons ; null si le routage est absent ou en échec (le covoiturage reste valide). */
  private async legs(route: string[]): Promise<number[] | null> {
    try {
      return (await this.routing?.legsKm(route)) ?? null;
    } catch {
      return null;
    }
  }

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
    const stops = input.stops ?? [];
    const carpoolOffer = input.kind === 'carpool' && input.mode === 'offer';
    const legs = carpoolOffer ? await this.legs([input.city, ...stops, this.eventLabel(e)]) : null;
    return this.repo.create({
      event_id: eventId,
      user_id: userId,
      kind: input.kind,
      mode: input.mode,
      city: input.city,
      stops,
      km_cost_cents: input.km_cost_cents ?? DEFAULT_KM_COST,
      car_model: carpoolOffer ? input.car_model || null : null,
      car_type: carpoolOffer ? input.car_type ?? 'thermal' : null,
      smoking_allowed: carpoolOffer ? input.smoking_allowed ?? false : null,
      legs_km: legs,
      date_from: input.date_from,
      date_to: input.date_to ?? null,
      depart_time: input.depart_time ?? null,
      seats: input.seats,
      price_cents: input.price_cents ?? null,
      description: input.description || null,
      status: 'active',
    });
  }

  /** Prix par place estimé avant publication : mêmes distances et même partage que l'annonce publiée. */
  async previewFares(userId: string, eventId: string, i: { city: string; stops: string[]; seats: number; kmCostCents: number }) {
    await this.profiles.requireActive(userId);
    const e = await this.publishedEvent(eventId);
    const route = [i.city, ...i.stops, this.eventLabel(e)];
    const legs = await this.legs(route);
    return { route, legs_km: legs, full_car: legs ? fullCarFares(legs, i.kmCostCents, i.seats) : null };
  }

  async detail(userId: string, id: string) {
    await this.profiles.requireActive(userId);
    const listing = await this.listing(id);
    const replies = await this.repo.listReplies(id);
    if (listing.kind !== 'carpool') return { listing, replies, route: [], fares: null, passengers: [], requests: [], members: {} };

    const e = await this.events.findById(listing.event_id);
    const route = [listing.city, ...listing.stops, e ? this.eventLabel(e) : ''].filter(Boolean);
    const all = await this.repo.listRequests(id);
    const accepted = all.filter((r) => r.status === 'accepted');
    const passengers = accepted.map((r) => ({ request_id: r.id, user_id: r.user_id, name: r.author_name, city: r.city, boarding_index: this.boarding(listing, r) }));
    const requests = all.filter((r) => r.status !== 'accepted' && (listing.user_id === userId ? r.status === 'pending' : r.user_id === userId));

    let fares = null;
    const legs = listing.legs_km;
    if (legs && legs.length === listing.stops.length + 1 && listing.mode === 'offer') {
      const pay = passengerFares(legs, listing.km_cost_cents, passengers.map((p) => p.boarding_index));
      fares = {
        rate_cents: listing.km_cost_cents,
        legs_km: legs,
        full_car: fullCarFares(legs, listing.km_cost_cents, listing.seats),
        passengers: Object.fromEntries(passengers.map((p, i) => [p.user_id, pay[i]!])),
      };
    }
    const ids = [...new Set([listing.user_id, ...passengers.map((p) => p.user_id), ...requests.map((r) => r.user_id)])];
    const members = Object.fromEntries((await this.repo.memberCards(ids)).map((m) => [m.id, { name: m.name, avatar_url: m.avatar_url }]));
    return { listing, replies, route, fares, passengers, requests, members };
  }

  /** Point de montée d'un passager accepté : départ, ou rang de l'étape correspondante. */
  private boarding(l: ListingRecord, r: RequestRecord): number {
    if (same(r.city, l.city)) return 0;
    const i = l.stops.findIndex((s) => same(s, r.city));
    return i >= 0 ? i + 1 : Math.min(r.after_index, l.stops.length);
  }

  async requestSeat(userId: string, listingId: string, input: { city: string; after: number; message?: string }) {
    await this.profiles.requireActive(userId);
    const l = await this.listing(listingId);
    if (l.kind !== 'carpool' || l.mode !== 'offer') throw new AppError(409, 'NOT_BOOKABLE', 'Cette annonce n’accepte pas de candidature');
    if (l.status !== 'active') throw new AppError(409, 'LISTING_CLOSED', 'Cette annonce est clôturée');
    if (l.user_id === userId) throw new AppError(403, 'FORBIDDEN', 'Vous ne pouvez pas candidater à votre propre annonce');
    if (input.after > l.stops.length) throw new AppError(400, 'VALIDATION_ERROR', 'Position hors du trajet', [{ path: 'after', message: `Entre 0 et ${l.stops.length}` }]);
    const all = await this.repo.listRequests(listingId);
    if (all.filter((r) => r.status === 'accepted').length >= l.seats) throw new AppError(409, 'LISTING_FULL', 'Plus de place disponible');
    if (all.some((r) => r.user_id === userId && (r.status === 'pending' || r.status === 'accepted'))) {
      throw new AppError(409, 'ALREADY_REQUESTED', 'Vous avez déjà une candidature sur cette annonce');
    }
    return this.repo.addRequest({ listing_id: listingId, user_id: userId, city: input.city, after_index: input.after, message: input.message || null });
  }

  private async ownedPending(userId: string, requestId: string) {
    await this.profiles.requireActive(userId);
    const r = await this.repo.findRequest(requestId);
    if (!r) throw new AppError(404, 'NOT_FOUND', 'Candidature introuvable');
    const l = await this.listing(r.listing_id);
    return { r, l };
  }

  async acceptRequest(userId: string, requestId: string) {
    const { r, l } = await this.ownedPending(userId, requestId);
    if (l.user_id !== userId) throw new AppError(403, 'FORBIDDEN', 'Seul l’auteur peut valider');
    if (r.status !== 'pending') throw new AppError(409, 'ALREADY_HANDLED', 'Candidature déjà traitée');
    if (l.status !== 'active') throw new AppError(409, 'LISTING_CLOSED', 'Cette annonce est clôturée');
    const taken = (await this.repo.listRequests(l.id)).filter((x) => x.status === 'accepted').length;
    if (taken >= l.seats) throw new AppError(409, 'LISTING_FULL', 'Plus de place disponible');

    const known = same(r.city, l.city) || l.stops.some((s) => same(s, r.city));
    const stops = [...l.stops];
    if (!known) {
      if (stops.length >= MAX_STOPS) throw new AppError(409, 'TOO_MANY_STOPS', 'Maximum 5 étapes : cette ville ne peut pas être ajoutée');
      stops.splice(Math.min(r.after_index, stops.length), 0, r.city);
    }
    const e = await this.events.findById(l.event_id);
    const legs = e ? await this.legs([l.city, ...stops, this.eventLabel(e)]) : null;
    await this.repo.acceptRequest(requestId, stops, legs);
    return { id: requestId, status: 'accepted' as const, stops, legs_km: legs };
  }

  async declineRequest(userId: string, requestId: string) {
    const { r, l } = await this.ownedPending(userId, requestId);
    if (l.user_id !== userId) throw new AppError(403, 'FORBIDDEN', 'Seul l’auteur peut refuser');
    if (r.status !== 'pending') throw new AppError(409, 'ALREADY_HANDLED', 'Candidature déjà traitée');
    await this.repo.setRequestStatus(requestId, 'declined');
    return { id: requestId, status: 'declined' as const };
  }

  async withdrawRequest(userId: string, requestId: string) {
    const { r } = await this.ownedPending(userId, requestId);
    if (r.user_id !== userId) throw new AppError(403, 'FORBIDDEN', 'Droits insuffisants');
    if (r.status !== 'pending') throw new AppError(409, 'ALREADY_HANDLED', 'Candidature déjà traitée');
    await this.repo.setRequestStatus(requestId, 'withdrawn');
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
