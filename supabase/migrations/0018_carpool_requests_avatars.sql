-- E3c : frais au km, candidatures de covoiturage, cartes de membres, avatars de profil.

-- Frais : coût au km (centimes) et distances des tronçons (km entiers) calculées par le serveur.
alter table public.listings
  add column km_cost_cents integer not null default 15 check (km_cost_cents between 0 and 100),
  add column legs_km integer[] check (legs_km is null or (cardinality(legs_km) between 1 and 6 and array_position(legs_km, null) is null)),
  add constraint listings_legs_match check (legs_km is null or cardinality(legs_km) = cardinality(stops) + 1);
grant insert (km_cost_cents, legs_km) on public.listings to authenticated;

-- Candidatures.
create table public.carpool_requests (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  author_name text not null default '',
  city        text not null check (char_length(city) between 1 and 100),
  after_index smallint not null check (after_index between 0 and 5),
  message     text check (char_length(message) <= 300),
  status      text not null default 'pending' check (status in ('pending','accepted','declined','withdrawn')),
  created_at  timestamptz not null default now()
);
create unique index carpool_requests_one_open on public.carpool_requests (listing_id, user_id) where status in ('pending','accepted');
create index carpool_requests_listing_idx on public.carpool_requests (listing_id, created_at);
create index carpool_requests_user_idx on public.carpool_requests (user_id);
create trigger carpool_requests_author_name before insert on public.carpool_requests
  for each row execute function public.set_author_name();

create function public.listing_accepts_requests(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listings where id = p_id and kind = 'carpool' and status = 'active');
$$;
revoke all on function public.listing_accepts_requests(uuid) from public, anon;
grant execute on function public.listing_accepts_requests(uuid) to authenticated;

alter table public.carpool_requests enable row level security;
create policy requests_select on public.carpool_requests for select to authenticated
  using (public.is_active() and (status = 'accepted' or user_id = (select auth.uid()) or public.listing_owner(listing_id) = (select auth.uid())));
create policy requests_insert on public.carpool_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_active() and status = 'pending'
              and public.listing_accepts_requests(listing_id) and public.listing_owner(listing_id) <> (select auth.uid()));
create policy requests_withdraw on public.carpool_requests for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending' and public.is_active())
  with check (user_id = (select auth.uid()) and status = 'withdrawn');
create policy requests_decline on public.carpool_requests for update to authenticated
  using (public.listing_owner(listing_id) = (select auth.uid()) and status = 'pending' and public.is_active())
  with check (status = 'declined');

revoke all on public.carpool_requests from anon, authenticated, service_role;
grant select on public.carpool_requests to authenticated;
grant insert (id, listing_id, user_id, city, after_index, message) on public.carpool_requests to authenticated;
grant update (status) on public.carpool_requests to authenticated;

-- Validation d'une candidature : atomique (places, étapes, km). Seul l'auteur de l'annonce peut l'appeler.
create function public.accept_carpool_request(p_request uuid, p_stops text[], p_legs integer[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.carpool_requests;
  l public.listings;
begin
  if not public.is_active() then raise exception 'compte inactif' using errcode = '42501'; end if;
  select * into r from public.carpool_requests where id = p_request for update;
  if not found then raise exception 'candidature introuvable' using errcode = 'P0002'; end if;
  select * into l from public.listings where id = r.listing_id for update;
  if l.user_id <> (select auth.uid()) then raise exception 'réservé à l''auteur' using errcode = '42501'; end if;
  if r.status <> 'pending' then raise exception 'candidature déjà traitée' using errcode = '55000'; end if;
  if l.status <> 'active' or l.kind <> 'carpool' then raise exception 'annonce clôturée' using errcode = '55000'; end if;
  if (select count(*) from public.carpool_requests where listing_id = l.id and status = 'accepted') >= l.seats then
    raise exception 'plus de place' using errcode = '55000';
  end if;
  if not public.stops_ok(p_stops, 'carpool') then raise exception 'étapes invalides' using errcode = '22023'; end if;
  if p_legs is not null and cardinality(p_legs) <> cardinality(p_stops) + 1 then raise exception 'km invalides' using errcode = '22023'; end if;
  update public.listings set stops = p_stops, legs_km = p_legs where id = l.id;
  update public.carpool_requests set status = 'accepted' where id = r.id;
end $$;
revoke all on function public.accept_carpool_request(uuid, text[], integer[]) from public, anon;
grant execute on function public.accept_carpool_request(uuid, text[], integer[]) to authenticated;

-- Cartes de membres (nom + avatar) pour les annonces : seuls ces deux champs sont exposés, aux membres actifs.
create function public.member_cards(p_ids uuid[]) returns table (id uuid, name text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce(nullif(btrim(p.display_name), ''), p.username), p.avatar_url
  from public.profiles p
  where public.is_active() and p.status = 'active' and p.id = any (p_ids[1:60])
$$;
revoke all on function public.member_cards(uuid[]) from public, anon;
grant execute on function public.member_cards(uuid[]) to authenticated;

-- Avatars : adresse du stockage `avatars`, dossier du membre (l'API vérifie aussi l'hôte et le dossier).
alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check check (
  avatar_url is null or avatar_url ~ '^https://[a-z0-9.-]+/storage/v1/object/public/avatars/[0-9a-f-]{36}/[A-Za-z0-9_.-]{1,100}$');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 307200, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 307200, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
