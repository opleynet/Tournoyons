-- Tests d'intégration T60–T63 : `supabase test db`
begin;
select plan(5);

insert into auth.users (id, instance_id, aud, role, email) values
  ('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@test.dev'),
  ('22222222-2222-4222-8222-222222222222','00000000-0000-0000-0000-000000000000','authenticated','authenticated','b@test.dev');

insert into public.events (id, name, start_date, end_date, country, city, status, created_by)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Tournoi caché','2027-03-10','2027-03-12','FR','Paris','pending','11111111-1111-4111-8111-111111111111');

-- T60 : un anonyme ne voit pas un événement pending
set local role anon;
select is((select count(*)::int from public.events), 0, 'T60 anonyme : 0 ligne pending');

-- T61 : insertion directe en published refusée
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select throws_ok($$insert into public.events (name,start_date,end_date,country,city,status,created_by)
  values ('Faux publié','2027-01-01','2027-01-02','FR','Lyon','published','22222222-2222-4222-8222-222222222222')$$,
  '42501', null, 'T61 insertion published refusée');

-- T62 : created_by d'un autre refusé
select throws_ok($$insert into public.events (name,start_date,end_date,country,city,created_by)
  values ('Usurpation','2027-01-01','2027-01-02','FR','Lyon','11111111-1111-4111-8111-111111111111')$$,
  '42501', null, 'T62 usurpation created_by refusée');

-- T63 : un non-créateur ne peut pas modifier (0 ligne affectée, aucune policy update)
update public.events set name = 'Piraté' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
reset role;
select is((select name from public.events where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'Tournoi caché', 'T63 modification refusée');

-- Contrôle : le créateur voit son pending
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.events), 1, 'Le créateur voit son événement pending');

select * from finish();
rollback;
