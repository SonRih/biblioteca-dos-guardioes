-- Fase 14.4B (ADR-079): foto do herói ({dono}/companions/{uuid}.{ext}). Bucket privado só do dono (outro usuário não lê,
-- não lista, não envia nem apaga), set_companion_photo (só do dono, só com o arquivo
-- enviado, devolve a anterior), list_companions com a foto e o expurgo das órfãs.

begin;

select plan(20);

set local storage.allow_delete_query = 'true';

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'companion-photos' $$,
  $$ values (false, 2097152::bigint, array['image/jpeg', 'image/png', 'image/webp']::text[]) $$,
  'bucket companion-photos privado, 2 MB, só JPEG/PNG/WebP'
);
select has_column('public', 'companions', 'photo_path', 'companions.photo_path existe');
select ok(
  not has_function_privilege('anon', 'public.set_companion_photo(uuid, text)', 'execute'),
  'anon não chama set_companion_photo'
);
select ok(
  has_function_privilege('service_role', 'public.set_companion_photo(uuid, text)', 'execute'),
  'service_role chama set_companion_photo (grants explícitos)'
);

-- A cadastra um herói e envia a foto ----------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.save_companion('01920000-0000-7000-8000-00000331a001', 'Ana');

select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id, metadata) values ('companion-photos',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f001.webp',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"size": 40000, "mimetype": "image/webp"}') $$,
  'A envia a foto na própria pasta'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('companion-photos',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f002.png',
       '{"size": 2097153, "mimetype": "image/png"}') $$,
  '42501', null, 'foto acima de 2 MB é rejeitada'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('companion-photos',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/rosto.png',
       '{"size": 100, "mimetype": "image/png"}') $$,
  '42501', null, 'nome fora do formato {user}/companions/{uuid}.{ext} é rejeitado'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('companion-photos',
       'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/companions/01920000-0000-7000-8000-00000331f003.png',
       '{"size": 100, "mimetype": "image/png"}') $$,
  '42501', null, 'A não envia na pasta de B'
);

select is(
  public.set_companion_photo('01920000-0000-7000-8000-00000331a001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f001.webp'),
  null, 'primeira foto: não havia anterior'
);
select is(
  (select photo_path from public.list_companions() where id = '01920000-0000-7000-8000-00000331a001'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f001.webp',
  'list_companions devolve a foto'
);
select throws_ok(
  $$ select public.set_companion_photo('01920000-0000-7000-8000-00000331a001',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f009.webp') $$,
  'P0002', null, 'não liga foto que não foi enviada'
);
select throws_ok(
  $$ select public.set_companion_photo('01920000-0000-7000-8000-00000331a001',
       'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/companions/01920000-0000-7000-8000-00000331f001.webp') $$,
  '22023', null, 'não liga caminho da pasta de outra pessoa'
);

-- B não vê nem mexe ---------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select is(
  (select count(*)::int from storage.objects where bucket_id = 'companion-photos'),
  0, 'B não lista nem lê a foto de A'
);
select throws_ok(
  $$ select public.set_companion_photo('01920000-0000-7000-8000-00000331a001', null) $$,
  'P0002', null, 'B não troca a foto do herói de A'
);
delete from storage.objects where bucket_id = 'companion-photos';

-- A troca a foto: recebe a anterior para apagar -----------------------------------------------------

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  (select count(*)::int from storage.objects where bucket_id = 'companion-photos'),
  1, 'o delete de B não apagou a foto de A'
);
insert into storage.objects (bucket_id, name, owner_id, metadata) values ('companion-photos',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f004.jpg',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"size": 30000, "mimetype": "image/jpeg"}');
select is(
  public.set_companion_photo('01920000-0000-7000-8000-00000331a001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f004.jpg'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f001.webp',
  'trocar devolve a foto anterior'
);
select is(
  public.set_companion_photo('01920000-0000-7000-8000-00000331a001', null),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f004.jpg',
  'tirar a foto devolve a anterior e deixa sem foto'
);
select lives_ok(
  $$ delete from storage.objects where bucket_id = 'companion-photos'
       and name = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f004.jpg' $$,
  'A apaga a própria foto'
);

-- Expurgo: órfã com mais de um dia sai; a ligada a um herói, não ------------------------------------

reset role;
update storage.objects set created_at = now() - interval '2 days' where bucket_id = 'companion-photos';
update public.companions set photo_path = null;
insert into storage.objects (bucket_id, name, owner_id, metadata, created_at) values ('companion-photos',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f005.png',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"size": 100, "mimetype": "image/png"}', now() - interval '2 days');
update public.companions set photo_path = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f005.png';

select results_eq(
  $$ select path from public.list_expired_trash_objects() where bucket = 'companion-photos' $$,
  $$ values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/companions/01920000-0000-7000-8000-00000331f001.webp'::text) $$,
  'o expurgo lista só a foto órfã antiga'
);
select throws_ok(
  $$ update public.companions set photo_path = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/companions/01920000-0000-7000-8000-00000331f005.png' $$,
  '23514', null, 'photo_path precisa estar na pasta do dono do herói'
);

select * from finish();
rollback;
