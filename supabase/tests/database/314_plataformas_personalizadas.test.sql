-- Fase 13B: plataformas personalizadas (ADR-067) e estatísticas pelo console específico.

begin;

select plan(23);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000000f01', 'Jogo A'),
  ('01920000-0000-7000-8000-000000000f02', 'Jogo B'),
  ('01920000-0000-7000-8000-000000000f03', 'Jogo C');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Criar ----------------------------------------------------------------------------------------------------
select lives_ok(
  $$ select public.create_custom_platform('01920000-0000-7000-8000-00000000d001', '  Mega   Drive ') $$,
  'cria a plataforma "Mega Drive" (espaços normalizados)'
);
select is(
  (select name from public.platforms where id = '01920000-0000-7000-8000-00000000d001'),
  'Mega Drive',
  'o nome é guardado limpo'
);
select is(
  (select owner_user_id from public.platforms where id = '01920000-0000-7000-8000-00000000d001'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  'a plataforma é do dono'
);
select is(
  public.create_custom_platform('01920000-0000-7000-8000-00000000d001', 'Mega Drive'),
  '01920000-0000-7000-8000-00000000d001'::uuid,
  'retentativa com o mesmo id devolve a mesma (idempotente)'
);
select is(
  public.create_custom_platform('01920000-0000-7000-8000-00000000d002', 'mega  DRIVE'),
  '01920000-0000-7000-8000-00000000d001'::uuid,
  'nome igual (normalizado) devolve a existente: sem duplicar'
);
select is(
  (select count(*)::integer from public.platforms where owner_user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1,
  'continua uma só plataforma personalizada'
);
select is(
  public.create_custom_platform('01920000-0000-7000-8000-00000000d003', 'ps2'),
  (select id from public.platforms where slug = 'ps2'),
  'nome igual a uma plataforma do catálogo devolve a do catálogo'
);
select throws_ok(
  $$ select public.create_custom_platform('01920000-0000-7000-8000-00000000d004', '   ') $$,
  '22023', null, 'nome vazio é recusado'
);
select throws_ok(
  $$ select public.create_custom_platform('01920000-0000-7000-8000-00000000d004', repeat('x', 41)) $$,
  '22023', null, 'nome com mais de 40 caracteres é recusado'
);
select throws_ok(
  $$ select public.create_custom_platform('01920000-0000-7000-8000-00000000d004', E'Ruim\x01') $$,
  '22023', null, 'nome com caractere de controle é recusado'
);
select throws_ok(
  $$ select public.create_custom_platform('11111111-1111-4111-8111-111111111111', 'Atari') $$,
  null, null, 'id que não é UUID v7 é recusado pelo banco'
);

-- Escrita só por RPC -----------------------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.platforms (slug, name, kind, owner_user_id, normalized_name)
     values ('hack', 'Hack', 'OTHER', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'hack') $$,
  '42501', null, 'cliente não insere em platforms'
);
select throws_ok(
  $$ update public.platforms set name = 'Outro' where id = '01920000-0000-7000-8000-00000000d001' $$,
  '42501', null, 'cliente não altera platforms'
);

-- Uso: aparece nas escolhas dele e nas ligações ---------------------------------------------------------------
select public.add_to_library('01920000-0000-7000-8000-00000000aa01', '01920000-0000-7000-8000-000000000f01');
select public.add_to_library('01920000-0000-7000-8000-00000000aa02', '01920000-0000-7000-8000-000000000f02');
insert into public.user_game_platforms (id, user_game_id, platform_id) values
  ('01920000-0000-7000-8000-00000000e001', '01920000-0000-7000-8000-00000000aa01',
   '01920000-0000-7000-8000-00000000d001'),
  ('01920000-0000-7000-8000-00000000e002', '01920000-0000-7000-8000-00000000aa02',
   (select id from public.platforms where slug = 'ps2'));
select is(
  (select count(*)::integer from public.platforms where owner_user_id is not null), 1,
  'o dono lista a própria plataforma'
);

-- Estatísticas: console específico ("PS2: 1 zerado") e família ------------------------------------------------
select public.save_completion('01920000-0000-7000-8000-00000000c001', '01920000-0000-7000-8000-00000000aa01',
  'DAY', '2026-03-01', p_platform_id => '01920000-0000-7000-8000-00000000d001');
select public.save_completion('01920000-0000-7000-8000-00000000c002', '01920000-0000-7000-8000-00000000aa02',
  'DAY', '2026-03-02', p_platform_id => (select id from public.platforms where slug = 'ps2'));
select public.save_completion('01920000-0000-7000-8000-00000000c003', '01920000-0000-7000-8000-00000000aa02',
  'DAY', '2026-03-03', p_platform_id => (select id from public.platforms where slug = 'ps5'));

select results_eq(
  $$ select (i ->> 'label'), (i ->> 'value')::int
     from jsonb_array_elements(public.stats_distribution('platform', 'completions') -> 'items') i
     order by 1 $$,
  $$ values ('Mega Drive'::text, 1), ('PS2'::text, 1), ('PS5'::text, 1) $$,
  'a dimensão plataforma mostra cada console e a personalizada como plataforma própria'
);
select results_eq(
  $$ select (i ->> 'label'), (i ->> 'value')::int
     from jsonb_array_elements(public.stats_distribution('platform_family', 'completions') -> 'items') i
     order by 1 $$,
  $$ values ('Mega Drive'::text, 1), ('PlayStation'::text, 2) $$,
  'o agrupamento por família continua disponível (PS2 + PS5 = PlayStation)'
);
select results_eq(
  $$ select (i ->> 'name'), (i ->> 'count')::int
     from jsonb_array_elements(public.stats_completions_platforms('specific')) i order by 1 $$,
  $$ values ('Mega Drive'::text, 1), ('PS2'::text, 1), ('PS5'::text, 1) $$,
  'conclusões por plataforma: console específico'
);
select results_eq(
  $$ select (i ->> 'name'), (i ->> 'count')::int
     from jsonb_array_elements(public.stats_completions_platforms('family')) i order by 1 $$,
  $$ values ('Mega Drive'::text, 1), ('PlayStation'::text, 2) $$,
  'conclusões por plataforma: família'
);

-- Isolamento --------------------------------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.platforms where owner_user_id is not null), 0,
  'B não vê a plataforma personalizada de A'
);
select is(
  public.create_custom_platform('01920000-0000-7000-8000-00000000d010', 'Mega Drive'),
  '01920000-0000-7000-8000-00000000d010'::uuid,
  'B cria a própria "Mega Drive": unicidade é por usuário'
);
select throws_ok(
  $$ select public.rename_custom_platform('01920000-0000-7000-8000-00000000d001', 'Roubada') $$,
  '42501', null, 'B não renomeia a plataforma de A'
);
select throws_ok(
  $$ insert into public.user_game_platforms (id, user_game_id, platform_id)
     values ('01920000-0000-7000-8000-00000000e009', '01920000-0000-7000-8000-00000000aa01',
             '01920000-0000-7000-8000-00000000d001') $$,
  null, null, 'B não liga plataforma de A a jogo de A (RLS do jogo)'
);

-- Anônimo: só o catálogo ----------------------------------------------------------------------------------------
reset role;
set local role anon;
select is(
  (select count(*)::integer from public.platforms where owner_user_id is not null), 0,
  'anônimo só vê as plataformas do catálogo'
);

select * from finish();

rollback;
