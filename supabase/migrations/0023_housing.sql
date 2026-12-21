-- E3h : hébergement — fiche du logement, adresse privée, photos, candidatures par séjour.

-- Photos : adresses du stockage `listing-photos`, dans le dossier de l'auteur, 9 au plus (la première est la principale).
create function public.photos_ok(p_photos text[], p_uid uuid) returns boolean
language sql immutable set search_path = '' as $$
  select p_photos is not null
     and coalesce(cardinality(p_photos), 0) <= 9
     and not exists (
       select 1 from unnest(p_photos) u
       where u is null or u !~ ('^https://[a-z0-9.-]+/storage/v1/object/public/listing-photos/' || p_uid::text || '/[0-9a-f-]{36}/[A-Za-z0-9_.-]{1,100}$'))
$$;

alter table public.listings
  add column bedrooms smallint check (bedrooms between 0 and 20),
  add column beds     smallint check (beds between 1 and 30),
  add column area_m2  smallint check (area_m2 between 5 and 1000),
  add column photos   text[] not null default '{}',
  add constraint listings_photos_ok check (public.photos_ok(photos, user_id)),
  add constraint listings_housing_only check (kind = 'housing' or (bedrooms is null and beds is null and area_m2 is null and cardinality(photos) = 0));
grant insert (bedrooms, beds, area_m2, photos) on public.listings to authenticated;

-- Candidatures à un hébergement : arrivée, départ (jour de départ exclu des nuits), couchages demandés.
create table public.stay_requests (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  author_name text not null default '',
  arrive      date not null,
  depart      date not null,
  guests      smallint not null check (guests between 1 and 20),
  message     text check (char_length(message) <= 300),
  status      text not null default 'pending' check (status in ('pending','accepted','declined','withdrawn')),
  created_at  timestamptz not null default now(),
  constraint stay_requests_dates check (depart > arrive)
);
create unique index stay_requests_one_open on public.stay_requests (listing_id, user_id) where status in ('pending','accepted');
create index stay_requests_listing_idx on public.stay_requests (listing_id, created_at);
create index stay_requests_user_idx on public.stay_requests (user_id);
create trigger stay_requests_author_name before insert on public.stay_requests
  for each row execute function public.set_author_name();

-- Aides lues sans RLS (security definer) pour les politiques.
create function public.listing_kind(p_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select kind from public.listings where id = p_id;
$$;
create function public.listing_accepts_stay(p_id uuid, p_arrive date, p_depart date, p_guests int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listings
                 where id = p_id and kind = 'housing' and status = 'active'
                   and date_from <= p_arrive and date_to >= p_depart and seats >= p_guests);
$$;
create function public.is_accepted_guest(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.stay_requests
                 where listing_id = p_listing and user_id = (select auth.uid()) and status = 'accepted');
$$;
revoke all on function public.listing_kind(uuid), public.listing_accepts_stay(uuid, date, date, int), public.is_accepted_guest(uuid) from public, anon;
grant execute on function public.listing_kind(uuid), public.listing_accepts_stay(uuid, date, date, int), public.is_accepted_guest(uuid) to authenticated;

alter table public.stay_requests enable row level security;
create policy stays_select on public.stay_requests for select to authenticated
  using (public.is_active() and (status = 'accepted' or user_id = (select auth.uid()) or public.listing_owner(listing_id) = (select auth.uid())));
create policy stays_insert on public.stay_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_active() and status = 'pending'
              and public.listing_accepts_stay(listing_id, arrive, depart, guests) and public.listing_owner(listing_id) <> (select auth.uid()));
create policy stays_withdraw on public.stay_requests for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending' and public.is_active())
  with check (user_id = (select auth.uid()) and status = 'withdrawn');
create policy stays_decline on public.stay_requests for update to authenticated
  using (public.listing_owner(listing_id) = (select auth.uid()) and status = 'pending' and public.is_active())
  with check (status = 'declined');
revoke all on public.stay_requests from anon, authenticated, service_role;
grant select on public.stay_requests to authenticated;
grant insert (id, listing_id, user_id, arrive, depart, guests, message) on public.stay_requests to authenticated;
grant update (status) on public.stay_requests to authenticated;

-- Adresse privée : lue par l'auteur et par les invités dont la candidature est validée, jamais par les autres.
create table public.listing_addresses (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  address    text not null check (char_length(address) between 5 and 200)
);
alter table public.listing_addresses enable row level security;
create policy addresses_select on public.listing_addresses for select to authenticated
  using (public.is_active() and (public.listing_owner(listing_id) = (select auth.uid()) or public.is_accepted_guest(listing_id)));
