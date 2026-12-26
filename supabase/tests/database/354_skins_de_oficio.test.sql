-- ADR-108: quatro skins de ofício.
begin;

select plan(5);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');

select is(
  (select string_agg(concat_ws(':', r.asset_ref, q.metric, q.target, q.genres[1]), ',' order by r.sort_order)
   from public.rewards r join public.quests q on q.reward_id = r.id
   where r.key in ('SKIN_FERREIRO', 'SKIN_ALQUIMIA', 'SKIN_RELOJOEIRA', 'SKIN_GATUNO')),
  'skin-ferreiro:GAMES:5:platform,skin-alquimia:GAMES:5:indie,skin-relojoeira:GAMES:5:simulator,skin-gatuno:COOP_GAMES:3',
  'uma missão em cada, pelo que a pessoa joga');
select is(
  (select count(*)::int from jsonb_array_elements(private.wardrobe_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2027-01-10') -> 'skins') s
   where s ->> 'asset_ref' in ('skin-ferreiro', 'skin-alquimia', 'skin-relojoeira', 'skin-gatuno')
     and s ->> 'unlocked_at' is null and s ->> 'collection' is null and s ->> 'legendary' = 'false'),
  4, 'aparecem no guarda-roupa, fora das coleções');
select is(private.look_allowed('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"outfit": "ferreiro", "hat": "ferreiro"}'), false, 'sem ganhar, não veste');
select is(private.look_allowed('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"hat": "raposa", "mark": "garras"}'), true, 'as peças livres são de todos');
insert into public.user_rewards (user_id, reward_id)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id from public.rewards where key = 'SKIN_FERREIRO';
select is(private.look_allowed('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"outfit": "ferreiro", "hat": "ferreiro"}'), true, 'com ela, veste');

select * from finish();
rollback;
