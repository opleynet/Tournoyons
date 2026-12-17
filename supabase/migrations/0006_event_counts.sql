-- Étape 2b (accueil) : nombre de tournois publiés et non terminés, par sport.
-- security invoker : la RLS de `events` s'applique. Le filtre sur le statut est explicite,
-- car la policy de lecture laisse aussi voir ses propres événements en attente.
create or replace function public.published_event_counts(p_today date)
returns table (sport text, total bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select e.sport, count(*)::bigint
  from public.events e
  where e.status = 'published' and e.end_date >= p_today
  group by e.sport
$$;

revoke all on function public.published_event_counts(date) from public;
grant execute on function public.published_event_counts(date) to anon, authenticated;