create policy addresses_insert on public.listing_addresses for insert to authenticated
  with check (public.is_active() and public.listing_owner(listing_id) = (select auth.uid()) and public.listing_kind(listing_id) = 'housing');
revoke all on public.listing_addresses from anon, authenticated, service_role;
grant select on public.listing_addresses to authenticated;
grant insert (listing_id, address) on public.listing_addresses to authenticated;

-- Validation atomique : seul l'auteur ; chaque nuit doit garder assez de couchages.
create function public.accept_stay_request(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.stay_requests;
  l public.listings;
begin
  if not public.is_active() then raise exception 'compte inactif' using errcode = '42501'; end if;
  select * into r from public.stay_requests where id = p_request for update;
  if not found then raise exception 'candidature introuvable' using errcode = 'P0002'; end if;
  select * into l from public.listings where id = r.listing_id for update;
  if l.user_id <> (select auth.uid()) then raise exception 'réservé à l''auteur' using errcode = '42501'; end if;
  if r.status <> 'pending' then raise exception 'candidature déjà traitée' using errcode = '55000'; end if;
  if l.status <> 'active' or l.kind <> 'housing' then raise exception 'annonce clôturée' using errcode = '55000'; end if;
  if exists (
    select 1 from generate_series(r.arrive::timestamp, (r.depart - 1)::timestamp, interval '1 day') n(d)
    where coalesce((select sum(s.guests) from public.stay_requests s
                    where s.listing_id = l.id and s.status = 'accepted' and s.id <> r.id
                      and s.arrive <= n.d::date and s.depart > n.d::date), 0) + r.guests > l.seats
  ) then raise exception 'plus de couchage' using errcode = '55000'; end if;
  update public.stay_requests set status = 'accepted' where id = r.id;
end $$;
revoke all on function public.accept_stay_request(uuid) from public, anon;
grant execute on function public.accept_stay_request(uuid) to authenticated;

-- La recherche renvoie aussi photos, chambres, lits et surface (vignette et résumé dans les listes).
drop function public.search_listings(text, text, text, text, uuid, date, int, int);
create function public.search_listings(
  p_kind text, p_region text default null, p_department text default null, p_q text default null,
  p_event uuid default null, p_from date default null, p_limit int default 20, p_offset int default 0)
returns table (
  id uuid, event_id uuid, user_id uuid, author_name text, kind text, mode text, city text, stops text[], km_cost_cents integer, legs_km integer[],
  bedrooms smallint, beds smallint, area_m2 smallint, photos text[],
  date_from date, date_to date, depart_time text, seats smallint, price_cents integer, description text,
  status text, created_at timestamptz,
  event_name text, event_city text, event_country text, event_start date, event_end date,
  event_department text, event_region text, total_count bigint)
language sql stable security invoker set search_path = '' as $$
  select l.id, l.event_id, l.user_id, l.author_name, l.kind, l.mode, l.city, l.stops, l.km_cost_cents, l.legs_km,
         l.bedrooms, l.beds, l.area_m2, l.photos,
         l.date_from, l.date_to, l.depart_time, l.seats, l.price_cents, l.description, l.status, l.created_at,
         e.name, e.city, e.country::text, e.start_date, e.end_date, e.department, e.region,
         count(*) over ()
  from public.listings l
  join public.events e on e.id = l.event_id and e.status = 'published'
  where l.kind = p_kind
    and (p_region     is null or e.region = p_region)
    and (p_department is null or e.department = p_department)
    and (p_event      is null or e.id = p_event)
    and (p_from       is null or l.date_from >= p_from)
    and (p_q is null or e.name ilike '%' || replace(replace(replace(p_q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
                     or e.city ilike '%' || replace(replace(replace(p_q, '\', '\\'), '%', '\%'), '_', '\_') || '%')
  order by l.date_from asc, l.created_at asc
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)
$$;
revoke all on function public.search_listings(text, text, text, text, uuid, date, int, int) from public, anon;
grant execute on function public.search_listings(text, text, text, text, uuid, date, int, int) to authenticated;

-- Historique : les candidatures et séjours d'hébergement s'ajoutent à ceux du covoiturage.
create or replace function public.my_history(p_section text, p_today date default current_date, p_limit int default 20, p_offset int default 0)
returns table (total_count bigint, item jsonb)
language sql stable security invoker set search_path = '' as $$
  with me as (select (select auth.uid()) as uid),
  rows as (
    select l.created_at as at,
           jsonb_build_object(
             'at', l.created_at,
             'listing', jsonb_build_object('id', l.id, 'kind', l.kind, 'mode', l.mode, 'city', l.city, 'date_from', l.date_from, 'date_to', l.date_to, 'seats', l.seats, 'status', l.status),
             'event', jsonb_build_object('id', e.id, 'name', e.name, 'city', e.city, 'country', e.country::text, 'start_date', e.start_date, 'end_date', e.end_date)
           ) as item
    from public.listings l join public.events e on e.id = l.event_id and e.status = 'published', me
    where p_section = 'annonces' and l.user_id = me.uid
    union all
    select r.created_at,
           jsonb_build_object(
             'at', r.created_at,
             'listing', jsonb_build_object('id', l.id, 'kind', l.kind, 'mode', l.mode, 'city', l.city, 'date_from', l.date_from, 'date_to', l.date_to, 'seats', l.seats, 'status', l.status),
             'event', jsonb_build_object('id', e.id, 'name', e.name, 'city', e.city, 'country', e.country::text, 'start_date', e.start_date, 'end_date', e.end_date),
             'request', jsonb_build_object('id', r.id, 'status', r.status, 'city', r.city))
    from public.carpool_requests r
    join public.listings l on l.id = r.listing_id
    join public.events e on e.id = l.event_id and e.status = 'published', me
    where p_section = 'candidatures' and r.user_id = me.uid
    union all
    select s.created_at,
           jsonb_build_object(
             'at', s.created_at,
             'listing', jsonb_build_object('id', l.id, 'kind', l.kind, 'mode', l.mode, 'city', l.city, 'date_from', l.date_from, 'date_to', l.date_to, 'seats', l.seats, 'status', l.status),
             'event', jsonb_build_object('id', e.id, 'name', e.name, 'city', e.city, 'country', e.country::text, 'start_date', e.start_date, 'end_date', e.end_date),
             'request', jsonb_build_object('id', s.id, 'status', s.status, 'city', l.city))
    from public.stay_requests s
    join public.listings l on l.id = s.listing_id
    join public.events e on e.id = l.event_id and e.status = 'published', me
    where p_section = 'candidatures' and s.user_id = me.uid
    union all
    select p.created_at,
           jsonb_build_object(
             'at', p.created_at,
             'listing', jsonb_build_object('id', l.id, 'kind', l.kind, 'mode', l.mode, 'city', l.city, 'date_from', l.date_from, 'date_to', l.date_to, 'seats', l.seats, 'status', l.status),
             'event', jsonb_build_object('id', e.id, 'name', e.name, 'city', e.city, 'country', e.country::text, 'start_date', e.start_date, 'end_date', e.end_date),
             'reply', jsonb_build_object('id', p.id, 'body', left(p.body, 300)))
    from public.listing_replies p
    join public.listings l on l.id = p.listing_id
    join public.events e on e.id = l.event_id and e.status = 'published', me
    where p_section = 'reponses' and p.user_id = me.uid
    union all
    select e.end_date::timestamptz,
           jsonb_build_object(
             'at', e.end_date,
             'role', case when l.user_id = me.uid then 'author' else 'passenger' end,
             'listing', jsonb_build_object('id', l.id, 'kind', l.kind, 'mode', l.mode, 'city', l.city, 'date_from', l.date_from, 'date_to', l.date_to, 'seats', l.seats, 'status', l.status),
             'event', jsonb_build_object('id', e.id, 'name', e.name, 'city', e.city, 'country', e.country::text, 'start_date', e.start_date, 'end_date', e.end_date))
    from public.listings l join public.events e on e.id = l.event_id and e.status = 'published', me
    where p_section = 'trajets' and e.end_date < p_today
      and (l.user_id = me.uid
           or exists (select 1 from public.carpool_requests r where r.listing_id = l.id and r.user_id = me.uid and r.status = 'accepted')
           or exists (select 1 from public.stay_requests s where s.listing_id = l.id and s.user_id = me.uid and s.status = 'accepted'))
  )
  select count(*) over (), item from rows order by at desc
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)
$$;

-- Stockage des photos : public par adresse non devinable (comme les avatars) ; envoi limité au dossier du membre.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 512000, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 512000, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
create policy listing_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy listing_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy listing_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
