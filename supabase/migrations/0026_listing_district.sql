-- Ville (obligatoire) et quartier (facultatif) séparés, pour le covoiturage comme pour l'hébergement.
alter table public.listings add column district text check (district is null or char_length(district) between 1 and 80);
grant insert (district) on public.listings to authenticated;

-- La recherche renvoie aussi le quartier.
drop function public.search_listings(text, text, text, text, uuid, date, int, int);
create function public.search_listings(
  p_kind text, p_region text default null, p_department text default null, p_q text default null,
  p_event uuid default null, p_from date default null, p_limit int default 20, p_offset int default 0)
returns table (
  id uuid, event_id uuid, user_id uuid, author_name text, kind text, mode text, city text, district text, stops text[], km_cost_cents integer, legs_km integer[],
  bedrooms smallint, beds smallint, area_m2 smallint, photos text[],
  date_from date, date_to date, depart_time text, seats smallint, price_cents integer, description text,
  status text, created_at timestamptz,
  event_name text, event_city text, event_country text, event_start date, event_end date,
  event_department text, event_region text, total_count bigint)
language sql stable security invoker set search_path = '' as $$
  select l.id, l.event_id, l.user_id, l.author_name, l.kind, l.mode, l.city, l.district, l.stops, l.km_cost_cents, l.legs_km,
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
