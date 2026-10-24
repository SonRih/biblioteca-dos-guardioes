-- Fase 8B: medalhas da plataforma — avaliação idempotente, evidência, sem revogação (ADR-028, ADR-051).

begin;

select plan(22);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000009c1', 'Borderlands 2'),
  ('01920000-0000-7000-8000-0000000009c2', 'Alan Wake');

-- Medalhas (key|tier) desbloqueadas pelo usuário.
create function pg_temp.medals(p_user uuid) returns text[] language sql as $$
  select coalesce(array_agg(a.key || '|' || u.tier order by a.sort_order, u.tier), '{}')
  from public.user_platform_achievements u join public.platform_achievements a on a.id = u.achievement_id
  where u.user_id = p_user
$$;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  (select count(*)::integer from public.platform_achievements),
  10,
  'catálogo visível: 10 medalhas ativas (Anfitrião ativado na Fase 9)'
);
select is(
  (select count(*)::integer from public.achievement_tiers),
  30,
  'três tiers por medalha ativa'
);

select public.add_to_library('01920000-0000-7000-8000-00000009a001', '01920000-0000-7000-8000-0000000009c1');
select public.add_to_library('01920000-0000-7000-8000-00000009a002', '01920000-0000-7000-8000-0000000009c2');
select is(pg_temp.medals('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), '{}'::text[], 'dois jogos: nenhuma medalha ainda');

select public.save_completion('01920000-0000-7000-8000-00000009e001', '01920000-0000-7000-8000-00000009a001', 'DAY', '2026-10-01');
select is(
  pg_temp.medals('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  array['ZERADOR|BRONZE'],
  'primeira conclusão desbloqueia Zerador Bronze, ao fim da escrita'
);
reset role;
select is(
  (select evidence from public.user_platform_achievements),
  '{"value": 1, "threshold": 1, "imported": 0}'::jsonb,
  'evidência: valor, limiar e nada importado'
);
set local role authenticated;

-- Edição pode desbloquear (medalha não é XP): a conclusão passa a ser em co-op.
update public.game_completions set mode = 'COOP_ONLINE' where id = '01920000-0000-7000-8000-00000009e001';
select ok(
  'SQUAD|BRONZE' = any (pg_temp.medals('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')),
  'editar para co-op desbloqueia Squad Bronze'
);

-- Replay.
select public.save_completion('01920000-0000-7000-8000-00000009e002', '01920000-0000-7000-8000-00000009a001', 'DAY', '2026-10-15');
select ok(
  'REPLAY|BRONZE' = any (pg_temp.medals('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')),
  'segunda conclusão do mesmo jogo desbloqueia De novo! Bronze'
);

-- Três momentos num só comando: uma avaliação, um desbloqueio.
insert into public.game_moments (id, user_game_id, title, date_precision) values
  ('01920000-0000-7000-8000-00000009f001', '01920000-0000-7000-8000-00000009a001', 'Handsome Jack', 'UNKNOWN'),
  ('01920000-0000-7000-8000-00000009f002', '01920000-0000-7000-8000-00000009a001', 'Claptrap', 'UNKNOWN'),
  ('01920000-0000-7000-8000-00000009f003', '01920000-0000-7000-8000-00000009a001', 'Tiny Tina', 'UNKNOWN');
select is(
  (select count(*)::integer from public.user_platform_achievements u
   join public.platform_achievements a on a.id = u.achievement_id where a.key = 'CRONISTA'),
  1,
  'três momentos de uma vez: Cronista Bronze uma vez só'
);

-- Lista com jogo.
insert into public.collections (id, name) values ('01920000-0000-7000-8000-00000009f101', 'Jogos para jogar com a squad');
select ok(
  not ('CURADOR|BRONZE' = any (pg_temp.medals('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'))),
  'lista vazia não conta'
);
select public.add_to_collection('01920000-0000-7000-8000-00000009f102', '01920000-0000-7000-8000-00000009f101',
  '01920000-0000-7000-8000-00000009a001');
select ok(
  'CURADOR|BRONZE' = any (pg_temp.medals('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')),
  'lista com um jogo desbloqueia Curador Bronze'
);

-- Nunca revogada.
select public.trash_item('completion', '01920000-0000-7000-8000-00000009e002');
select public.trash_item('user_game', '01920000-0000-7000-8000-00000009a001', null, null);
select ok(
  pg_temp.medals('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') @> array['ZERADOR|BRONZE', 'REPLAY|BRONZE', 'SQUAD|BRONZE', 'CRONISTA|BRONZE'],
  'critério que deixa de valer não revoga a medalha (é histórico)'
);

-- Leitura do dono.
select is(
  jsonb_array_length(public.my_achievements()),
  10,
  'my_achievements: as 10 medalhas ativas'
);
select is(
  (select m -> 'value' from jsonb_array_elements(public.my_achievements()) m where m ->> 'key' = 'ZERADOR'),
  '0'::jsonb,
  'valor atual recalculado (jogo na lixeira não conta), mesmo com a medalha mantida'
);
select ok(
  (select (t ->> 'unlocked_at') is not null
   from jsonb_array_elements(public.my_achievements()) m, jsonb_array_elements(m -> 'tiers') t
   where m ->> 'key' = 'ZERADOR' and t ->> 'tier' = 'BRONZE'),
  'tier obtido traz a data do desbloqueio'
);

-- Nada escreve além do servidor.
select throws_ok(
  $$ insert into public.user_platform_achievements (user_id, achievement_id, tier, evidence)
     select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id, 'GOLD', '{}' from public.platform_achievements limit 1 $$,
  '42501', null, 'cliente não concede medalha'
);
select throws_ok(
  $$ update public.achievement_tiers set threshold = 0 $$,
  '42501', null, 'cliente não muda limiares'
);
select throws_ok(
  $$ select private.evaluate_achievements('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'cliente não chama a avaliação'
);

-- A×B e anônimo.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.user_platform_achievements), 0, 'B não lê as medalhas de A');

reset role;
set local role anon;
select throws_ok($$ select * from public.user_platform_achievements $$, '42501', null, 'anônimo não lê medalhas');

-- Importação conta e fica na evidência; avaliação é idempotente.
reset role;
insert into public.user_games (id, user_id, game_id, status, origin) values
  ('01920000-0000-7000-8000-00000009a101', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-0000000009c2', 'COMPLETED', 'IMPORT');
insert into public.game_completions (id, user_id, user_game_id, date_precision, origin) values
  ('01920000-0000-7000-8000-00000009e101', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-00000009a101', 'UNKNOWN', 'IMPORT');
select is(
  (select evidence from public.user_platform_achievements u join public.platform_achievements a on a.id = u.achievement_id
   where u.user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' and a.key = 'ZERADOR'),
  '{"value": 1, "threshold": 1, "imported": 1}'::jsonb,
  'conclusão importada conta, e a evidência registra a origem'
);
select is(
  private.evaluate_achievements('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') + private.evaluate_achievements('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  0,
  'avaliar de novo não duplica nada'
);
select is(
  (select count(*)::integer from public.user_platform_achievements u join public.platform_achievements a on a.id = u.achievement_id
   where a.key = 'ANFITRIAO'),
  0,
  'Anfitrião sem amizades aceitas não é desbloqueado'
);

select * from finish();

rollback;
