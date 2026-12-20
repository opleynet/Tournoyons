-- Étapes intermédiaires d'un covoiturage (0 à 5, dans l'ordre du trajet).
create function public.stops_ok(p_stops text[], p_kind text) returns boolean
language sql immutable set search_path = '' as $$
  select p_stops is not null
     and coalesce(cardinality(p_stops), 0) <= 5
     and (p_kind = 'carpool' or coalesce(cardinality(p_stops), 0) = 0)
     and not exists (select 1 from unnest(p_stops) s where s is null or char_length(s) not between 1 and 100)
$$;

alter table public.listings
  add column stops text[] not null default '{}',
  add constraint listings_stops_ok check (public.stops_ok(stops, kind));
grant insert (stops) on public.listings to authenticated;

-- La recherche renvoie aussi les étapes.
drop function public.search_listings(text, text, text, text, uuid, date, int, int);
create function public.search_listings(
  p_kind text, p_region text default null, p_department text default null, p_q text default null,
  p_event uuid default null, p_from date default null, p_limit int default 20, p_offset int default 0)
returns table (
  id uuid, event_id uuid, user_id uuid, author_name text, kind text, mode text, city text, stops text[],
  date_from date, date_to date, depart_time text, seats smallint, price_cents integer, description text,
  status text, created_at timestamptz,
  event_name text, event_city text, event_country text, event_start date, event_end date,
  event_department text, event_region text, total_count bigint)
language sql stable security invoker set search_path = '' as $$
  select l.id, l.event_id, l.user_id, l.author_name, l.kind, l.mode, l.city, l.stops,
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
