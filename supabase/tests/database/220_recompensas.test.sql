-- Fase 8C: recompensas, equipar e vitrine; medalhas por achievements_visibility (ADR-028, ADR-054).

begin;

select plan(27);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values ('01920000-0000-7000-8000-000000000ac1', 'Borderlands 2');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Jogo (+10) e conclusão em co-op (+150): nível 4, Zerador e Squad Bronze.
select public.add_to_library('01920000-0000-7000-8000-00000000aa01', '01920000-0000-7000-8000-000000000ac1');
select public.save_completion('01920000-0000-7000-8000-00000000ae01', '01920000-0000-7000-8000-00000000aa01',
  'DAY', '2026-10-01', 'MAIN', 'COOP_ONLINE');

select results_eq(
  $$ select r.key from public.user_rewards ur join public.rewards r on r.id = ur.reward_id order by r.sort_order $$,
  $$ values ('TITLE_LEVEL_2'::text), ('BORDER_LEVEL_3'::text), ('TITLE_SQUAD_BRONZE'::text), ('BANNER_LEVEL_4'::text) $$,
  'nível 4 e Squad Bronze desbloqueiam as recompensas da regra (por nível e por tier)'
);
select is(
  (select count(*)::integer from public.user_rewards where unlocked_at is not null),
  4,
  'desbloqueio tem data (fonte para atividade futura)'
);

select is(
  (select count(*)::integer from jsonb_array_elements(public.my_rewards()) r where jsonb_typeof(r -> 'equipped') = 'boolean'),
  28,
  'equipped é sempre booleano, mesmo sem nada equipado'
);

-- Equipar.
select lives_ok(
  $$ select public.equip_reward('TITLE', (select id from public.rewards where key = 'TITLE_SQUAD_BRONZE')) $$,
  'equipa título desbloqueado'
);
select lives_ok(
  $$ select public.equip_reward('AVATAR_BORDER', (select id from public.rewards where key = 'BORDER_LEVEL_3')) $$,
  'equipa borda desbloqueada'
);
select results_eq(
  $$ select t.name, b.asset_ref from public.profiles p
     join public.rewards t on t.id = p.equipped_title_reward_id
     join public.rewards b on b.id = p.equipped_border_reward_id
     where p.id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  $$ values ('Parceiro de Squad'::text, 'border-graphite'::text) $$,
  'perfil com título e borda equipados'
);
select throws_ok(
  $$ select public.equip_reward('TITLE', (select id from public.rewards where key = 'TITLE_LEVEL_75')) $$,
  '42501', null, 'recusa recompensa não desbloqueada'
);
select throws_ok(
  $$ select public.equip_reward('AVATAR_BORDER', (select id from public.rewards where key = 'TITLE_LEVEL_2')) $$,
  '42501', null, 'recusa recompensa de outro tipo'
);
select throws_ok(
  $$ select public.equip_reward('BADGE', null) $$,
  '22023', null, 'vitrine não é por equip_reward'
);
select throws_ok(
  $$ update public.profiles set equipped_title_reward_id = (select id from public.rewards where key = 'TITLE_LEVEL_75')
     where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '42501', null, 'cliente não altera o equipado direto'
);
select throws_ok(
  $$ insert into public.user_rewards (user_id, reward_id)
     select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id from public.rewards where key = 'TITLE_LEVEL_75' $$,
  '42501', null, 'cliente não desbloqueia recompensa'
);

-- Vitrine.
select lives_ok(
  $$ select public.set_showcase(array(
       select u.id from public.user_platform_achievements u order by u.unlocked_at, u.id)) $$,
  'monta a vitrine com as próprias medalhas'
);
select is((select count(*)::integer from public.profile_showcase), 2, 'duas medalhas na vitrine');
select throws_ok(
  $$ insert into public.profile_showcase (user_id, slot, user_platform_achievement_id)
     select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 3, id from public.user_platform_achievements limit 1 $$,
  '42501', null, 'cliente não escreve na vitrine direto'
);
select is(
  jsonb_array_length(public.my_rewards()),
  28,
  'my_rewards: catálogo inteiro (recompensas de medalha inativa ficam de fora)'
);
select is(
  (select count(*)::integer from jsonb_array_elements(public.my_rewards()) r where (r ->> 'equipped')::boolean),
  2,
  'my_rewards marca título e borda equipados'
);

-- B: não equipa a recompensa de A nem põe medalha de A na vitrine.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $$ select public.equip_reward('TITLE', (select id from public.rewards where key = 'TITLE_SQUAD_BRONZE')) $$,
  '42501', null, 'B não equipa a recompensa desbloqueada por A'
);
select throws_ok(
  $$ select public.set_showcase(array['01920000-0000-7000-8000-00000000ff01']::uuid[]) $$,
  '42501', null, 'B não põe na vitrine medalha que não é dele'
);

-- achievements_visibility: PRIVATE (padrão).
select is((select count(*)::integer from public.user_platform_achievements), 0, 'PRIVATE: B não vê as medalhas de A');
select is((select count(*)::integer from public.profile_showcase), 0, 'PRIVATE: B não vê a vitrine de A');
select is(
  (select r.name from public.profiles p join public.rewards r on r.id = p.equipped_title_reward_id
   where p.id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'Parceiro de Squad',
  'título equipado aparece no cartão do perfil'
);
select throws_ok(
  $$ select evidence from public.user_platform_achievements $$,
  '42501', null, 'evidência nunca é lida pela API (pode contar itens privados)'
);

-- FRIENDS: sem amizades ainda (Fase 9), terceiros continuam sem ver.
reset role;
update public.user_settings set achievements_visibility = 'FRIENDS', profile_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.profile_showcase), 0, 'FRIENDS: quem não é amigo não vê');
reset role;
set local role anon;
select is((select count(*)::integer from public.user_platform_achievements), 0, 'FRIENDS: anônimo não vê');

-- PUBLIC: B e anônimo veem medalhas e vitrine.
reset role;
update public.user_settings set achievements_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
select is((select count(*)::integer from public.profile_showcase), 2, 'PUBLIC: anônimo vê a vitrine');
select is(
  (select count(*)::integer from public.user_platform_achievements u
   join public.platform_achievements a on a.id = u.achievement_id),
  2,
  'PUBLIC: anônimo vê as medalhas e o catálogo delas'
);
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.user_platform_achievements), 2, 'PUBLIC: B vê as medalhas de A');

select * from finish();

rollback;
