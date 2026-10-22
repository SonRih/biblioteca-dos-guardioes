-- Conta (doc 04 §5, doc 05, ADR-018, ADR-030, ADR-037).
--
-- Usuários:
--   A: metadata válida (alice / Alice)
--   B: sem metadata
--   C: username já usado (ALICE → alice) e display_name com caractere de controle
--   D: username inválido ("ab") e display_name com espaços nas pontas

begin;

select plan(61);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local', '{"username": "alice", "display_name": "Alice"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local', null),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local', '{"username": "ALICE", "display_name": "Ca\u0007rol"}'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'd@teste.local', '{"username": "ab", "display_name": "  Dora  "}');

-- Cadastro ---------------------------------------------------------------------

select is(
  (select username::text from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'alice',
  'cadastro usa username válido da metadata'
);
select is(
  (select display_name from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'Alice',
  'cadastro usa display_name válido da metadata'
);
select matches(
  (select username::text from public.profiles where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  '^guardiao_[0-9a-f]{8}$',
  'sem metadata: username placeholder'
);
select is(
  (select display_name from public.profiles where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'Guardião',
  'sem metadata: display_name placeholder'
);
select matches(
  (select username::text from public.profiles where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  '^guardiao_[0-9a-f]{8}$',
  'username já usado: placeholder, sem falhar o cadastro'
);
select is(
  (select display_name from public.profiles where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  'Guardião',
  'display_name com caractere de controle é descartado'
);
select matches(
  (select username::text from public.profiles where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'),
  '^guardiao_[0-9a-f]{8}$',
  'username inválido: placeholder'
);
select is(
  (select display_name from public.profiles where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'),
  'Dora',
  'display_name é aparado'
);
select is((select count(*) from public.profile_bios where user_id in ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd')), 4::bigint, 'cadastro cria a linha de bio');
select is((select count(*) from public.user_settings where user_id in ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd')), 4::bigint, 'cadastro cria as configurações');
select ok(
  (select profile_visibility = 'PRIVATE'
      and library_visibility = 'PRIVATE'
      and default_game_visibility = 'PRIVATE'
      and default_completion_visibility = 'PRIVATE'
      and default_moment_visibility = 'PRIVATE'
      and default_capture_visibility = 'PRIVATE'
      and stats_visibility = 'PRIVATE'
      and achievements_visibility = 'PRIVATE'
      and wishlist_visibility = 'PRIVATE'
      and timezone = 'America/Sao_Paulo'
      and onboarding_completed_at is null
   from public.user_settings where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'configurações nascem PRIVATE, no fuso padrão e sem onboarding'
);
select columns_are(
  'public', 'profiles',
  -- Fase 8C: título e borda equipados são do cartão público (doc 04 §5).
  array['id', 'username', 'display_name', 'avatar_path', 'created_at', 'updated_at',
        'equipped_title_reward_id', 'equipped_border_reward_id'],
  'profiles é só o cartão: sem e-mail e sem bio'
);

-- B contra os dados de A --------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select is(
  (select count(*) from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1::bigint,
  'B vê o cartão mínimo de A'
);
select is(
  (select count(*) from public.profile_bios where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0::bigint,
  'B não vê a bio de A (perfil PRIVATE)'
);
select is(
  (select count(*) from public.user_settings where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0::bigint,
  'B não vê as configurações de A'
);
select is((select count(*) from public.user_settings), 1::bigint, 'B só vê as próprias configurações');
select is_empty(
  $$ update public.profiles set display_name = 'Invasor' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' returning id $$,
  'B não altera o perfil de A'
);
select is_empty(
  $$ update public.profile_bios set bio = 'x' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' returning user_id $$,
  'B não altera a bio de A'
);
select is_empty(
  $$ update public.user_settings set profile_visibility = 'PUBLIC'
     where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' returning user_id $$,
  'B não altera as configurações de A'
);
select throws_ok(
  $$ insert into public.profiles (id, username, display_name)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'falso', 'Falso') $$,
  '42501', null,
  'cliente não insere perfil'
);
select throws_ok(
  $$ insert into public.user_settings (user_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null,
  'cliente não insere configurações'
);
select throws_ok(
  $$ delete from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '42501', null,
  'cliente não apaga perfil'
);
select throws_ok(
  $$ insert into public.user_roles (user_id, role) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ADMIN') $$,
  '42501', null,
  'cliente não se concede papel'
);
select throws_ok(
  $$ update public.profiles set username = 'alice' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' $$,
  '23505', null,
  'username é único'
);

-- A nos próprios dados: grants por coluna e validações ---------------------------

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select lives_ok(
  $$ update public.profiles set display_name = 'Alice G.' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'A edita o próprio display_name'
);
select throws_ok(
  $$ update public.profiles set created_at = now() where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '42501', null,
  'created_at do perfil não é editável'
);
select throws_ok(
  $$ update public.profiles set id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '42501', null,
  'id do perfil não é editável'
);
select throws_ok(
  $$ update public.profiles set username = 'Alice_Upper' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '23514', null,
  'username só aceita [a-z0-9_]'
);
select throws_ok(
  $$ update public.profiles set avatar_path = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/avatar/x.png'
     where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '23514', null,
  'avatar_path precisa estar na pasta do próprio usuário'
);
select throws_ok(
  $$ update public.profiles set avatar_path = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/avatar/../x.png'
     where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '23514', null,
  'avatar_path não aceita travessia de diretório'
);
select lives_ok(
  $$ update public.profiles set avatar_path = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/avatar/0192.webp'
     where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'avatar_path válido é aceito'
);
select throws_ok(
  $$ update public.user_settings set row_version = 10 $$,
  '42501', null,
  'row_version não é editável'
);
select throws_ok(
  $$ update public.user_settings set server_seq = 1 $$,
  '42501', null,
  'server_seq não é editável'
);
select throws_ok(
  $$ update public.user_settings set user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' $$,
  '42501', null,
  'user_id das configurações não é editável'
);
select throws_ok(
  $$ update public.user_settings set timezone = 'Marte/Base_Alfa' $$,
  '23514', null,
  'fuso precisa ser IANA válido'
);
select lives_ok($$ update public.user_settings set timezone = 'Europe/Lisbon' $$, 'A troca o fuso');
select is((select row_version from public.user_settings), 2, 'UPDATE em configurações incrementa row_version');
select throws_ok(
  $$ update public.profile_bios set bio = repeat('x', 501) $$,
  '23514', null,
  'bio tem no máximo 500 caracteres'
);
select lives_ok($$ update public.profile_bios set bio = 'Guardiã dos RPGs.' $$, 'A edita a própria bio');

-- Visibilidade do perfil ---------------------------------------------------------

update public.user_settings set profile_visibility = 'FRIENDS';

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*) from public.profile_bios where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0::bigint,
  'perfil FRIENDS: B (não amigo) não vê a bio'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is((select count(*) from public.profiles), 0::bigint, 'anônimo não vê perfis que não são PUBLIC');
select is((select count(*) from public.profile_bios), 0::bigint, 'anônimo não vê bios que não são PUBLIC');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.user_settings set profile_visibility = 'PUBLIC';

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select bio from public.profile_bios where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'Guardiã dos RPGs.',
  'perfil PUBLIC: B vê a bio'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select results_eq(
  'select id from public.profiles',
  $$ values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid) $$,
  'anônimo vê apenas o perfil PUBLIC'
);
select is((select count(*) from public.profile_bios), 1::bigint, 'anônimo vê apenas a bio PUBLIC');
select throws_ok('select * from public.user_settings', '42501', null, 'anônimo não lê configurações');
select throws_ok('select * from public.user_roles', '42501', null, 'anônimo não lê papéis');

-- Papéis -------------------------------------------------------------------------

reset role;
insert into public.user_roles (user_id, role) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'CURATOR');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select ok(private.has_role('CURATOR'), 'has_role: A é curador');
select is((select count(*) from public.user_roles), 1::bigint, 'A lê os próprios papéis');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select ok(not private.has_role('CURATOR'), 'has_role: B não é curador');
select is((select count(*) from public.user_roles), 0::bigint, 'B não lê os papéis de A');

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select ok(not private.has_role('CURATOR'), 'has_role: anônimo não tem papel');

-- can_view / are_friends ---------------------------------------------------------

reset role;

select ok(
  private.can_view('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'PRIVATE', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'can_view: dono vê PRIVATE'
);
select ok(
  not private.can_view('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'PRIVATE', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'can_view: outro não vê PRIVATE'
);
select ok(
  not private.can_view('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'FRIENDS', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'can_view: não amigo não vê FRIENDS'
);
select ok(
  private.can_view('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'PUBLIC', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'can_view: autenticado vê PUBLIC'
);
select ok(
  private.can_view('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'PUBLIC', null),
  'can_view: anônimo vê PUBLIC'
);
select ok(
  not private.can_view('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'FRIENDS', null),
  'can_view: anônimo não vê FRIENDS'
);
select ok(
  not coalesce(private.can_view('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', null, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), true),
  'can_view: visibilidade nula nunca libera'
);
select ok(
  not private.are_friends('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'are_friends: falso até a Fase Social'
);

-- Exclusão de conta --------------------------------------------------------------

delete from auth.users where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

select is(
  (select count(*) from public.profiles where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd')
  + (select count(*) from public.profile_bios where user_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd')
  + (select count(*) from public.user_settings where user_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'),
  0::bigint,
  'apagar o usuário em auth.users remove perfil, bio e configurações em cascata'
);

select * from finish();

rollback;
