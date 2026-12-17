-- Étape 1 : table des événements + RLS
create table public.events (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 3 and 120),
  sport       text not null default 'chess' check (sport in ('chess','table_tennis','badminton')),
  description text check (char_length(description) <= 2000),
  start_date  date not null,
  end_date    date not null,
  country     char(2) not null check (country = upper(country)),
  city        text not null check (char_length(city) between 1 and 100),
  cadence     text check (cadence in ('blitz','rapid','classic')),
  website_url text check (website_url ~ '^https://'),
  status      text not null default 'pending' check (status in ('pending','published','rejected')),
  created_by  uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint events_dates_ok check (start_date <= end_date)
);

create index events_search_idx on public.events (sport, status, country, start_date);
create index events_created_by_idx on public.events (created_by);
-- Étape 2 : colonne geography(Point) + index GIST pour la recherche par rayon (PostGIS).

alter table public.events enable row level security;

-- Lecture : événements publiés, ou ses propres événements
create policy events_select on public.events for select
  using (status = 'published' or created_by = (select auth.uid()));

-- Création : connecté, uniquement en "pending", à son nom
create policy events_insert on public.events for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'pending');

-- Aucune policy update/delete en E1 : seule la modération (E4, rôle service) pourra publier.
