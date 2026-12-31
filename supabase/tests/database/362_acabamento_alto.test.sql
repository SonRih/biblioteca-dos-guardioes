-- ADR-121: Rei Faminto, Rastreadora e o Guardião, que é livre para todos.
begin;

select plan(7);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');
create function pg_temp.a() returns uuid language sql immutable as $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.pode(p_look jsonb) returns boolean language sql as $$ select private.look_allowed(pg_temp.a(), p_look) $$;

select is((select name from public.rewards where key = 'SKIN_VAZIO'), 'Rei Faminto', 'o vilão lendário tem o nome novo');
select results_eq(
  $$ select rarity::text, collection, by_quests from public.rewards where key = 'SKIN_RASTREADORA' $$,
  $$ values ('EPIC', null::text, true) $$, 'a Rastreadora é épica, de missão e fora das coleções');
select is(
  (select string_agg(q.metric || ' ' || q.target, ', ' order by q.sort_order)
   from public.quests q join public.rewards r on r.id = q.reward_id where r.key = 'SKIN_RASTREADORA'),
  'GAMES 3, SESSIONS 10', 'ela pede três jogos de tiro e dez sessões');

select ok(private.character_look_ok('{"outfit": "guardiao", "body": "f"}'), 'o servidor aceita o Guardião');
select ok(pg_temp.pode('{"outfit": "guardiao", "body": "f"}'), 'e ele é livre');
select ok(not pg_temp.pode('{"outfit": "rastreadora", "hat": "rastreadora"}'), 'a Rastreadora só veste quem ganhou');
insert into public.user_rewards (user_id, reward_id) select pg_temp.a(), id from public.rewards where key = 'SKIN_RASTREADORA';
select ok(pg_temp.pode('{"outfit": "rastreadora", "hat": "rastreadora"}'), 'com ela ganha, veste');

select * from finish();
rollback;
