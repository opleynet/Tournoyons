-- Étape 7a : import des tournois FFE.
-- Colonnes de source et de détail, unicité (source, source_ref), et deux fonctions d'import
-- (SECURITY DEFINER) réservées à un admin connecté ou au porteur d'un secret d'import.

alter table public.events
  add column source            text     check (source in ('ffe')),
  add column source_ref        text     check (source_ref ~ '^[0-9]{1,9}$'),
  add column address           text     check (char_length(address) <= 300),
  add column organizer         text     check (char_length(organizer) <= 200),
  add column rounds            smallint check (rounds between 1 and 99),
  add column time_control      text     check (char_length(time_control) <= 40),
  add column fee_senior        text     check (char_length(fee_senior) <= 40),
  add column fee_junior        text     check (char_length(fee_junior) <= 40),
  add column details_fetched_at timestamptz,
  add constraint events_source_pair check ((source is null) = (source_ref is null));

create unique index events_source_ref_uidx on public.events (source, source_ref) where source is not null;

-- Un utilisateur ordinaire ne peut pas se faire passer pour une source (ni réserver un numéro FFE).
drop policy events_insert on public.events;
create policy events_insert on public.events for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'pending' and source is null);

-- Secrets d'import : on ne stocke que l'empreinte SHA-256. Table fermée (RLS sans policy, aucun droit).
create table public.import_tokens (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  label      text not null,
  created_at timestamptz not null default now()
);
alter table public.import_tokens enable row level security;
revoke all on public.import_tokens from anon, authenticated, service_role;

create function public.import_authorized(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or (p_token is not null and exists (
           select 1 from public.import_tokens t
           where t.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')));
$$;

-- Écrit (ou met à jour) des tournois FFE. Renvoie {inserted, updated}.
-- Liste seule (has_details=false) : ne touche pas aux détails déjà récupérés.
create function public.import_events(p_events jsonb, p_token text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
  v_ins int := 0;
  v_upd int := 0;
begin
  if not public.import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_events is null or jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 200 then
    raise exception 'invalid payload' using errcode = '22023';
  end if;

  v_owner := case when public.is_admin() then auth.uid() end;
  if v_owner is null then
    select id into v_owner from public.profiles where role = 'admin' and status = 'active' order by created_at limit 1;
  end if;
  if v_owner is null then raise exception 'no admin' using errcode = '22023'; end if;

  with src as (
    select * from jsonb_to_recordset(p_events) as x(
      source_ref text, name text, city text, start_date date, end_date date, cadence text,
      website_url text, description text, address text, organizer text, rounds smallint,
      time_control text, fee_senior text, fee_junior text, has_details boolean)
  ), up as (
    insert into public.events as e
      (name, sport, description, start_date, end_date, country, city, cadence, website_url, status, created_by,
       source, source_ref, address, organizer, rounds, time_control, fee_senior, fee_junior, details_fetched_at)
    select left(s.name, 120), 'chess', left(s.description, 2000), s.start_date, coalesce(s.end_date, s.start_date), 'FR',
           left(s.city, 100), s.cadence, s.website_url, 'published', v_owner,
           'ffe', s.source_ref, left(s.address, 300), left(s.organizer, 200), s.rounds,
           left(s.time_control, 40), left(s.fee_senior, 40), left(s.fee_junior, 40),
           case when s.has_details then now() end
    from src s
    on conflict (source, source_ref) where source is not null do update set
      name      = excluded.name,
      city      = excluded.city,
      start_date = excluded.start_date,
      cadence   = coalesce(e.cadence, excluded.cadence),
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

  return jsonb_build_object('inserted', v_ins, 'updated', v_upd);
end $$;

-- Tournois FFE dont la fiche manque ou date de plus de 7 jours (à venir ou en cours), avec leurs données de liste.
create function public.import_pending_refs(p_limit int default 20, p_token text default null)
returns table (source_ref text, name text, city text, start_date date, end_date date, cadence text)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.import_authorized(p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select e.source_ref, e.name, e.city, e.start_date, e.end_date, e.cadence from public.events e
    where e.source = 'ffe' and e.end_date >= current_date - 1
      and (e.details_fetched_at is null or e.details_fetched_at < now() - interval '7 days')
    order by e.details_fetched_at nulls first, e.start_date
    limit greatest(1, least(coalesce(p_limit, 20), 50));
end $$;

revoke all on function public.import_authorized(text), public.import_events(jsonb, text), public.import_pending_refs(int, text) from public;
grant execute on function public.import_events(jsonb, text), public.import_pending_refs(int, text) to anon, authenticated;
-- import_authorized n'est appelée que par les deux fonctions ci-dessus (même propriétaire).
revoke all on function public.import_authorized(text) from anon, authenticated, service_role;
