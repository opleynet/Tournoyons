import type { EventStatsRepository, UserStatsRepository } from '../types';

/** Modules pas encore livrés (covoiturage et logement E3, forum E4, marché E5) : null = « bientôt ». */
const NOT_AVAILABLE = { carpools: null, housing: null, forum: null, market: null } as const;
const NEW_MEMBERS_DAYS = 30;

export class StatsService {
  constructor(
    private events: EventStatsRepository,
    private users: UserStatsRepository,
    private now: () => Date = () => new Date(),
  ) {}

  async getStats() {
    const now = this.now();
    const since = new Date(now.getTime() - NEW_MEMBERS_DAYS * 86_400_000).toISOString();
    const [ev, us] = await Promise.all([this.events.eventTotals(now.toISOString().slice(0, 10)), this.users.userTotals(since)]);
    return {
      users: { total: us.total, recent: us.recent },
      tournaments: { total: ev.upcoming + ev.past, upcoming: ev.upcoming, past: ev.past },
      ...NOT_AVAILABLE,
      generatedAt: now.toISOString(),
    };
  }
}
