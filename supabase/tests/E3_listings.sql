-- Test d'intégration E3 (annulé à la fin). Exécuter avec un compte propriétaire.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
  ('aaaaaaaa-0000-4000-8000-0000000e3a01', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e3-admin@test.local'),
  ('bbbbbbbb-0000-4000-8000-0000000e3b02', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e3-a@test.local'),
  ('cccccccc-0000-4000-8000-0000000e3c03', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e3-b@test.local'),
  ('dddddddd-0000-4000-8000-0000000e3d04', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e3-susp@test.local');
update public.profiles set role = 'admin' where id = 'aaaaaaaa-0000-4000-8000-0000000e3a01';
update public.profiles set display_name = 'Alice Test' where id = 'bbbbbbbb-0000-4000-8000-0000000e3b02';
update public.profiles set status = 'suspended' where id = 'dddddddd-0000-4000-8000-0000000e3d04';
insert into public.events (id, name, start_date, end_date, country, city, status, created_by) values
  ('eeeeeeee-0000-4000-8000-0000000e3e01', 'Open test', '2027-03-10', '2027-03-12', 'FR', 'Paris', 'published', 'bbbbbbbb-0000-4000-8000-0000000e3b02'),
  ('eeeeeeee-0000-4000-8000-0000000e3e02', 'Tournoi caché', '2027-03-10', '2027-03-12', 'FR', 'Paris', 'pending', 'bbbbbbbb-0000-4000-8000-0000000e3b02');
create temp table r (t text, ok boolean);
grant all on r to authenticated, anon;

-- T1300 : anonyme, rien
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$ begin
  begin perform count(*) from public.listings; insert into r values ('T1300', false);
  exception when insufficient_privilege then insert into r values ('T1300', true); end;
end $$;

-- T1301 / T1302 : membre actif crée à son nom, nom d'auteur posé par déclencheur
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000e3b02","role":"authenticated"}', true);
insert into public.listings (id, event_id, user_id, kind, mode, city, date_from, seats, price_cents)
  values ('11110000-0000-4000-8000-0000000e3f01', 'eeeeeeee-0000-4000-8000-0000000e3e01', 'bbbbbbbb-0000-4000-8000-0000000e3b02', 'carpool', 'offer', 'Lyon', '2027-03-10', 3, 1500);
insert into r select 'T1301', count(*) = 1 from public.listings;
insert into r select 'T1302', author_name = 'Alice Test' from public.listings where id = '11110000-0000-4000-8000-0000000e3f01';
-- tournoi non publié refusé
do $$ begin
  begin insert into public.listings (event_id, user_id, kind, mode, city, date_from, seats)
    values ('eeeeeeee-0000-4000-8000-0000000e3e02', 'bbbbbbbb-0000-4000-8000-0000000e3b02', 'carpool', 'offer', 'Lyon', '2027-03-10', 2);
    insert into r values ('T1301b', false);
  exception when insufficient_privilege then insert into r values ('T1301b', true); end;
end $$;
-- au nom d'un autre refusé
do $$ begin
  begin insert into public.listings (event_id, user_id, kind, mode, city, date_from, seats)
    values ('eeeeeeee-0000-4000-8000-0000000e3e01', 'cccccccc-0000-4000-8000-0000000e3c03', 'carpool', 'offer', 'Lyon', '2027-03-10', 2);
    insert into r values ('T1301c', false);
  exception when insufficient_privilege then insert into r values ('T1301c', true); end;
end $$;
-- nom d'auteur imposé : la colonne n'est pas accordée à l'insertion
do $$ begin
  begin insert into public.listings (event_id, user_id, author_name, kind, mode, city, date_from, seats)
    values ('eeeeeeee-0000-4000-8000-0000000e3e01', 'bbbbbbbb-0000-4000-8000-0000000e3b02', 'Usurpé', 'carpool', 'offer', 'Lyon', '2027-03-10', 2);
    insert into r values ('T1302b', false);
  exception when insufficient_privilege then insert into r values ('T1302b', true); end;
end $$;
-- hébergement en demande refusé (contrainte)
do $$ begin
  begin insert into public.listings (event_id, user_id, kind, mode, city, date_from, date_to, seats)
    values ('eeeeeeee-0000-4000-8000-0000000e3e01', 'bbbbbbbb-0000-4000-8000-0000000e3b02', 'housing', 'request', 'Paris', '2027-03-10', '2027-03-12', 1);
    insert into r values ('T1301d', false);
  exception when check_violation then insert into r values ('T1301d', true); end;
end $$;

-- T1303 : un autre membre ne modifie rien ; l'auteur ne modifie que le statut
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000e3c03","role":"authenticated"}', true);
update public.listings set status = 'closed' where id = '11110000-0000-4000-8000-0000000e3f01';
reset role;
insert into r select 'T1303', status = 'active' from public.listings where id = '11110000-0000-4000-8000-0000000e3f01';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000e3b02","role":"authenticated"}', true);
do $$ begin
  begin update public.listings set city = 'Ailleurs' where id = '11110000-0000-4000-8000-0000000e3f01'; insert into r values ('T1303b', false);
  exception when insufficient_privilege then insert into r values ('T1303b', true); end;
end $$;

-- T1305 : réponse d'un autre membre ; refus si annonce clôturée
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000e3c03","role":"authenticated"}', true);
insert into public.listing_replies (id, listing_id, user_id, body) values ('22220000-0000-4000-8000-0000000e3f02', '11110000-0000-4000-8000-0000000e3f01', 'cccccccc-0000-4000-8000-0000000e3c03', 'Une place ?');
insert into r select 'T1305', count(*) = 1 from public.listing_replies;
reset role;
update public.listings set status = 'closed' where id = '11110000-0000-4000-8000-0000000e3f01';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000e3c03","role":"authenticated"}', true);
do $$ begin
  begin insert into public.listing_replies (listing_id, user_id, body) values ('11110000-0000-4000-8000-0000000e3f01', 'cccccccc-0000-4000-8000-0000000e3c03', 'Trop tard');
    insert into r values ('T1305b', false);
  exception when insufficient_privilege then insert into r values ('T1305b', true); end;
end $$;
reset role;
update public.listings set status = 'active' where id = '11110000-0000-4000-8000-0000000e3f01';

-- T1304 : suppression d'une annonce par un autre membre : 0 ligne ; admin : oui
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000e3c03","role":"authenticated"}', true);
delete from public.listings where id = '11110000-0000-4000-8000-0000000e3f01';
reset role;
insert into r select 'T1304', count(*) = 1 from public.listings where id = '11110000-0000-4000-8000-0000000e3f01';
-- suppression d'une réponse par l'auteur de l'annonce
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000e3b02","role":"authenticated"}', true);
delete from public.listing_replies where id = '22220000-0000-4000-8000-0000000e3f02';
reset role;
insert into r select 'T1304b', count(*) = 0 from public.listing_replies;
-- admin supprime l'annonce ; T1306 : réponses supprimées avec elle
insert into public.listing_replies (listing_id, user_id, body) values ('11110000-0000-4000-8000-0000000e3f01', 'cccccccc-0000-4000-8000-0000000e3c03', 'Bis');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000e3a01","role":"authenticated"}', true);
delete from public.listings where id = '11110000-0000-4000-8000-0000000e3f01';
reset role;
insert into r select 'T1304c', count(*) = 0 from public.listings;
insert into r select 'T1306', count(*) = 0 from public.listing_replies;

-- T1307 : compte suspendu, ni lecture ni écriture
insert into public.listings (id, event_id, user_id, kind, mode, city, date_from, seats) values ('11110000-0000-4000-8000-0000000e3f09', 'eeeeeeee-0000-4000-8000-0000000e3e01', 'bbbbbbbb-0000-4000-8000-0000000e3b02', 'carpool', 'offer', 'Nice', '2027-03-10', 2);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-4000-8000-0000000e3d04","role":"authenticated"}', true);
insert into r select 'T1307', count(*) = 0 from public.listings;
do $$ begin
  begin insert into public.listings (event_id, user_id, kind, mode, city, date_from, seats)
    values ('eeeeeeee-0000-4000-8000-0000000e3e01', 'dddddddd-0000-4000-8000-0000000e3d04', 'carpool', 'offer', 'Lyon', '2027-03-10', 2);
    insert into r values ('T1307b', false);
  exception when insufficient_privilege then insert into r values ('T1307b', true); end;
end $$;
reset role;
select t, ok from r order by t;
rollback;
