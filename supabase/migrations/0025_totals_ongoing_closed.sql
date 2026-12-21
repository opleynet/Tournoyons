-- Accueil : un covoiturage clôturé (voiture pleine, clôturé par l'auteur) dont le tournoi n'est pas terminé est toujours « en cours ».
create or replace function public.public_listing_totals(p_today date default current_date)
returns table (carpools_ongoing bigint, carpools_past bigint, housing bigint)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where l.kind = 'carpool' and e.end_date >= p_today)::bigint,
         count(*) filter (where l.kind = 'carpool' and e.end_date < p_today)::bigint,
         count(*) filter (where l.kind = 'housing' and l.status = 'active')::bigint
  from public.listings l
  join public.events e on e.id = l.event_id and e.status = 'published'
$$;
