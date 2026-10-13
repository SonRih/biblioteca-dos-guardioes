-- Perfil público /u/:username (Fase 3B, ADR-018): as consultas exatas da página,
-- por visitante. Não há função/view nova; o que vale é a RLS de profiles e profile_bios.

begin;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local', '{"username": "alice"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local', '{"username": "bruno"}');
update public.profile_bios set bio = 'Zero RPGs.' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

-- Perfil de A PRIVATE (padrão) -------------------------------------------------------------

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is_empty(
  $$ select id from public.profiles where username = 'alice' $$,
  'anônimo: perfil privado não aparece (igual a inexistente)'
);
select is_empty(
  $$ select id from public.profiles where username = 'ninguem_aqui' $$,
  'anônimo: inexistente não aparece'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select results_eq(
  $$ select username::text, display_name from public.profiles where username = 'ALICE' $$,
  $$ values ('alice'::text, 'Guardião'::text) $$,
  'B vê o cartão mínimo de A (busca sem diferenciar maiúsculas)'
);
select is_empty(
  $$ select bio from public.profile_bios where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'B não recebe a linha da bio de perfil privado'
);
select throws_ok(
  $$ select email from public.profiles where username = 'alice' $$,
  '42703', null, 'perfil não tem e-mail para vazar'
);

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select results_eq(
  $$ select bio from public.profile_bios where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  $$ values ('Zero RPGs.'::text) $$,
  'o dono sempre vê a própria bio'
);

-- FRIENDS ---------------------------------------------------------------------------------

update public.user_settings set profile_visibility = 'FRIENDS';

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is_empty(
  $$ select bio from public.profile_bios where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'FRIENDS: B (não amigo) não recebe a bio'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is_empty(
  $$ select id from public.profiles where username = 'alice' $$,
  'FRIENDS: anônimo não vê o perfil'
);

-- PUBLIC ----------------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.user_settings set profile_visibility = 'PUBLIC';

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select results_eq(
  $$ select username::text from public.profiles where username = 'alice' $$,
  $$ values ('alice'::text) $$,
  'PUBLIC: anônimo vê o cartão'
);
select results_eq(
  $$ select bio from public.profile_bios where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  $$ values ('Zero RPGs.'::text) $$,
  'PUBLIC: anônimo vê a bio'
);
select is_empty(
  $$ select id from public.profiles where username = 'bruno' $$,
  'PUBLIC de A não abre o perfil privado de B'
);
select throws_ok(
  $$ select * from public.user_settings $$,
  '42501', null, 'anônimo não lê configurações (a visibilidade não vaza)'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select results_eq(
  $$ select bio from public.profile_bios where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  $$ values ('Zero RPGs.'::text) $$,
  'PUBLIC: B vê a bio'
);
select is_empty(
  $$ select user_id from public.user_settings where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'B continua sem ver as configurações de A'
);

select * from finish();

rollback;
