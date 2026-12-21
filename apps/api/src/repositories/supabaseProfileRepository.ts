import type { SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../errors';
import type { FederationData, AdminListParams, AdminUser, Profile, ProfilePatch, ProfileRepository, UserStatsRepository } from '../types';

const COLS =
  'id,username,display_name,city,avatar_url,theme,first_name,last_name,fide_id,ffe_licence,chessbar_username,phone,contact_email,show_federation,show_chessbar,federation_data,role,status,created_at';

/**
 * Le client doit porter le JWT de l'utilisateur : la RLS s'applique au profil propre,
 * et les opérations d'administration passent par des fonctions SQL qui revérifient le rôle admin.
 */
export class SupabaseProfileRepository implements ProfileRepository, UserStatsRepository {
  constructor(private db: SupabaseClient) {}

  async findById(id: string) {
    const { data, error } = await this.db.from('profiles').select(COLS).eq('id', id).maybeSingle();
    if (error) throw error;
    return (data as Profile | null) ?? null;
  }

  async update(id: string, patch: ProfilePatch) {
    const { data, error } = await this.db.from('profiles').update(patch).eq('id', id).select(COLS).maybeSingle();
    if (error) {
      if (error.code === '23505') throw new AppError(409, 'USERNAME_TAKEN', 'Pseudo déjà utilisé');
      throw error;
    }
    return (data as Profile | null) ?? null;
  }

  async saveFederation(_id: string, data: FederationData | null) {
    // La fonction SQL écrit pour l'appelant authentifié (auth.uid()) : le champ n'est pas modifiable directement.
    const { error } = await this.db.rpc('set_my_federation_data', { p_data: data });
    if (error) throw error;
  }

  async adminList(p: AdminListParams) {
    const { data, error } = await this.db.rpc('admin_list_users', {
      p_q: p.q || null,
      p_role: p.role ?? null,
      p_status: p.status ?? null,
      p_limit: p.pageSize,
      p_offset: (p.page - 1) * p.pageSize,
    });
    if (error) throw error;
    const rows = (data ?? []) as (AdminUser & { total: number | string })[];
    return {
      items: rows.map(({ total: _t, ...u }) => u as AdminUser),
      total: rows.length ? Number(rows[0]!.total) : 0,
    };
  }

  async adminSetUser(id: string, patch: { role?: Profile['role']; status?: Profile['status'] }) {
    const { data, error } = await this.db.rpc('admin_set_user', {
      p_id: id,
      p_role: patch.role ?? null,
      p_status: patch.status ?? null,
    });
    if (error) {
      if (error.code === 'P0002') return null;
      throw error;
    }
    return (data as Profile | null) ?? null;
  }

  async adminDelete(id: string) {
    const { error } = await this.db.rpc('admin_delete_user', { p_id: id });
    if (error) {
      if (error.code === 'P0002') return false;
      throw error;
    }
    return true;
  }

  async deleteOwn(_id: string) {
    // La fonction SQL agit sur auth.uid() (le jeton de l'appelant), jamais sur un identifiant fourni.
    const { error } = await this.db.rpc('delete_own_account');
    if (!error) return 'deleted' as const;
    if (error.code === 'P0002') return 'not_found' as const;
    if (error.code === 'TN001') return 'last_admin' as const;
    throw error;
  }

  async userTotals(sinceIso: string) {
    const { data, error } = await this.db.rpc('public_user_stats', { p_since: sinceIso });
    if (error) throw error;
    const row = (Array.isArray(data) ? data[0] : data) as { total?: number | string; recent?: number | string } | null;
    return { total: Number(row?.total ?? 0), recent: Number(row?.recent ?? 0) };
  }
}
