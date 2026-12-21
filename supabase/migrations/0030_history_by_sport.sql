-- Historique : limité au sport choisi (sport du tournoi), échecs par défaut.
drop function public.my_history(text, date, int, int);
create function public.my_history(p_section text, p_today date default current_date, p_sport text default 'chess', p_limit int default 20, p_offset int default 0)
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
    from public.listings l join public.events e on e.id = l.event_id and e.status = 'published' and e.sport = p_sport, me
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
    join public.events e on e.id = l.event_id and e.status = 'published' and e.sport = p_sport, me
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
    join public.events e on e.id = l.event_id and e.status = 'published' and e.sport = p_sport, me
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
    join public.events e on e.id = l.event_id and e.status = 'published' and e.sport = p_sport, me
    where p_section = 'reponses' and p.user_id = me.uid
    union all
    select e.end_date::timestamptz,
           jsonb_build_object(
             'at', e.end_date,
             'role', case when l.user_id = me.uid then 'author' else 'passenger' end,
             'listing', jsonb_build_object('id', l.id, 'kind', l.kind, 'mode', l.mode, 'city', l.city, 'date_from', l.date_from, 'date_to', l.date_to, 'seats', l.seats, 'status', l.status),
             'event', jsonb_build_object('id', e.id, 'name', e.name, 'city', e.city, 'country', e.country::text, 'start_date', e.start_date, 'end_date', e.end_date))
    from public.listings l join public.events e on e.id = l.event_id and e.status = 'published' and e.sport = p_sport, me
    where p_section = 'trajets' and e.end_date < p_today
      and (l.user_id = me.uid
           or exists (select 1 from public.carpool_requests r where r.listing_id = l.id and r.user_id = me.uid and r.status = 'accepted')
           or exists (select 1 from public.stay_requests s where s.listing_id = l.id and s.user_id = me.uid and s.status = 'accepted'))
  )
  select count(*) over (), item from rows order by at desc
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)
$$;

revoke all on function public.my_history(text, date, text, int, int) from public, anon;
grant execute on function public.my_history(text, date, text, int, int) to authenticated;
