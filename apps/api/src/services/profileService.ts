import { AppError } from '../errors';
import type { AdminListParams, AccountStatus, Profile, ProfilePatch, ProfileRepository, Role } from '../types';

/** Ne garde que les champs publics du profil (jamais d'e-mail). */
const toPublic = (p: Profile): Profile => ({
  id: p.id,
  username: p.username,
  display_name: p.display_name,
  city: p.city,
  avatar_url: p.avatar_url,
  theme: p.theme,
  role: p.role,
  status: p.status,
  created_at: p.created_at,
});

export class ProfileService {
  constructor(private repo: ProfileRepository) {}

  async getMe(userId: string) {
    const p = await this.repo.findById(userId);
    if (!p) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profil introuvable');
    return toPublic(p);
  }

  /** Le statut et le rôle sont lus en base à chaque appel, jamais dans le jeton. */
  async requireActive(userId: string): Promise<Profile> {
    const p = await this.repo.findById(userId);
    if (!p) throw new AppError(403, 'PROFILE_NOT_FOUND', 'Profil introuvable');
    if (p.status === 'suspended') throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Compte suspendu');
    return p;
  }

  async assertAdmin(userId: string): Promise<void> {
    const p = await this.requireActive(userId);
    if (p.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'Droits insuffisants');
  }

  async updateMe(userId: string, patch: ProfilePatch) {
    await this.requireActive(userId);
    const p = await this.repo.update(userId, patch);
    if (!p) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profil introuvable');
    return toPublic(p);
  }

  /** Droit à l'effacement : un compte suspendu peut se supprimer ; le dernier admin actif, non. */
  async deleteMe(userId: string) {
    const result = await this.repo.deleteOwn(userId);
    if (result === 'not_found') throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profil introuvable');
    if (result === 'last_admin') {
      throw new AppError(409, 'LAST_ADMIN', 'Vous êtes le dernier administrateur : désignez-en un autre avant de supprimer votre compte');
    }
  }

  async adminList(params: AdminListParams) {
    const { items, total } = await this.repo.adminList(params);
    return { items, page: params.page, pageSize: params.pageSize, total };
  }

  async adminSetUser(actorId: string, targetId: string, patch: { role?: Role; status?: AccountStatus }) {
    this.forbidSelf(actorId, targetId);
    const p = await this.repo.adminSetUser(targetId, patch);
    if (!p) throw new AppError(404, 'NOT_FOUND', 'Utilisateur introuvable');
    return toPublic(p);
  }

  async adminDelete(actorId: string, targetId: string) {
    this.forbidSelf(actorId, targetId);
    if (!(await this.repo.adminDelete(targetId))) {
      throw new AppError(404, 'NOT_FOUND', 'Utilisateur introuvable');
    }
  }

  private forbidSelf(actorId: string, targetId: string) {
    if (actorId === targetId) {
      throw new AppError(403, 'CANNOT_MODIFY_SELF', 'Vous ne pouvez pas modifier votre propre compte ici');
    }
  }
}
