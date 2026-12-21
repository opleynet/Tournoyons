-- Profil : téléphone et e-mail de contact (privés), colonnes « sport » affichées.
-- RLS inchangée : un profil n'est lisible que de son propriétaire (et des admins).
alter table public.profiles
  add column phone text check (phone is null or phone ~ '^\+?[0-9][0-9 .()-]{4,19}$'),
  add column contact_email text check (contact_email is null or (char_length(contact_email) <= 120 and contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  add column show_federation boolean not null default true,
  add column show_chessbar boolean not null default true;
grant update (phone, contact_email, show_federation, show_chessbar) on public.profiles to authenticated;

-- Coordonnées partagées seulement entre l'auteur d'une annonce et ses passagers/invités VALIDÉS.
-- L'appelant ne reçoit que les coordonnées qu'il a le droit de voir, quoi qu'il demande.
create function public.member_contacts(p_listing uuid, p_ids uuid[])
returns table (user_id uuid, phone text, email text)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  owner uuid;
  mine boolean;
begin
  if me is null or not public.is_active() then return; end if;
  select l.user_id into owner from public.listings l where l.id = p_listing;
  if owner is null then return; end if;
  if owner = me then
    return query
      select p.id, p.phone, p.contact_email from public.profiles p
      where p.id = any (p_ids)
        and (exists (select 1 from public.carpool_requests r where r.listing_id = p_listing and r.user_id = p.id and r.status = 'accepted')
          or exists (select 1 from public.stay_requests s where s.listing_id = p_listing and s.user_id = p.id and s.status = 'accepted'));
  else
    select exists (select 1 from public.carpool_requests r where r.listing_id = p_listing and r.user_id = me and r.status = 'accepted')
        or exists (select 1 from public.stay_requests s where s.listing_id = p_listing and s.user_id = me and s.status = 'accepted') into mine;
    if mine then
      return query select p.id, p.phone, p.contact_email from public.profiles p where p.id = owner and p.id = any (p_ids);
    end if;
  end if;
end $$;
revoke all on function public.member_contacts(uuid, uuid[]) from public, anon;
grant execute on function public.member_contacts(uuid, uuid[]) to authenticated;
