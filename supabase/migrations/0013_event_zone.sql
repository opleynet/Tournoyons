-- Étape 7b : zone géographique des tournois (département et région) pour filtrer la recherche.
-- Codes INSEE : département (01…95, 2A, 2B, 971…) et région (84, 93, 11…). Renseignés par l'import FFE.

alter table public.events
  add column department text check (department ~ '^(\d{2,3}|2A|2B)$'),
  add column region     text check (region ~ '^\d{2}$');
create index events_zone_idx on public.events (sport, status, country, region, department, start_date);

create or replace function public.import_events(p_events jsonb, p_token text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
  v_admin boolean := public.is_admin();
  v_ins int := 0;
  v_upd int := 0;
begin
  if not public.import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_events is null or jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 200 then
    raise exception 'invalid payload' using errcode = '22023';
  end if;

  v_owner := case when v_admin then auth.uid() end;
  if v_owner is null then
    select id into v_owner from public.profiles where role = 'admin' and status = 'active' order by created_at limit 1;
  end if;
  if v_owner is null then raise exception 'no admin' using errcode = '22023'; end if;

  with src as (
    select * from jsonb_to_recordset(p_events) as x(
      source_ref text, name text, city text, start_date date, end_date date, cadence text,
      website_url text, department text, region text, description text, address text, organizer text, rounds smallint,
      time_control text, fee_senior text, fee_junior text, has_details boolean)
  ), up as (
    insert into public.events as e
      (name, sport, description, start_date, end_date, country, city, cadence, website_url, department, region, status, created_by,
       source, source_ref, address, organizer, rounds, time_control, fee_senior, fee_junior, details_fetched_at)
    select left(s.name, 120), 'chess', left(s.description, 2000), s.start_date, coalesce(s.end_date, s.start_date), 'FR',
           left(s.city, 100), s.cadence, s.website_url, s.department, s.region, 'published', v_owner,
           'ffe', s.source_ref, left(s.address, 300), left(s.organizer, 200), s.rounds,
           left(s.time_control, 40), left(s.fee_senior, 40), left(s.fee_junior, 40),
           case when s.has_details then now() end
    from src s
    on conflict (source, source_ref) where source is not null do update set
      name      = excluded.name,
      city      = excluded.city,
      start_date = excluded.start_date,
      cadence   = coalesce(e.cadence, excluded.cadence),
      department = coalesce(excluded.department, e.department),
      region    = coalesce(excluded.region, e.region),
      end_date  = case when excluded.details_fetched_at is not null or e.details_fetched_at is null then excluded.end_date else e.end_date end,
      description = case when excluded.details_fetched_at is not null then excluded.description else e.description end,
      address   = case when excluded.details_fetched_at is not null then excluded.address else e.address end,
      organizer = case when excluded.details_fetched_at is not null then excluded.organizer else e.organizer end,
      rounds    = case when excluded.details_fetched_at is not null then excluded.rounds else e.rounds end,
      time_control = case when excluded.details_fetched_at is not null then excluded.time_control else e.time_control end,
      fee_senior = case when excluded.details_fetched_at is not null then excluded.fee_senior else e.fee_senior end,
      fee_junior = case when excluded.details_fetched_at is not null then excluded.fee_junior else e.fee_junior end,
      details_fetched_at = coalesce(excluded.details_fetched_at, e.details_fetched_at)
    returning (xmax = 0) as inserted
  )
  select count(*) filter (where inserted), count(*) filter (where not inserted) into v_ins, v_upd from up;

  insert into public.import_runs (mode, admin_id, inserted, updated)
  values (case when v_admin then 'manual' else 'auto' end, case when v_admin then auth.uid() end, v_ins, v_upd);

  return jsonb_build_object('inserted', v_ins, 'updated', v_upd);
end $$;


drop function public.import_pending_refs(int, text);
create function public.import_pending_refs(p_limit int default 20, p_token text default null)
returns table (source_ref text, name text, city text, start_date date, end_date date, cadence text, department text)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select e.source_ref, e.name, e.city, e.start_date, e.end_date, e.cadence, e.department from public.events e
    where e.source = 'ffe' and e.end_date >= current_date - 1
      and (e.details_fetched_at is null or e.details_fetched_at < now() - interval '7 days')
    order by e.details_fetched_at nulls first, e.start_date
    limit greatest(1, least(coalesce(p_limit, 20), 50));
end $$;
revoke all on function public.import_pending_refs(int, text) from public;
grant execute on function public.import_pending_refs(int, text) to anon, authenticated;
