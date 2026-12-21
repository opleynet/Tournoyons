-- Accueil : le logement a aussi « en cours » / « passés », comme les onglets Actifs / Passés de la page Logement.
-- en cours = annonce ouverte et tournoi pas fini ; passés = annonce clôturée ou tournoi fini. `housing` (annonces ouvertes) est gardé pour l'ancienne version du site.
drop function public.public_listing_totals(date, text);
create function public.public_listing_totals(p_today date default current_date, p_sport text default 'chess')
returns table (carpools_ongoing bigint, carpools_past bigint, housing bigint, housing_ongoing bigint, housing_past bigint)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where l.kind = 'carpool' and e.end_date >= p_today)::bigint,
         count(*) filter (where l.kind = 'carpool' and e.end_date < p_today)::bigint,
         count(*) filter (where l.kind = 'housing' and l.status = 'active')::bigint,
         count(*) filter (where l.kind = 'housing' and l.status = 'active' and e.end_date >= p_today)::bigint,
         count(*) filter (where l.kind = 'housing' and (l.status <> 'active' or e.end_date < p_today))::bigint
  from public.listings l
  join public.events e on e.id = l.event_id and e.status = 'published' and e.sport = p_sport
$$;
revoke all on function public.public_listing_totals(date, text) from public;
grant execute on function public.public_listing_totals(date, text) to anon, authenticated;
