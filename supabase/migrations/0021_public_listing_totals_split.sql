-- Accueil : covoiturages en cours (actifs, tournoi pas terminé) et passés (tournoi terminé, clôturés compris) ; hébergements actifs.
-- Seuls des totaux sont exposés (aucune donnée personnelle). Tournois publiés seulement.
drop function public.public_listing_totals();
create function public.public_listing_totals(p_today date default current_date)
returns table (carpools_ongoing bigint, carpools_past bigint, housing bigint)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where l.kind = 'carpool' and l.status = 'active' and e.end_date >= p_today)::bigint,
         count(*) filter (where l.kind = 'carpool' and e.end_date < p_today)::bigint,
         count(*) filter (where l.kind = 'housing' and l.status = 'active')::bigint
  from public.listings l
  join public.events e on e.id = l.event_id and e.status = 'published'
$$;
revoke all on function public.public_listing_totals(date) from public;
grant execute on function public.public_listing_totals(date) to anon, authenticated;
