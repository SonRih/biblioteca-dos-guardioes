-- Fase 13A: banner do perfil, nova categoria de recompensa (ADR-054 emenda).

begin;

select plan(14);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values ('01920000-0000-7000-8000-000000000ac1', 'Borderlands 2');

select is(
  (select count(*)::integer from public.rewards where type = 'PROFILE_BANNER' and edition_year is null and event_series is null),
  6,
  'seis banners no catálogo (presentes de edição à parte, ADR-087)'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Nível 4: só o primeiro banner.
select public.add_to_library('01920000-0000-7000-8000-00000000aa01', '01920000-0000-7000-8000-000000000ac1');
select public.save_completion('01920000-0000-7000-8000-00000000ae01', '01920000-0000-7000-8000-00000000aa01',
  'DAY', '2026-10-01', 'MAIN', 'COOP_ONLINE');

select results_eq(
  $$ select r.key from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
     where r.type = 'PROFILE_BANNER' $$,
  $$ values ('BANNER_LEVEL_4'::text) $$,
  'o banner de nível 4 foi desbloqueado, e só ele'
);
select throws_ok(
  $$ select public.equip_reward('PROFILE_BANNER', (select id from public.rewards where key = 'BANNER_LEVEL_60')) $$,
  '42501', null, 'recusa banner não desbloqueado'
);
select throws_ok(
  $$ select public.equip_reward('PROFILE_BANNER', (select id from public.rewards where key = 'TITLE_LEVEL_2')) $$,
  '42501', null, 'recusa recompensa de outro tipo como banner'
);
select lives_ok(
  $$ select public.equip_reward('PROFILE_BANNER', (select id from public.rewards where key = 'BANNER_LEVEL_4')) $$,
  'equipa o banner desbloqueado'
);
select is(
  (select r.asset_ref from public.profile_banners b join public.rewards r on r.id = b.reward_id
   where b.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'banner-graphite',
  'o banner equipado fica ligado ao perfil'
);
select is(
  (select count(*)::integer from jsonb_array_elements(public.my_rewards()) r
   where (r ->> 'equipped')::boolean and r ->> 'type' = 'PROFILE_BANNER'),
  1,
  'my_rewards marca o banner equipado'
);
select throws_ok(
  $$ insert into public.profile_banners (user_id, reward_id)
     select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id from public.rewards where key = 'BANNER_LEVEL_60' $$,
  '42501', null, 'cliente não grava o banner direto'
);

-- B não equipa o banner desbloqueado por A, e não vê o de A (achievements_visibility PRIVATE).
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $$ select public.equip_reward('PROFILE_BANNER', (select id from public.rewards where key = 'BANNER_LEVEL_4')) $$,
  '42501', null, 'B não equipa o banner que A desbloqueou'
);
select is((select count(*)::integer from public.profile_banners), 0, 'PRIVATE: B não vê o banner de A');

reset role;
update public.user_settings set achievements_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
select is((select count(*)::integer from public.profile_banners), 1, 'PUBLIC: anônimo vê o banner');
reset role;
update public.user_settings set achievements_visibility = 'FRIENDS'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
select is((select count(*)::integer from public.profile_banners), 0, 'FRIENDS: anônimo não vê o banner');
select throws_ok(
  $$ insert into public.profile_banners (user_id, reward_id)
     select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id from public.rewards where key = 'BANNER_LEVEL_4' $$,
  '42501', null, 'anônimo não escreve'
);

-- Tirar o banner.
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.equip_reward('PROFILE_BANNER', null);
select is((select count(*)::integer from public.profile_banners), 0, 'tirar o banner remove a linha');

select * from finish();

rollback;
