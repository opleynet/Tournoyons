-- E3h2 : coordonnées partagées après validation (T2300–T2308). Tout est annulé par le rollback.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
  ('e3d10000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-owner@test.local'),
  ('e3d20000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-guest@test.local'),
  ('e3d30000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-pending@test.local'),
  ('e3d40000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-other@test.local'),
  ('e3d50000-0000-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-pass@test.local');
update public.profiles set phone = '0611111111', contact_email = 'owner@c.fr' where id = 'e3d10000-0000-4000-8000-000000000001';
update public.profiles set phone = '0622222222' where id = 'e3d20000-0000-4000-8000-000000000002';
update public.profiles set phone = '0633333333' where id = 'e3d30000-0000-4000-8000-000000000003';
update public.profiles set phone = '0644444444' where id = 'e3d40000-0000-4000-8000-000000000004';
update public.profiles set phone = '0655555555' where id = 'e3d50000-0000-4000-8000-000000000005';
insert into public.events (id, name, start_date, end_date, country, city, status, created_by) values ('e3e10000-0000-4000-8000-000000000001', 'Open', '2027-03-10', '2027-03-12', 'FR', 'Lyon', 'published', 'e3d10000-0000-4000-8000-000000000001');
insert into public.listings (id, event_id, user_id, kind, mode, city, date_from, date_to, seats, bedrooms, beds) values ('e3a10000-0000-4000-8000-000000000001','e3e10000-0000-4000-8000-000000000001','e3d10000-0000-4000-8000-000000000001','housing','offer','Lyon','2027-03-09','2027-03-13',4,1,2);
insert into public.listings (id, event_id, user_id, kind, mode, city, date_from, seats, stops) values ('e3a10000-0000-4000-8000-000000000002','e3e10000-0000-4000-8000-000000000001','e3d10000-0000-4000-8000-000000000001','carpool','offer','Paris','2027-03-10',3,'{}');
insert into public.stay_requests (listing_id, user_id, arrive, depart, guests) values
  ('e3a10000-0000-4000-8000-000000000001','e3d20000-0000-4000-8000-000000000002','2027-03-10','2027-03-12',1),
  ('e3a10000-0000-4000-8000-000000000001','e3d30000-0000-4000-8000-000000000003','2027-03-10','2027-03-12',1);
update public.stay_requests set status = 'accepted' where user_id = 'e3d20000-0000-4000-8000-000000000002';
insert into public.carpool_requests (listing_id, user_id, city, after_index) values ('e3a10000-0000-4000-8000-000000000002','e3d50000-0000-4000-8000-000000000005','Mâcon (71)',0);
update public.carpool_requests set status = 'accepted';
create temp table r (t text, ok boolean);
grant all on r to authenticated, anon;
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"e3d10000-0000-4000-8000-000000000001","role":"authenticated"}', true);
insert into r select 'T2300 l''hébergeur lit le téléphone de l''invité validé, pas des autres',
  (select array_agg(phone order by phone) from public.member_contacts('e3a10000-0000-4000-8000-000000000001', array['e3d20000-0000-4000-8000-000000000002','e3d30000-0000-4000-8000-000000000003','e3d40000-0000-4000-8000-000000000004']::uuid[])) = array['0622222222'];
insert into r select 'T2308 le conducteur lit le passager validé du covoiturage',
  (select array_agg(phone) from public.member_contacts('e3a10000-0000-4000-8000-000000000002', array['e3d50000-0000-4000-8000-000000000005','e3d20000-0000-4000-8000-000000000002']::uuid[])) = array['0655555555'];
insert into r select 'T2305 profil d''un autre illisible directement', (select count(*) from public.profiles where id <> 'e3d10000-0000-4000-8000-000000000001') = 0;
update public.profiles set phone = '+33 6 12 34 56 78', contact_email = 'moi@exemple.fr', show_federation = false, show_chessbar = false where id = 'e3d10000-0000-4000-8000-000000000001';
insert into r select 'T2307 je modifie mon téléphone, mon e-mail et mes sports', (select phone = '+33 6 12 34 56 78' and not show_federation and not show_chessbar from public.profiles where id = 'e3d10000-0000-4000-8000-000000000001');
do $$ begin begin update public.profiles set phone = 'abc' where id = 'e3d10000-0000-4000-8000-000000000001'; insert into r values ('T2306 téléphone invalide refusé', false);
 exception when sqlstate '23514' then insert into r values ('T2306 téléphone invalide refusé', true); end; end $$;
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"e3d20000-0000-4000-8000-000000000002","role":"authenticated"}', true);
insert into r select 'T2301 l''invité validé lit les coordonnées de l''hébergeur seulement',
  (select array_agg(user_id::text) from public.member_contacts('e3a10000-0000-4000-8000-000000000001', array['e3d10000-0000-4000-8000-000000000001','e3d30000-0000-4000-8000-000000000003']::uuid[])) = array['e3d10000-0000-4000-8000-000000000001'];
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"e3d30000-0000-4000-8000-000000000003","role":"authenticated"}', true);
insert into r select 'T2302 candidat en attente : rien', (select count(*) from public.member_contacts('e3a10000-0000-4000-8000-000000000001', array['e3d10000-0000-4000-8000-000000000001','e3d20000-0000-4000-8000-000000000002']::uuid[])) = 0;
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"e3d40000-0000-4000-8000-000000000004","role":"authenticated"}', true);
insert into r select 'T2303 membre sans lien : rien', (select count(*) from public.member_contacts('e3a10000-0000-4000-8000-000000000001', array['e3d10000-0000-4000-8000-000000000001','e3d20000-0000-4000-8000-000000000002']::uuid[])) = 0;
reset role; set local role anon;
do $$ begin begin perform * from public.member_contacts('e3a10000-0000-4000-8000-000000000001', array['e3d10000-0000-4000-8000-000000000001']::uuid[]); insert into r values ('T2304 anonyme refusé', false);
 exception when sqlstate '42501' then insert into r values ('T2304 anonyme refusé', true); end; end $$;
reset role;
select * from r order by t;
rollback;
