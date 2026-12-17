import { AppError } from '../errors';
import type { EventRepository, NewEvent, SearchParams } from '../types';

export type CreateEventInput = Omit<NewEvent, 'status' | 'created_by' | 'description' | 'cadence' | 'website_url'> &
  Partial<Pick<NewEvent, 'description' | 'cadence' | 'website_url'>>;

export class EventService {
  constructor(private repo: EventRepository) {}

  async search(p: SearchParams) {
    const { items, total } = await this.repo.search(p);
    return { items, page: p.page, pageSize: p.pageSize, total };
  }

  async getById(id: string, viewerId?: string) {
    const e = await this.repo.findById(id);
    // 404 (et non 403) : on ne révèle pas l'existence d'un événement non publié.
    if (!e || (e.status !== 'published' && e.created_by !== viewerId)) {
      throw new AppError(404, 'NOT_FOUND', 'Événement introuvable');
    }
    return e;
  }

  create(input: CreateEventInput, userId: string) {
    return this.repo.create({
      ...input,
      description: input.description ?? null,
      cadence: input.cadence ?? null,
      website_url: input.website_url ?? null,
      status: 'pending',
      created_by: userId,
    });
  }
}
