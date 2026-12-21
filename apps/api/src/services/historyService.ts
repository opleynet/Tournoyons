import { AppError } from '../errors';
import type { HistoryRepository, HistorySection, Profile, Sport } from '../types';

export const HISTORY_SECTIONS: readonly HistorySection[] = ['annonces', 'candidatures', 'reponses', 'trajets'];
export const HISTORY_PAGE_SIZE = 20;

/** Date du jour à Paris (AAAA-MM-JJ) : un tournoi qui finit aujourd'hui n'est pas encore passé. */
const parisToday = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);

export class HistoryService {
  constructor(
    private repo: HistoryRepository,
    private profiles: { requireActive(id: string): Promise<Profile> },
    private now: () => Date = () => new Date(),
  ) {}

  async list(userId: string, section: string, page: number, sport: Sport = 'chess') {
    await this.profiles.requireActive(userId);
    if (!(HISTORY_SECTIONS as readonly string[]).includes(section)) throw new AppError(404, 'NOT_FOUND', 'Rubrique introuvable');
    const r = await this.repo.list(userId, section as HistorySection, {
      today: parisToday(this.now()),
      sport,
      limit: HISTORY_PAGE_SIZE,
      offset: (page - 1) * HISTORY_PAGE_SIZE,
    });
    return { items: r.items, page, pageSize: HISTORY_PAGE_SIZE, total: r.total };
  }
}
