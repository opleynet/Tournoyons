-- Étape 2a : profils, rôles, suspension, fonctions d'administration.

create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  username     text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text check (char_length(display_name) between 1 and 50),
  city         text check (char_length(city) between 1 and 100),
  avatar_url   text check (avatar_url ~ '^https://'),
  role         text not null default 'user' check (role in ('user','moderator','admin')),
  status       text not null default 'active' check (status in ('active','suspended')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index profiles_role_status_idx on public.profiles (role, status);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Création automatique du profil à l'inscription (Google, Facebook, e-mail).
-- Le rôle n'est JAMAIS lu dans les métadonnées fournies par l'utilisateur.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    'user_' || substr(replace(new.id::text, '-', ''), 1, 12),
    nullif(btrim(left(regexp_replace(
      coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
      '<[^>]*>', '', 'g'), 50)), '')
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Comptes existants (créés avant ce trigger)
insert into public.profiles (id, username, display_name)
select u.id, 'user_' || substr(replace(u.id::text, '-', ''), 1, 12),
       nullif(btrim(left(regexp_replace(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''), '<[^>]*>', '', 'g'), 50)), '')
from auth.users u on conflict (id) do nothing;

-- Aides pour la RLS : lisent la table en contournant la RLS (évite la récursion)
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = (select auth.uid()) and role = 'admin' and status = 'active');
$$;
create function public.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = (select auth.uid()) and status = 'active');
$$;
revoke all on function public.is_admin(), public.is_active() from public, anon;
grant execute on function public.is_admin(), public.is_active() to authenticated;

-- RLS profiles : on lit son propre profil (les admins lisent tout) ; on modifie le sien tant qu'on est actif
alter table public.profiles enable row level security;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and public.is_active())
  with check (id = (select auth.uid()));

-- Moindre privilège ; seules 4 colonnes sont modifiables par l'utilisateur (role et status exclus)
revoke all on public.profiles from anon, authenticated, service_role;
grant select on public.profiles to authenticated;
grant update (username, display_name, city, avatar_url) on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

-- Un compte suspendu ne peut plus créer d'événement
drop policy events_insert on public.events;
create policy events_insert on public.events for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'pending' and public.is_active());

-- Fonctions d'administration : revérifient elles-mêmes le rôle admin
create function public.admin_list_users(
  p_q text default null, p_role text default null, p_status text default null,
  p_limit int default 20, p_offset int default 0)
returns table (id uuid, username text, display_name text, city text, avatar_url text,
               role text, status text, created_at timestamptz, email text, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare pat text := '%' || replace(replace(replace(coalesce(p_q, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select p.id, p.username, p.display_name, p.city, p.avatar_url, p.role, p.status, p.created_at,
           u.email::text, count(*) over()
    from public.profiles p join auth.users u on u.id = p.id
    where (p_role is null or p.role = p_role)
      and (p_status is null or p.status = p_status)
      and (coalesce(p_q, '') = '' or p.username ilike pat or p.display_name ilike pat
           or p.city ilike pat or u.email ilike pat)
    order by p.created_at desc
    limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
end $$;

create function public.admin_set_user(p_id uuid, p_role text default null, p_status text default null)
returns public.profiles language plpgsql security definer set search_path = '' as $$
declare r public.profiles;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id = (select auth.uid()) then raise exception 'cannot_modify_self' using errcode = '42501'; end if;
  if p_role is null and p_status is null then raise exception 'empty_update' using errcode = '22023'; end if;
  update public.profiles set role = coalesce(p_role, role), status = coalesce(p_status, status)
   where id = p_id returning * into r;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_status = 'suspended' then
    update auth.users set banned_until = now() + interval '100 years' where id = p_id;  -- connexion refusée
    delete from auth.sessions where user_id = p_id;                                      -- sessions coupées
  elsif p_status = 'active' then
    update auth.users set banned_until = null where id = p_id;
  end if;
  return r;
end $$;

create function public.admin_delete_user(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id = (select auth.uid()) then raise exception 'cannot_modify_self' using errcode = '42501'; end if;
  delete from auth.users where id = p_id;  -- cascade : profil et événements créés
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;

revoke all on function public.admin_list_users(text, text, text, int, int),
                       public.admin_set_user(uuid, text, text),
                       public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_list_users(text, text, text, int, int),
                          public.admin_set_user(uuid, text, text),
                          public.admin_delete_user(uuid) to authenticated;
