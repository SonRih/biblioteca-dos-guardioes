-- Storage: buckets e políticas {user_id}/… (ADR-030, doc 05).
--
-- As linhas de storage.objects são inseridas como o storage-api faria (com o
-- papel e o JWT do usuário). O limite do bucket é aplicado pelo storage-api; as
-- políticas repetem tamanho/tipo pelos metadados, o que é testado aqui.

begin;

select plan(22);

-- DELETE em storage.objects só passa com a flag que o storage-api liga; aqui ela
-- simula o storage-api, para que a RLS de DELETE seja o que está sob teste.
set local storage.allow_delete_query = 'true';

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values ('01920000-0000-7000-8000-0000000000c1', 'Hades');

-- Buckets ------------------------------------------------------------------------------------

select results_eq(
  $$ select id, public, file_size_limit, allowed_mime_types from storage.buckets where id in ('avatars', 'captures') order by id $$,
  $$ values ('avatars'::text, false, 2097152::bigint, array['image/jpeg', 'image/png', 'image/webp']::text[]),
            ('captures'::text, false, 10485760::bigint, array['image/jpeg', 'image/png', 'image/webp']::text[]) $$,
  'buckets privados com limite de 10 MB (capturas) e 2 MB (avatares), só JPEG/PNG/WebP'
);

-- A envia uma captura e o avatar ------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id, metadata) values ('captures',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-00000000a009.png',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"size": 5000, "mimetype": "image/png"}') $$,
  'A envia captura na própria pasta'
);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id, metadata) values ('avatars',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/avatar/rosto.webp',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"size": 1000, "mimetype": "image/webp"}') $$,
  'A envia avatar na própria pasta'
);
update public.profiles set avatar_path = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/avatar/rosto.webp';

select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('captures',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-00000000a00a.png',
       '{"size": 10485761, "mimetype": "image/png"}') $$,
  '42501', null, 'captura acima de 10 MB é rejeitada'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('avatars',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/avatar/grande.png',
       '{"size": 2097153, "mimetype": "image/png"}') $$,
  '42501', null, 'avatar acima de 2 MB é rejeitado'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('captures',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-00000000a00b.svg',
       '{"size": 100, "mimetype": "image/svg+xml"}') $$,
  '42501', null, 'SVG é rejeitado'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('avatars',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/avatar/anim.gif',
       '{"size": 100, "mimetype": "image/gif"}') $$,
  '42501', null, 'GIF é rejeitado'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('captures',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-00000000a00c.png',
       '{"size": 100, "mimetype": "image/jpeg"}') $$,
  '42501', null, 'extensão incoerente com o tipo é rejeitada'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('captures',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/meu-arquivo.png',
       '{"size": 100, "mimetype": "image/png"}') $$,
  '42501', null, 'nome de captura fora do formato {id v7}.{ext} é rejeitado'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('captures',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/outra/01920000-0000-7000-8000-00000000a00d.png',
       '{"size": 100, "mimetype": "image/png"}') $$,
  '42501', null, 'subpasta fora do padrão é rejeitada'
);

-- B contra a pasta de A ------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('captures',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-00000000b009.png',
       '{"size": 100, "mimetype": "image/png"}') $$,
  '42501', null, 'B não grava captura na pasta de A'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('avatars',
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/avatar/troca.png',
       '{"size": 100, "mimetype": "image/png"}') $$,
  '42501', null, 'B não grava avatar na pasta de A'
);
select is(
  (select count(*) from storage.objects where bucket_id = 'captures'),
  0::bigint,
  'B não lê arquivos de captura de A sem linha visível'
);
select is_empty(
  $$ update storage.objects set metadata = '{}' where bucket_id = 'avatars' returning id $$,
  'B não sobrescreve o avatar de A'
);
select is_empty(
  $$ delete from storage.objects where bucket_id = 'avatars' returning id $$,
  'B não apaga o avatar de A'
);
select is(
  (select count(*) from storage.objects where bucket_id = 'avatars'),
  1::bigint,
  'B vê o avatar atual de A (cartão mínimo)'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is((select count(*) from storage.objects), 0::bigint, 'anônimo não lê arquivos de perfil privado');

-- Captura visível segue a RLS da linha em public.captures ---------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
insert into public.user_games (id, game_id, visibility) values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c1', 'PUBLIC');
insert into public.captures (id, user_game_id, mime_type, size_bytes, date_precision, visibility)
values ('01920000-0000-7000-8000-00000000a009', '01920000-0000-7000-8000-00000000a001', 'image/png', 5000, 'UNKNOWN', 'PUBLIC');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*) from storage.objects where bucket_id = 'captures'),
  0::bigint,
  'captura PUBLIC em biblioteca PRIVATE: arquivo continua invisível'
);

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.user_settings set library_visibility = 'PUBLIC', profile_visibility = 'PUBLIC';

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*) from storage.objects where bucket_id = 'captures'),
  1::bigint,
  'captura visível: B lê o arquivo'
);
select is_empty(
  $$ delete from storage.objects where bucket_id = 'captures' returning id $$,
  'B não apaga a captura de A'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is((select count(*) from storage.objects), 2::bigint, 'anônimo lê captura e avatar PUBLIC');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is_empty(
  $$ delete from storage.objects where bucket_id = 'captures' returning id $$,
  'A não apaga pela API o arquivo de uma captura registrada (só o expurgo)'
);

select * from finish();

rollback;
