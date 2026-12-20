-- Test d'intégration E2d (annulé à la fin). Exécuter avec un compte propriétaire.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
  ('aaaaaaaa-0000-4000-8000-00000000e2d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e2d-a@test.local'),
  ('bbbbbbbb-1111-4000-8000-00000000e2d2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e2d-b@test.local');
create temp table r (t text, ok boolean);
grant all on r to authenticated, anon;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000e2d1","role":"authenticated"}', true);
-- T600 : l'utilisateur modifie ses champs d'identité
update public.profiles set first_name='Marie', last_name='Dupont', fide_id='4123456', ffe_licence='K12345', chessbar_username='marie.75'
  where id='aaaaaaaa-0000-4000-8000-00000000e2d1';
insert into r select 'T600', first_name='Marie' and fide_id='4123456' from public.profiles where id='aaaaaaaa-0000-4000-8000-00000000e2d1';
-- T601 : numéro FIDE invalide refusé
do $$ begin
  begin update public.profiles set fide_id='abc' where id='aaaaaaaa-0000-4000-8000-00000000e2d1'; insert into r values ('T601', false);
  exception when check_violation then insert into r values ('T601', true); end;
end $$;
-- T602 : federation_data non modifiable directement
do $$ begin
  begin update public.profiles set federation_data='{"x":1}' where id='aaaaaaaa-0000-4000-8000-00000000e2d1'; insert into r values ('T602', false);
  exception when insufficient_privilege then insert into r values ('T602', true); end;
end $$;
-- T603 : la fonction dédiée écrit pour l'appelant
select public.set_my_federation_data('{"source":"FIDE"}'::jsonb);
insert into r select 'T603', federation_data->>'source'='FIDE' from public.profiles where id='aaaaaaaa-0000-4000-8000-00000000e2d1';
-- T604 : l'autre utilisateur ne voit pas ce profil ni ces champs
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-1111-4000-8000-00000000e2d2","role":"authenticated"}', true);
insert into r select 'T604', count(*)=0 from public.profiles where id='aaaaaaaa-0000-4000-8000-00000000e2d1';
-- T605 : et sa propre fonction n'écrit que chez lui
select public.set_my_federation_data('{"source":"AUTRE"}'::jsonb);
reset role;
insert into r select 'T605', (select federation_data->>'source' from public.profiles where id='aaaaaaaa-0000-4000-8000-00000000e2d1')='FIDE';
-- T606 : anonyme : pas d'exécution
set local role anon;
do $$ begin
  begin perform public.set_my_federation_data('{}'::jsonb); insert into r values ('T606', false);
  exception when insufficient_privilege then insert into r values ('T606', true); end;
end $$;
reset role;
select * from r order by t;
rollback;
