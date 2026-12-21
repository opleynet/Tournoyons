-- Accueil : tournois et annonces comptés pour le sport choisi (échecs par défaut). Membres : global.
drop function public.published_event_totals(date);
create function public.published_event_totals(p_today date, p_sport text default 'chess')
returns table (upcoming bigint, past bigint)
language sql stable security invoker set search_path = '' as $$
  select count(*) filter (where e.end_date >= p_today)::bigint,
         count(*) filter (where e.end_date <  p_today)::bigint
  from public.events e
  where e.status = 'published' and e.sport = p_sport
$$;
revoke all on function public.published_event_totals(date, text) from public;
grant execute on function public.published_event_totals(date, text) to anon, authenticated;

drop function public.public_listing_totals(date);
create function public.public_listing_totals(p_today date default current_date, p_sport text default 'chess')
returns table (carpools_ongoing bigint, carpools_past bigint, housing bigint)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where l.kind = 'carpool' and e.end_date >= p_today)::bigint,
         count(*) filter (where l.kind = 'carpool' and e.end_date < p_today)::bigint,
         count(*) filter (where l.kind = 'housing' and l.status = 'active')::bigint
  from public.listings l
  join public.events e on e.id = l.event_id and e.status = 'published' and e.sport = p_sport
$$;
revoke all on function public.public_listing_totals(date, text) from public;
grant execute on function public.public_listing_totals(date, text) to anon, authenticated;
