-- Accueil « La communauté en chiffres » : totaux publics (aucune donnée personnelle).
-- Appliquée sur le projet « Tournoyons ».

-- Tournois publiés : à venir (ou en cours : fin >= aujourd'hui) et passés. security invoker : la RLS s'applique.
create function public.published_event_totals(p_today date)
returns table (upcoming bigint, past bigint)
language sql stable security invoker set search_path = '' as $$
  select count(*) filter (where e.end_date >= p_today)::bigint,
         count(*) filter (where e.end_date <  p_today)::bigint
  from public.events e
  where e.status = 'published'
$$;
revoke all on function public.published_event_totals(date) from public;
grant execute on function public.published_event_totals(date) to anon, authenticated;

-- Membres : nombre de comptes actifs et nouveaux depuis une date (security definer : ne renvoie que deux nombres).
create function public.public_user_stats(p_since timestamptz)
returns table (total bigint, recent bigint)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where p.status = 'active')::bigint,
         count(*) filter (where p.status = 'active' and p.created_at >= p_since)::bigint
  from public.profiles p
$$;
revoke all on function public.public_user_stats(timestamptz) from public;
grant execute on function public.public_user_stats(timestamptz) to anon, authenticated;

drop function public.published_event_counts(date);
