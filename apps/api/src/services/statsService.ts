import type { EventStatsRepository, ListingStatsRepository, Sport, UserStatsRepository } from '../types';

/** Modules pas encore livrés (forum E4, marché E5) : null = « bientôt ». */
const NOT_AVAILABLE = { forum: null, market: null } as const;
const NEW_MEMBERS_DAYS = 30;

export class StatsService {
  constructor(
    private events: EventStatsRepository,
    private users: UserStatsRepository,
    private now: () => Date = () => new Date(),
    private listings?: ListingStatsRepository,
  ) {}

  /** Tournois et annonces du sport demandé (échecs par défaut) ; membres : global. */
  async getStats(sport: Sport = 'chess') {
    const now = this.now();
    const since = new Date(now.getTime() - NEW_MEMBERS_DAYS * 86_400_000).toISOString();
    const today = now.toISOString().slice(0, 10);
    const [ev, us] = await Promise.all([this.events.eventTotals(today, sport), this.users.userTotals(since)]);
    // Un compteur d'annonces indisponible ne doit pas empêcher d'afficher le reste de l'accueil.
    const ads = (await this.listings?.listingTotals(today, sport).catch(() => null)) ?? null;
    return {
      users: { total: us.total, recent: us.recent },
      tournaments: { total: ev.upcoming + ev.past, upcoming: ev.upcoming, past: ev.past },
      carpools: ads ? { total: ads.carpoolsOngoing + ads.carpoolsPast, ongoing: ads.carpoolsOngoing, past: ads.carpoolsPast } : null,
      housing: ads ? { total: ads.housingOngoing + ads.housingPast, ongoing: ads.housingOngoing, past: ads.housingPast } : null,
      ...NOT_AVAILABLE,
      generatedAt: now.toISOString(),
    };
  }
}
