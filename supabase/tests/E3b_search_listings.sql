-- Test d'intégration de search_listings (annulé à la fin). T1260–T1268 : voir docs/tests/E3-annonces-cahier-de-tests.md
begin;
insert into auth.users (id, instance_id, aud, role, email) values
  ('bbbbbbbb-0000-4000-8000-0000000e3b02', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e16-a@test.local'),
  ('dddddddd-0000-4000-8000-0000000e3d04', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e16-susp@test.local');
update public.profiles set status = 'suspended' where id = 'dddddddd-0000-4000-8000-0000000e3d04';
insert into public.events (id, name, start_date, end_date, country, city, status, created_by, department, region) values
  ('eeeeeeee-0000-4000-8000-0000000e3e01', 'Open de Lyon', '2027-03-10', '2027-03-12', 'FR', 'Lyon', 'published', 'bbbbbbbb-0000-4000-8000-0000000e3b02', '69', '84'),
  ('eeeeeeee-0000-4000-8000-0000000e3e02', 'Blitz de Marseille', '2027-03-20', '2027-03-21', 'FR', 'Marseille', 'published', 'bbbbbbbb-0000-4000-8000-0000000e3b02', '13', '93'),
  ('eeeeeeee-0000-4000-8000-0000000e3e03', 'Caché', '2027-03-20', '2027-03-21', 'FR', 'Nice', 'pending', 'bbbbbbbb-0000-4000-8000-0000000e3b02', '06', '93');
insert into public.listings (event_id, user_id, kind, mode, city, date_from, seats) values
  ('eeeeeeee-0000-4000-8000-0000000e3e02', 'bbbbbbbb-0000-4000-8000-0000000e3b02', 'carpool', 'offer', 'Nice', '2027-03-19', 2),
  ('eeeeeeee-0000-4000-8000-0000000e3e01', 'bbbbbbbb-0000-4000-8000-0000000e3b02', 'carpool', 'offer', 'Dijon', '2027-03-11', 2),
  ('eeeeeeee-0000-4000-8000-0000000e3e01', 'bbbbbbbb-0000-4000-8000-0000000e3b02', 'carpool', 'offer', 'Perrache', '2027-03-09', 2),
  ('eeeeeeee-0000-4000-8000-0000000e3e03', 'bbbbbbbb-0000-4000-8000-0000000e3b02', 'carpool', 'offer', 'Caché', '2027-03-09', 2);
create temp table r (t text, ok boolean);
grant all on r to authenticated, anon;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000e3b02","role":"authenticated"}', true);
insert into r select 'T1260', (select string_agg(city, ',' order by date_from) from public.search_listings('carpool')) = 'Perrache,Dijon,Nice';
insert into r select 'T1261', (select count(*) from public.search_listings('carpool', '84')) = 2;
insert into r select 'T1262', (select string_agg(city, ',') from public.search_listings('carpool', null, '13')) = 'Nice';
insert into r select 'T1263', (select string_agg(city, ',') from public.search_listings('carpool', null, null, 'marseille')) = 'Nice';
insert into r select 'T1264', (select count(*) from public.search_listings('carpool', null, null, '%')) = 0;
insert into r select 'T1265', (select min(total_count) from public.search_listings('carpool', null, null, null, null, '2027-03-11')) = 2;
insert into r select 'T1266', (select count(*) from public.search_listings('carpool', null, null, null, null, null, 1, 1)) = 1;
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-4000-8000-0000000e3d04","role":"authenticated"}', true);
insert into r select 'T1267', (select count(*) from public.search_listings('carpool')) = 0;
reset role; set local role anon;
do $$ begin begin perform * from public.search_listings('carpool'); insert into r values ('T1268', false);
  exception when insufficient_privilege then insert into r values ('T1268', true); end; end $$;
reset role;
select t, ok from r order by t;
rollback;
