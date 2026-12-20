import { AppError } from '../src/errors';
import type { FederationData, AdminListParams, AdminUser, Profile, ProfilePatch, ProfileRepository, UserStatsRepository } from '../src/types';

export type ProfileRow = AdminUser;

/** Double de test : même contrat que SupabaseProfileRepository. */
export class InMemoryProfileRepository implements ProfileRepository, UserStatsRepository {
  constructor(public rows: ProfileRow[] = []) {}

  private strip(r: ProfileRow): Profile {
    const { email: _email, ...profile } = r;
    return profile;
  }

  async userTotals(sinceIso: string) {
    const active = this.rows.filter((r) => r.status === 'active');
    return { total: active.length, recent: active.filter((r) => r.created_at >= sinceIso).length };
  }

  async findById(id: string) {
    const r = this.rows.find((p) => p.id === id);
    return r ? this.strip(r) : null;
  }

  async update(id: string, patch: ProfilePatch) {
    const r = this.rows.find((p) => p.id === id);
    if (!r) return null;
    if (patch.username && this.rows.some((p) => p.id !== id && p.username === patch.username)) {
      throw new AppError(409, 'USERNAME_TAKEN', 'Pseudo déjà utilisé');
    }
    Object.assign(r, patch);
    return this.strip(r);
  }

  async saveFederation(id: string, data: FederationData | null) {
    const r = this.rows.find((p) => p.id === id);
    if (r) r.federation_data = data;
  }

  async adminList(p: AdminListParams) {
    const q = p.q?.toLowerCase();
    const filtered = this.rows
      .filter((r) => !p.role || r.role === p.role)
      .filter((r) => !p.status || r.status === p.status)
      .filter(
        (r) =>
          !q ||
          [r.username, r.display_name, r.city, r.email].some((v) => v?.toLowerCase().includes(q)),
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const start = (p.page - 1) * p.pageSize;
    return { items: filtered.slice(start, start + p.pageSize), total: filtered.length };
  }

  async adminSetUser(id: string, patch: { role?: Profile['role']; status?: Profile['status'] }) {
    const r = this.rows.find((p) => p.id === id);
    if (!r) return null;
    Object.assign(r, patch);
    return this.strip(r);
  }

  async adminDelete(id: string) {
    const i = this.rows.findIndex((p) => p.id === id);
    if (i < 0) return false;
    this.rows.splice(i, 1);
    return true;
  }

  async deleteOwn(id: string) {
    const i = this.rows.findIndex((p) => p.id === id);
    if (i < 0) return 'not_found' as const;
    const me = this.rows[i]!;
    if (me.role === 'admin' && !this.rows.some((p) => p.id !== id && p.role === 'admin' && p.status === 'active')) {
      return 'last_admin' as const;
    }
    this.rows.splice(i, 1);
    return 'deleted' as const;
  }
}
