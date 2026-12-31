-- ADR-106: coleções, mãos avulsas, estágios das lendárias e pedestais.
begin;

select plan(22);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');
create function pg_temp.a() returns uuid language sql immutable as $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.pode(p_look jsonb) returns boolean language sql as $$ select private.look_allowed(pg_temp.a(), p_look) $$;
create function pg_temp.skin(p_asset text) returns jsonb language sql as
  $$ select s from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), current_date) -> 'skins') s where s ->> 'asset_ref' = p_asset $$;

-- Catálogo ------------------------------------------------------------------------------------------------
select is(
  (select string_agg(x.collection || '=' || x.n || '/' || x.lendarias, ',' order by x.collection)
   from (select collection, count(*) as n, count(*) filter (where rarity = 'LEGENDARY') as lendarias from public.rewards where collection is not null group by 1) x),
  'CYBER=3/1,ERA=3/1,HEROIS=3/1,MAR=3/1,MITOS=3/1,ORIENTE=3/1,RUNAS=3/1,SOMBRAS=3/1,VILOES=3/1', 'nove coleções de três, com uma lendária em cada');
select is(
  (select count(*)::int from public.rewards r where r.by_quests and not exists (select 1 from public.quests q where q.reward_id = r.id)),
  0, 'toda recompensa de missão tem etapas');
select is(
  (select coalesce(string_agg(distinct s, ','), '') from public.quests q, unnest(q.genres) s
   where not exists (select 1 from public.genres g where g.slug = s)), '', 'os gêneros das missões existem');
select throws_ok(
  $$ insert into public.rewards (key, type, name, asset_ref, by_quests, collection, sort_order)
     values ('SKIN_FORA', 'CHARACTER_SKIN', 'Fora', 'skin-fora', true, 'OUTRA', 999) $$,
  '23514', null, 'coleção desconhecida é recusada');

-- Formato -------------------------------------------------------------------------------------------------
select ok(private.character_look_ok('{"outfit": "corsario", "stage": "dois", "stand": "corsario"}'), 'aceita estágio e pedestal');
select ok(not private.character_look_ok('{"stage": 2}'), 'estágio é nome, não número');

-- Nada ganho ----------------------------------------------------------------------------------------------
select ok(not pg_temp.pode('{"outfit": "corsario"}'), 'sem a skin, não veste');
select ok(not pg_temp.pode('{"left": "corsario"}'), 'nem a peça de uma mão');
select ok(pg_temp.pode('{"left": "cristal", "right": "escudo"}'), 'peça livre com nome de skin antiga continua livre');
select ok(not pg_temp.pode('{"stand": "corsario"}'), 'nem o pedestal');

-- Com a lendária ------------------------------------------------------------------------------------------
insert into public.user_rewards (user_id, reward_id, unlocked_at)
select pg_temp.a(), id, now() - interval '1 hour' from public.rewards where key = 'SKIN_CORSARIO';
select ok(pg_temp.pode('{"outfit": "corsario", "hat": "corsario", "left": "corsario"}'), 'veste a skin e a mão dela');
select ok(not pg_temp.pode('{"outfit": "corsario", "stage": "dois"}'), 'estágio 2 pede três jogos');
select ok(pg_temp.pode('{"outfit": "moletom", "stage": "tres"}'), 'sem a lendária no corpo, o estágio não importa');
select ok(not pg_temp.pode('{"stand": "corsario"}'), 'o pedestal pede a coleção inteira');

insert into public.games (id, title)
select ('01920000-0000-7000-8000-00000035200' || n)::uuid, 'Jogo ' || n from generate_series(1, 8) n;
insert into public.user_games (id, user_id, game_id, status)
select ('01920000-0000-7000-8000-00000352a00' || n)::uuid, pg_temp.a(), ('01920000-0000-7000-8000-00000035200' || n)::uuid, 'PLAYING'
from generate_series(1, 8) n;
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, origin, server_seq)
select ('01920000-0000-7000-8000-00000352c00' || n)::uuid, pg_temp.a(), ('01920000-0000-7000-8000-00000352a00' || n)::uuid,
  case when n = 4 then date '2020-01-01' else current_date end, 'DAY', 'PRIVATE', (case when n = 5 then 'IMPORT' else 'MANUAL' end)::public.data_origin, 0
from generate_series(1, 5) n;
select is((pg_temp.skin('skin-corsario') ->> 'finished')::int, 3, 'jogo antigo e importado não contam');
select ok(pg_temp.pode('{"outfit": "corsario", "stage": "dois"}'), 'com três, o estágio 2 abre');
select ok(not pg_temp.pode('{"outfit": "corsario", "stage": "tres"}'), 'o 3 ainda não');
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, server_seq)
select ('01920000-0000-7000-8000-00000352d00' || n)::uuid, pg_temp.a(), ('01920000-0000-7000-8000-00000352a00' || n)::uuid, current_date, 'DAY', 'PRIVATE', 0
from generate_series(4, 8) n;
select ok(pg_temp.pode('{"outfit": "corsario", "stage": "tres"}'), 'com oito, o estágio 3 abre');

insert into public.user_rewards (user_id, reward_id)
select pg_temp.a(), id from public.rewards where collection = 'MAR' and key <> 'SKIN_CORSARIO';
select ok(pg_temp.pode('{"outfit": "moletom", "stand": "corsario"}'), 'coleção completa: o pedestal vale para qualquer roupa');
select is(pg_temp.skin('skin-corsario') ->> 'collection', 'MAR', 'o guarda-roupa diz a coleção');

select is(has_function_privilege('authenticated', 'private.finished_since(uuid, timestamptz)', 'execute'), false, 'contagem é interna');
select is(has_function_privilege('authenticated', 'private.last_genre(uuid)', 'execute'), false, 'e o último gênero também');

select * from finish();
rollback;
