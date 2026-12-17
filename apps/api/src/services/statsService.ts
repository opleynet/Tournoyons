import { SPORTS, type StatsRepository } from '../types';

/** Modules pas encore livrés (covoiturage et logement E3, forum E4, marché E5) : null = « bientôt ». */
const NOT_AVAILABLE = { carpools: null, housing: null, forum: null, market: null } as const;

export class StatsService {
  constructor(
    private repo: StatsRepository,
    private now: () => Date = () => new Date(),
  ) {}

  async getStats() {
    const now = this.now();
    const counts = await this.repo.countPublishedBySport(now.toISOString().slice(0, 10));
    const sports = SPORTS.map((sport) => ({ sport, tournaments: counts[sport] ?? 0, ...NOT_AVAILABLE }));
    const tournaments = sports.reduce((sum, s) => sum + s.tournaments, 0);
    return { sports, totals: { tournaments, ...NOT_AVAILABLE }, generatedAt: now.toISOString() };
  }
}
