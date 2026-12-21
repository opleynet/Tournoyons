-- E2d2 : sports du profil et filtre de la recherche d'annonces (T2310–T2315). Tout est annulé par le rollback.
-- Les tests T2314/T2315 utilisent « contient / ne contient pas » : la base peut déjà contenir des annonces réelles.
begin;
insert into auth.users (id, instance_id, aud, role, email) values ('e3f10000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's1@test.local');
insert into public.events (id, name, sport, start_date, end_date, country, city, status, created_by) values
 ('e3f20000-0000-4000-8000-000000000001', 'Open chess', 'chess', '2027-03-10', '2027-03-12', 'FR', 'Lyon', 'published', 'e3f10000-0000-4000-8000-000000000001'),
 ('e3f20000-0000-4000-8000-000000000002', 'Main poker', 'poker', '2027-03-10', '2027-03-12', 'FR', 'Paris', 'published', 'e3f10000-0000-4000-8000-000000000001');
insert into public.listings (event_id, user_id, kind, mode, city, date_from, seats, stops) values
 ('e3f20000-0000-4000-8000-000000000001','e3f10000-0000-4000-8000-000000000001','carpool','offer','Dijon','2027-03-10',2,'{}'),
 ('e3f20000-0000-4000-8000-000000000002','e3f10000-0000-4000-8000-000000000001','carpool','offer','Dijon','2027-03-10',2,'{}');
create temp table r (t text, ok boolean);
grant all on r to authenticated, anon;
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"e3f10000-0000-4000-8000-000000000001","role":"authenticated"}', true);
insert into r select 'T2310 sports par défaut = échecs', (select sports = '{chess}' from public.profiles where id = 'e3f10000-0000-4000-8000-000000000001');
update public.profiles set sports = '{chess,poker}' where id = 'e3f10000-0000-4000-8000-000000000001';
insert into r select 'T2311 échecs + poker acceptés', (select sports = '{chess,poker}' from public.profiles where id = 'e3f10000-0000-4000-8000-000000000001');
do $$ begin begin update public.profiles set sports = '{}' where id = 'e3f10000-0000-4000-8000-000000000001'; insert into r values ('T2312 liste vide refusée', false);
 exception when sqlstate '23514' then insert into r values ('T2312 liste vide refusée', true); end; end $$;
do $$ begin begin update public.profiles set sports = '{golf}' where id = 'e3f10000-0000-4000-8000-000000000001'; insert into r values ('T2313 sport inconnu refusé', false);
 exception when sqlstate '23514' then insert into r values ('T2313 sport inconnu refusé', true); end; end $$;
insert into r select 'T2314 recherche : échecs par défaut', ('Open chess' = any(array_agg(event_name))) and not ('Main poker' = any(array_agg(event_name))) from public.search_listings('carpool');
insert into r select 'T2315 recherche : poker', ('Main poker' = any(array_agg(event_name))) and not ('Open chess' = any(array_agg(event_name))) from public.search_listings(p_kind => 'carpool', p_sport => 'poker');
reset role;
select * from r order by t;
rollback;
