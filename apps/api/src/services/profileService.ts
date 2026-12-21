import { AppError } from '../errors';
import type { FederationData, FederationWarning, FideRecord, FfeRecord, FederationClient, AdminListParams, AccountStatus, Profile, ProfilePatch, ProfileRepository, Role } from '../types';

/** Ne garde que les champs publics du profil (jamais l'e-mail de connexion). */
const toPublic = (p: Profile): Profile => ({
  id: p.id,
  username: p.username,
  display_name: p.display_name,
  city: p.city,
  avatar_url: p.avatar_url,
  theme: p.theme,
  first_name: p.first_name,
  last_name: p.last_name,
  fide_id: p.fide_id,
  ffe_licence: p.ffe_licence,
  chessbar_username: p.chessbar_username,
  phone: p.phone,
  contact_email: p.contact_email,
  show_federation: p.show_federation,
  show_chessbar: p.show_chessbar,
  federation_data: p.federation_data,
  role: p.role,
  status: p.status,
  created_at: p.created_at,
});

export class ProfileService {
  constructor(
    private repo: ProfileRepository,
    private federation?: FederationClient,
    private now: () => Date = () => new Date(),
    /** Origine du projet Supabase (https://xxx.supabase.co) : seule source d'avatars acceptée. */
    private avatarBase?: string,
  ) {}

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
    if (patch.avatar_url) {
      const prefix = this.avatarBase ? `${this.avatarBase.replace(/\/$/, '')}/storage/v1/object/public/avatars/${userId}/` : null;
      const file = prefix && patch.avatar_url.startsWith(prefix) ? patch.avatar_url.slice(prefix.length) : null;
      if (!file || !/^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,99}$/.test(file) || file.includes('..')) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Adresse d’avatar invalide', [{ path: 'avatar_url', message: 'Photo non reconnue' }]);
      }
    }
    const p = await this.repo.update(userId, patch);
    if (!p) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Profil introuvable');
    return toPublic(p);
  }

  /**
   * Récupère les infos publiques des fédérations.
   * - numéro FIDE renseigné : fiche FIDE ; licence FFE renseignée : fiche FFE (classements nationaux) ;
   * - licence seule : la fiche FFE indique le numéro FIDE s'il existe, et on lit alors aussi la FIDE.
   * Chaque fiche garde sa source. Une source en échec n'empêche pas d'enregistrer l'autre (avertissement) ;
   * si tout échoue, l'erreur est renvoyée et les anciennes données restent en place.
   */
  async refreshFederation(userId: string) {
    const p = await this.requireActive(userId);
    if (!p.fide_id && !p.ffe_licence) {
      throw new AppError(400, 'NO_FEDERATION_ID', 'Renseignez votre numéro FIDE ou votre licence FFE');
    }
    const key = `fide:${p.fide_id ?? ''}|ffe:${p.ffe_licence ?? ''}`;
    const last = p.federation_data;
    if (last && last.key === key && this.now().getTime() - Date.parse(last.fetched_at) < 60_000) {
      throw new AppError(429, 'TOO_SOON', 'Patientez une minute avant de relancer la récupération');
    }
    if (!this.federation) throw new AppError(502, 'FIDE_UNAVAILABLE', 'Récupération indisponible');

    const warnings: FederationWarning[] = [];
    let fide: FideRecord | null = null;
    let ffe: FfeRecord | null = null;
    let fideId = p.fide_id;
    let failure: AppError | null = null;
    const fail = (e: unknown, fideSource: boolean) => {
      if (!(e instanceof AppError) || !/^(FIDE|FFE)_(NOT_FOUND|UNAVAILABLE|UNREADABLE)$/.test(e.code)) throw e;
      warnings.push(e.code as FederationWarning);
      if (!failure || fideSource) failure = e; // en cas d'échec total, l'erreur FIDE est celle qu'on montre
    };

    if (p.ffe_licence) {
      try {
        const r = await this.federation.fetchFfe(p.ffe_licence);
        ffe = r.record;
        if (!fideId && r.fide_id) fideId = r.fide_id;
      } catch (e) {
        fail(e, false);
      }
    }
    if (fideId) {
      try {
        fide = await this.federation.fetchFide(fideId);
      } catch (e) {
        fail(e, true);
      }
    }
    if (!fide && !ffe) throw failure!;

    if (fideId && fideId !== p.fide_id) await this.repo.update(userId, { fide_id: fideId });
    const data: FederationData = { fetched_at: this.now().toISOString(), key, fide, ffe, warnings };
    await this.repo.saveFederation(userId, data);
    return data;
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
