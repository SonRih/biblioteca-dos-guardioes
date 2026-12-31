-- Fase 15.1 (ADR-087): Retrospectiva do ano e presente da edição.

begin;

select plan(14);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000337001', 'Red Dead Redemption 2');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000337a001', '01920000-0000-7000-8000-000000337001');
select public.save_completion('01920000-0000-7000-8000-00000337c001', '01920000-0000-7000-8000-00000337a001',
  'DAY', '2026-03-10', p_duration_seconds => 216000, p_rating => 10);

select is((public.year_retrospective(2026) -> 'gift' ->> 'eligible')::boolean, true,
  'quem zerou no ano é elegível');
select is((public.year_retrospective(2026) -> 'longest_completion' ->> 'seconds')::int, 216000,
  'maior jogo com final = conclusão com mais tempo no ano');
select is(
  (select count(*)::int from jsonb_array_elements(public.my_rewards()) e where e ->> 'edition_year' is not null),
  0, 'presente ainda não resgatado não aparece no catálogo');

reset role;

-- Janela e elegibilidade decididas no servidor (data explícita para o teste).
select throws_ok(
  $$ select private.claim_year_gift_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, '2026-12-14') $$,
  '22023', null, 'antes de 15/12 não abre');
select throws_ok(
  $$ select private.claim_year_gift_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, '2027-02-01') $$,
  '22023', null, 'depois de 31/01 não abre mais');
select throws_ok(
  $$ select private.claim_year_gift_at('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 2026, '2026-12-20') $$,
  '42501', null, 'quem não zerou no ano não ganha');
select throws_ok(
  $$ select private.claim_year_gift_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2019, '2019-12-20') $$,
  '22023', null, 'ano sem presente');

select is(
  (private.claim_year_gift_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, '2026-12-20') ->> 'claimed')::boolean,
  true, 'resgatado na janela');
select private.claim_year_gift_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, '2027-01-31');
select is(
  (select count(*)::int from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
    where ur.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and r.edition_year = 2026),
  2, 'uma meta cumprida (50 h): título e skin, sem duplicar ao repetir (ADR-091, ADR-125)');

select private.unlock_rewards('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select is(
  (select count(*)::int from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
    where ur.user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' and r.edition_year is not null),
  0, 'nível e medalhas nunca liberam presente de edição');

select throws_ok(
  $$ insert into public.rewards (key, type, name, unlock_level, edition_year) values ('TITLE_X', 'TITLE', 'X', 2, 2027) $$,
  '23514', null, 'presente de edição não tem outra regra de desbloqueio');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(
  (select count(*)::int from jsonb_array_elements(public.my_rewards()) e where (e ->> 'edition_year')::int = 2026),
  1, 'depois de resgatar, o título aparece no catálogo');
select lives_ok(
  $$ select public.equip_reward('TITLE', (select id from public.rewards where key = 'TITLE_RETRO_2026_GUARDIAO')) $$,
  'o título do presente pode ser equipado');

reset role;
set local role anon;
select throws_ok($$ select public.claim_year_gift(2026) $$, '42501', null, 'anônimo não resgata');

select * from finish();
rollback;
