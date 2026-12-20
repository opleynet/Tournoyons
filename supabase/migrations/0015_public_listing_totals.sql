-- Accueil : nombre d'annonces actives (covoiturage, hébergement) de tournois publiés.
-- security definer : les annonces sont réservées aux membres, mais ces deux totaux sont publics (aucune donnée personnelle).
create function public.public_listing_totals()
returns table (carpools bigint, housing bigint)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where l.kind = 'carpool')::bigint,
         count(*) filter (where l.kind = 'housing')::bigint
  from public.listings l
  join public.events e on e.id = l.event_id and e.status = 'published'
  where l.status = 'active'
$$;
revoke all on function public.public_listing_totals() from public;
grant execute on function public.public_listing_totals() to anon, authenticated;
