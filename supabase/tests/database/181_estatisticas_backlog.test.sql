-- Fase 6B: stats_backlog — declarar de novo o mesmo status não é fato novo
-- (ADR-045 §6), e "desde quando" vem da data do fato, não do registro.

begin;

select plan(5);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000001c1', 'Pausado Antigo'),
  ('01920000-0000-7000-8000-0000000001c2', 'Abandonado Antigo');

insert into public.user_games (id, user_id, game_id, status, hold_reason, visibility) values
  ('01920000-0000-7000-8000-00000001a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000001c1', 'ON_HOLD', 'WAITING_GROUP', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000001a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000001c2', 'DROPPED', null, 'PRIVATE');

-- Histórico: pausa e abandono declarados no passado; depois, a mesma
-- declaração repetida hoje (como a inclusão na biblioteca grava).
insert into public.user_game_status_events
  (user_id, user_game_id, from_status, to_status, hold_reason, local_date, date_precision) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000001a001',
   null, 'PLAYING', null, current_date - 300, 'DAY'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000001a001',
   'PLAYING', 'ON_HOLD', 'WAITING_GROUP', current_date - 100, 'DAY'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000001a001',
   null, 'ON_HOLD', 'WAITING_GROUP', current_date, 'DAY'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000001a002',
   null, 'PLAYING', null, current_date - 250, 'DAY'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000001a002',
   'PLAYING', 'DROPPED', null, current_date - 200, 'DAY'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000001a002',
   null, 'DROPPED', null, current_date, 'DAY');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  (public.stats_backlog() -> 'paused_games' -> 0 ->> 'since')::date, current_date - 100,
  'pausa: desde a data do fato do início da pausa, não da repetição de hoje'
);
select is(
  (public.stats_backlog() -> 'paused' -> 0 ->> 'avg_days')::int, 100,
  'pausa: média de dias desde o início da pausa'
);
select is(
  (select sum((d ->> 'count')::int) from jsonb_array_elements(public.stats_backlog() -> 'dropped') d)::int,
  1,
  'abandono repetido conta uma vez só'
);
select is(
  (select (d ->> 'month')::date from jsonb_array_elements(public.stats_backlog() -> 'dropped') d),
  date_trunc('month', current_date - 200)::date,
  'abandono no mês em que foi declarado'
);
select is(
  (public.stats_backlog() -> 'funnel' ->> 'playing')::int, 2,
  'funil continua contando jogos distintos'
);

select * from finish();
rollback;
