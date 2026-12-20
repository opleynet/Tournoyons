-- Étape 3 : annonces de covoiturage et d'hébergement rattachées à un tournoi, avec réponses.
-- Lecture et écriture réservées aux membres connectés et actifs. Aucune coordonnée stockée.

create table public.listings (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  author_name text not null default '',
  kind        text not null check (kind in ('carpool','housing')),
  mode        text not null check (mode in ('offer','request')),
  city        text not null check (char_length(city) between 1 and 100),
  date_from   date not null,
  date_to     date,
  depart_time text check (depart_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  seats       smallint not null,
  price_cents integer check (price_cents between 0 and 100000),
  description text check (char_length(description) <= 1000),
  status      text not null default 'active' check (status in ('active','closed')),
  created_at  timestamptz not null default now(),
  constraint listings_housing_offer check (kind = 'carpool' or mode = 'offer'),
  constraint listings_seats check ((kind = 'carpool' and seats between 1 and 8) or (kind = 'housing' and seats between 1 and 20)),
  constraint listings_dates check (
    (kind = 'carpool' and date_to is null)
    or (kind = 'housing' and date_to is not null and date_to >= date_from and depart_time is null))
);
create index listings_event_idx on public.listings (event_id, kind, date_from);
create index listings_user_idx on public.listings (user_id);

create table public.listing_replies (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  author_name text not null default '',
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index listing_replies_listing_idx on public.listing_replies (listing_id, created_at);
create index listing_replies_user_idx on public.listing_replies (user_id);

-- Nom d'auteur : instantané posé par le serveur (nom affiché ou pseudo), jamais fourni par le client.
create function public.set_author_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select coalesce(nullif(btrim(p.display_name), ''), p.username) into new.author_name
  from public.profiles p where p.id = new.user_id;
  new.author_name := coalesce(new.author_name, '');
  return new;
end $$;
revoke all on function public.set_author_name() from public, anon, authenticated;
create trigger listings_author_name before insert on public.listings
  for each row execute function public.set_author_name();
create trigger listing_replies_author_name before insert on public.listing_replies
  for each row execute function public.set_author_name();

-- Annonce active ? (lue sans RLS pour la policy des réponses)
create function public.listing_is_active(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listings where id = p_id and status = 'active');
$$;
create function public.listing_owner(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.listings where id = p_id;
$$;
create function public.event_is_published(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events where id = p_id and status = 'published');
$$;
revoke all on function public.listing_is_active(uuid), public.listing_owner(uuid), public.event_is_published(uuid) from public, anon;
grant execute on function public.listing_is_active(uuid), public.listing_owner(uuid), public.event_is_published(uuid) to authenticated;

alter table public.listings enable row level security;
alter table public.listing_replies enable row level security;

create policy listings_select on public.listings for select to authenticated
  using (public.is_active() and public.event_is_published(event_id));
create policy listings_insert on public.listings for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_active() and status = 'active' and public.event_is_published(event_id));
create policy listings_update on public.listings for update to authenticated
  using (user_id = (select auth.uid()) and public.is_active())
  with check (user_id = (select auth.uid()));
create policy listings_delete on public.listings for delete to authenticated
  using ((user_id = (select auth.uid()) and public.is_active()) or public.is_admin());

create policy replies_select on public.listing_replies for select to authenticated
  using (public.is_active() and exists (select 1 from public.listings l where l.id = listing_id));
create policy replies_insert on public.listing_replies for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_active() and public.listing_is_active(listing_id));
create policy replies_delete on public.listing_replies for delete to authenticated
  using (public.is_admin()
         or (public.is_active() and (user_id = (select auth.uid()) or public.listing_owner(listing_id) = (select auth.uid()))));

-- Moindre privilège : l'auteur ne peut changer que le statut de son annonce.
revoke all on public.listings, public.listing_replies from anon, authenticated, service_role;
grant select, delete on public.listings to authenticated;
grant insert (id, event_id, user_id, kind, mode, city, date_from, date_to, depart_time, seats, price_cents, description, status)
  on public.listings to authenticated;
grant update (status) on public.listings to authenticated;
grant select, delete on public.listing_replies to authenticated;
grant insert (id, listing_id, user_id, body) on public.listing_replies to authenticated;
