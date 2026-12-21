-- E8 : historique du membre (T1800–T1807). Tout est annulé par le rollback ; attendu : toutes les lignes ok = true.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
  ('bbbbbbbb-0000-4000-8000-0000000e8b02', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h-owner@test.local'),
  ('cccccccc-0000-4000-8000-0000000e8c03', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h-pass@test.local'),
  ('ffffffff-0000-4000-8000-0000000e8f05', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h-other@test.local');
insert into public.events (id, name, start_date, end_date, country, city, status, created_by) values
  ('eeeeeeee-0000-4000-8000-0000000e8e01', 'Futur', '2027-03-10', '2027-03-12', 'FR', 'Lyon', 'published', 'bbbbbbbb-0000-4000-8000-0000000e8b02'),
  ('eeeeeeee-0000-4000-8000-0000000e8e02', 'Passé', '2020-03-10', '2020-03-12', 'FR', 'Nice', 'published', 'bbbbbbbb-0000-4000-8000-0000000e8b02');
insert into public.listings (id, event_id, user_id, kind, mode, city, date_from, seats) values
  ('11110000-0000-4000-8000-0000000e8f01','eeeeeeee-0000-4000-8000-0000000e8e01','bbbbbbbb-0000-4000-8000-0000000e8b02','carpool','offer','Paris (75)','2027-03-10',2),
  ('11110000-0000-4000-8000-0000000e8f02','eeeeeeee-0000-4000-8000-0000000e8e02','bbbbbbbb-0000-4000-8000-0000000e8b02','carpool','offer','Paris (75)','2020-03-10',2);
insert into public.carpool_requests (id, listing_id, user_id, city, after_index, status) values
  ('22220000-0000-4000-8000-0000000e8f03','11110000-0000-4000-8000-0000000e8f01','cccccccc-0000-4000-8000-0000000e8c03','Dijon (21)',0,'pending'),
  ('22220000-0000-4000-8000-0000000e8f04','11110000-0000-4000-8000-0000000e8f02','cccccccc-0000-4000-8000-0000000e8c03','Dijon (21)',0,'accepted');
insert into public.listing_replies (listing_id, user_id, body) values ('11110000-0000-4000-8000-0000000e8f01','cccccccc-0000-4000-8000-0000000e8c03','Bonjour');
create temp table r (t text, ok boolean);
grant all on r to authenticated, anon;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000e8b02","role":"authenticated"}', true);
insert into r select 'T1800 annonces : les 2 miennes, total 2', count(*) = 2 and min(total_count) = 2 from public.my_history('annonces', '2026-12-21');
insert into r select 'T1801 trajets passés : seulement le tournoi terminé, rôle auteur', count(*) = 1 and bool_and(item->>'role' = 'author' and item->'event'->>'name' = 'Passé') from public.my_history('trajets', '2026-12-21');
insert into r select 'T1802 le conducteur n’a ni candidature ni réponse à son nom', (select count(*) from public.my_history('candidatures')) = 0 and (select count(*) from public.my_history('reponses')) = 0;

reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000e8c03","role":"authenticated"}', true);
insert into r select 'T1803 candidatures : 2, avec statut', count(*) = 2 and bool_or(item->'request'->>'status' = 'pending') and bool_or(item->'request'->>'status' = 'accepted') from public.my_history('candidatures');
insert into r select 'T1804 réponses : 1', count(*) = 1 and bool_and(item->'reply'->>'body' = 'Bonjour') from public.my_history('reponses');
insert into r select 'T1805 trajets passés du passager accepté, rôle passager', count(*) = 1 and bool_and(item->>'role' = 'passenger') from public.my_history('trajets', '2026-12-21');
insert into r select 'T1806 un passager n’a aucune annonce', (select count(*) from public.my_history('annonces')) = 0;

reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"ffffffff-0000-4000-8000-0000000e8f05","role":"authenticated"}', true);
insert into r select 'T1807 un autre membre ne voit rien', (select count(*) from public.my_history('annonces')) + (select count(*) from public.my_history('candidatures')) + (select count(*) from public.my_history('reponses')) + (select count(*) from public.my_history('trajets', '2026-12-21')) = 0;
reset role; set local role anon;
do $$ begin begin perform * from public.my_history('annonces'); insert into r values ('T1808 anonyme refusé', false);
 exception when insufficient_privilege then insert into r values ('T1808 anonyme refusé', true); end; end $$;
reset role;
select t, ok from r order by t;
rollback;
