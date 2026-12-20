-- E3c : candidatures, validation, cartes de membres, avatars (T1500–T1515).
-- À exécuter tel quel : tout est annulé par le rollback. Résultat attendu : toutes les lignes à ok = true.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
  ('bbbbbbbb-0000-4000-8000-0000000e3b02', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-owner@test.local'),
  ('cccccccc-0000-4000-8000-0000000e3c03', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-p1@test.local'),
  ('dddddddd-0000-4000-8000-0000000e3d04', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-p2@test.local'),
  ('ffffffff-0000-4000-8000-0000000e3f05', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-other@test.local');
update public.profiles set display_name = 'Conducteur' where id = 'bbbbbbbb-0000-4000-8000-0000000e3b02';
insert into public.events (id, name, start_date, end_date, country, city, status, created_by) values ('eeeeeeee-0000-4000-8000-0000000e3e01', 'Open', '2027-03-10', '2027-03-12', 'FR', 'Lyon', 'published', 'bbbbbbbb-0000-4000-8000-0000000e3b02');
insert into public.listings (id, event_id, user_id, kind, mode, city, stops, legs_km, date_from, seats) values ('11110000-0000-4000-8000-0000000e3f01','eeeeeeee-0000-4000-8000-0000000e3e01','bbbbbbbb-0000-4000-8000-0000000e3b02','carpool','offer','Paris (75)', array['Dijon (21)'], array[310,190], '2027-03-10', 1);
create temp table r (t text, ok boolean);
grant all on r to authenticated, anon;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000e3c03","role":"authenticated"}', true);
insert into public.carpool_requests (id, listing_id, user_id, city, after_index, message) values ('22220000-0000-4000-8000-0000000e3f02','11110000-0000-4000-8000-0000000e3f01','cccccccc-0000-4000-8000-0000000e3c03','Mâcon (71)',1,'Bonjour');
insert into r select 'T1500 candidature créée, nom posé', (select author_name from public.carpool_requests) is not null;
do $$ begin begin insert into public.carpool_requests (listing_id, user_id, city, after_index) values ('11110000-0000-4000-8000-0000000e3f01','cccccccc-0000-4000-8000-0000000e3c03','X',0); insert into r values ('T1501 doublon refusé', false);
 exception when unique_violation then insert into r values ('T1501 doublon refusé', true); end; end $$;
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000e3b02","role":"authenticated"}', true);
do $$ begin begin insert into public.carpool_requests (listing_id, user_id, city, after_index) values ('11110000-0000-4000-8000-0000000e3f01','bbbbbbbb-0000-4000-8000-0000000e3b02','X',0); insert into r values ('T1502 auteur ne candidate pas', false);
 exception when insufficient_privilege then insert into r values ('T1502 auteur ne candidate pas', true); end; end $$;
insert into r select 'T1503 auteur voit la candidature en attente', (select count(*) from public.carpool_requests) = 1;
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-4000-8000-0000000e3f05","role":"authenticated"}', true);
insert into r select 'T1504 autre membre ne voit rien', (select count(*) from public.carpool_requests) = 0;
do $$ begin begin perform public.accept_carpool_request('22220000-0000-4000-8000-0000000e3f02', array['Dijon (21)','Mâcon (71)'], array[310,100,90]); insert into r values ('T1505 non-auteur ne valide pas', false);
 exception when insufficient_privilege then insert into r values ('T1505 non-auteur ne valide pas', true); end; end $$;
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000e3b02","role":"authenticated"}', true);
select public.accept_carpool_request('22220000-0000-4000-8000-0000000e3f02', array['Dijon (21)','Mâcon (71)'], array[310,100,90]);
reset role;
insert into r select 'T1506 étape ajoutée et km mis à jour', (select stops from public.listings) = array['Dijon (21)','Mâcon (71)'] and (select legs_km from public.listings) = array[310,100,90];
insert into r select 'T1507 candidature acceptée', (select status from public.carpool_requests) = 'accepted';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-4000-8000-0000000e3f05","role":"authenticated"}', true);
insert into r select 'T1508 passager accepté visible', (select count(*) from public.carpool_requests) = 1;
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-4000-8000-0000000e3d04","role":"authenticated"}', true);
insert into public.carpool_requests (id, listing_id, user_id, city, after_index) values ('33330000-0000-4000-8000-0000000e3f03','11110000-0000-4000-8000-0000000e3f01','dddddddd-0000-4000-8000-0000000e3d04','Beaune (21)',1);
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000e3b02","role":"authenticated"}', true);
do $$ begin begin perform public.accept_carpool_request('33330000-0000-4000-8000-0000000e3f03', array['Dijon (21)','Mâcon (71)','Beaune (21)'], array[1,1,1,1]); insert into r values ('T1509 plus de place', false);
 exception when sqlstate '55000' then insert into r values ('T1509 plus de place', true); end; end $$;
update public.carpool_requests set status = 'declined' where id = '33330000-0000-4000-8000-0000000e3f03';
reset role;
insert into r select 'T1510 refus', (select status from public.carpool_requests where id = '33330000-0000-4000-8000-0000000e3f03') = 'declined';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000e3b02","role":"authenticated"}', true);
update public.carpool_requests set status = 'accepted' where id = '33330000-0000-4000-8000-0000000e3f03';
reset role;
insert into r select 'T1511 pas de validation hors fonction', (select status from public.carpool_requests where id = '33330000-0000-4000-8000-0000000e3f03') = 'declined';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-4000-8000-0000000e3f05","role":"authenticated"}', true);
insert into r select 'T1512 cartes de membres', (select name from public.member_cards(array['bbbbbbbb-0000-4000-8000-0000000e3b02'::uuid])) = 'Conducteur';
reset role; set local role anon;
do $$ begin begin perform * from public.member_cards(array[]::uuid[]); insert into r values ('T1513 anonyme refusé', false);
 exception when insufficient_privilege then insert into r values ('T1513 anonyme refusé', true); end; end $$;
reset role;
do $$ begin begin update public.profiles set avatar_url = 'https://evil.example/pixel.png' where id = 'bbbbbbbb-0000-4000-8000-0000000e3b02'; insert into r values ('T1514 avatar externe refusé', false);
 exception when check_violation then insert into r values ('T1514 avatar externe refusé', true); end; end $$;
update public.profiles set avatar_url = 'https://osxmohxirtqlbwuixoos.supabase.co/storage/v1/object/public/avatars/bbbbbbbb-0000-4000-8000-0000000e3b02/a1.jpg' where id = 'bbbbbbbb-0000-4000-8000-0000000e3b02';
insert into r select 'T1515 avatar du stockage accepté', true;
select t, ok from r order by t;
rollback;
