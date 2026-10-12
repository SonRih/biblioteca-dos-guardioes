-- Usernames reservados e onboarding (Fase 2B; doc 03, ADR-018 item 11, ADR-037).

begin;

select plan(28);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local', '{"username": "alice", "display_name": "Alice"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local', '{"username": "admin", "display_name": "Admin"}'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local', '{"username": "Suporte_1"}');

-- Cadastro --------------------------------------------------------------------------------

select matches(
  (select username::text from public.profiles where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  '^guardiao_[0-9a-f]{8}$',
  'cadastro com username reservado recebe placeholder (sem falhar)'
);
select matches(
  (select username::text from public.profiles where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  '^guardiao_[0-9a-f]{8}$',
  'prefixo de equipe (suporte_1) também é reservado no cadastro'
);

-- Trigger em profiles ----------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select throws_ok(
  $$ update public.profiles set username = 'admin' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '23514', 'username reservado', 'username reservado é bloqueado no banco'
);
select throws_ok(
  $$ update public.profiles set username = 'moderador' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '23514', 'username reservado', 'moderador é reservado'
);
select throws_ok(
  $$ update public.profiles set username = 'admin_oficial' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '23514', 'username reservado', 'prefixo admin_ é reservado'
);
select throws_ok(
  $$ update public.profiles set username = 'staff2' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '23514', 'username reservado', 'prefixo staff + número é reservado'
);
select throws_ok(
  $$ update public.profiles set username = 'guardiao' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '23514', 'username reservado', 'guardiao é reservado'
);
select lives_ok(
  $$ update public.profiles set username = 'administradora_de_rpg' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'palavra que só começa parecida (sem _ ou número) é permitida'
);
select lives_ok(
  $$ update public.profiles set display_name = 'Alice G.' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'atualizar outro campo não esbarra na checagem'
);
select throws_ok(
  $$ select * from private.reserved_usernames $$,
  '42501', null, 'cliente não lê a lista de reservados'
);

-- is_username_available -------------------------------------------------------------------

select is(public.is_username_available('nova_conta'), 'available', 'disponível');
select is(public.is_username_available('administradora_de_rpg'), 'current', 'o próprio username');
select is(
  public.is_username_available((select username::text from public.profiles where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')),
  'taken', 'já usado por outro'
);
select is(public.is_username_available('Admin'), 'reserved', 'reservado, sem diferenciar maiúsculas');
select is(public.is_username_available('ab'), 'invalid', 'formato inválido');
select is(public.is_username_available('  Nova_Conta '), 'available', 'normaliza espaços e maiúsculas');

-- complete_onboarding ----------------------------------------------------------------------

select is(
  (select onboarding_completed_at from public.user_settings),
  null, 'onboarding começa pendente'
);
select throws_ok(
  $$ select public.complete_onboarding('suporte', 'Alice', 'America/Sao_Paulo',
       'PRIVATE', 'FRIENDS', 'FRIENDS', 'FRIENDS', 'PRIVATE', 'PRIVATE', 'FRIENDS', 'PRIVATE') $$,
  '23514', 'username reservado', 'onboarding não aceita username reservado'
);
select throws_ok(
  $$ select public.complete_onboarding('alice_ok', 'Alice', 'Marte/Base',
       'PRIVATE', 'FRIENDS', 'FRIENDS', 'FRIENDS', 'PRIVATE', 'PRIVATE', 'FRIENDS', 'PRIVATE') $$,
  '23514', null, 'onboarding valida o fuso'
);
select is(
  (select username::text from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'administradora_de_rpg', 'falha no onboarding não grava nada pela metade'
);
select lives_ok(
  $$ select public.complete_onboarding(' Alice_RPG ', ' Alice ', 'Europe/Lisbon',
       'PUBLIC', 'FRIENDS', 'FRIENDS', 'FRIENDS', 'PRIVATE', 'PRIVATE', 'FRIENDS', 'PRIVATE') $$,
  'onboarding confirmado'
);
select results_eq(
  $$ select p.username::text, p.display_name, s.timezone, s.profile_visibility::text, s.library_visibility::text,
            s.default_game_visibility::text, s.default_completion_visibility::text, s.default_moment_visibility::text,
            s.default_capture_visibility::text, s.achievements_visibility::text, s.stats_visibility::text,
            s.onboarding_completed_at is not null
     from public.profiles p join public.user_settings s on s.user_id = p.id
     where p.id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  $$ values ('alice_rpg'::text, 'Alice'::text, 'Europe/Lisbon'::text, 'PUBLIC'::text, 'FRIENDS'::text,
             'FRIENDS'::text, 'FRIENDS'::text, 'PRIVATE'::text, 'PRIVATE'::text, 'FRIENDS'::text, 'PRIVATE'::text, true) $$,
  'perfil e configurações gravados juntos, com onboarding concluído'
);
select is(
  (select default_game_visibility::text from public.user_settings where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  null, 'o onboarding de A não toca nas configurações de B (B nem é visível)'
);

reset role;
select is(
  (select default_game_visibility::text from public.user_settings where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'PRIVATE', 'configurações de B intactas (padrão PRIVATE)'
);
select is(
  (select onboarding_completed_at from public.user_settings where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  null, 'B continua com onboarding pendente'
);

-- Anônimo e inventário ---------------------------------------------------------------------

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ select public.is_username_available('alguem') $$,
  '42501', null, 'anônimo não consulta usernames'
);
select throws_ok(
  $$ select public.complete_onboarding('x_y_z', 'X', 'UTC',
       'PRIVATE', 'PRIVATE', 'PRIVATE', 'PRIVATE', 'PRIVATE', 'PRIVATE', 'PRIVATE', 'PRIVATE') $$,
  '42501', null, 'anônimo não executa complete_onboarding'
);

reset role;
select ok(
  (select not p.prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'complete_onboarding'),
  'complete_onboarding é SECURITY INVOKER (usa grants e RLS do usuário)'
);

select * from finish();

rollback;
