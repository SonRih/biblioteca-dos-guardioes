-- Fase 8.5C: compras por cópia e custo por hora (ADR-053, doc 18 regras 14–18).

begin;

select plan(26);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000000cc1', 'The Division 2'),
  ('01920000-0000-7000-8000-000000000cc2', 'Rocket League'),
  ('01920000-0000-7000-8000-000000000cc3', 'Hades II'),
  ('01920000-0000-7000-8000-000000000cc4', 'Alan Wake'),
  ('01920000-0000-7000-8000-000000000cc5', 'Hollow Knight');

-- Perfil, biblioteca e jogo públicos: nem assim terceiros veem o que foi pago.
update public.user_settings set profile_visibility = 'PUBLIC', library_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000000ca01', '01920000-0000-7000-8000-000000000cc1', p_visibility => 'PUBLIC');
select public.add_to_library('01920000-0000-7000-8000-00000000ca02', '01920000-0000-7000-8000-000000000cc2');
select public.add_to_library('01920000-0000-7000-8000-00000000ca03', '01920000-0000-7000-8000-000000000cc3');

-- Horas: Division 2 com 37 h (Steam + Epic), Rocket League 10 h (grátis), Hades II 30 min.
insert into public.playtime_snapshots (id, user_game_id, source, total_seconds, as_of) values
  ('01920000-0000-7000-8000-00000000cb01', '01920000-0000-7000-8000-00000000ca01', 'MANUAL', 37 * 3600, now()),
  ('01920000-0000-7000-8000-00000000cb02', '01920000-0000-7000-8000-00000000ca02', 'MANUAL', 10 * 3600, now()),
  ('01920000-0000-7000-8000-00000000cb03', '01920000-0000-7000-8000-00000000ca03', 'MANUAL', 1800, now());

insert into public.game_purchases (id, user_game_id, store, amount, purchased_on, purchased_precision) values
  ('01920000-0000-7000-8000-00000000cd01', '01920000-0000-7000-8000-00000000ca01', 'Steam', 29.90, '2023-03-10', 'DAY'),
  ('01920000-0000-7000-8000-00000000cd02', '01920000-0000-7000-8000-00000000ca01', 'Epic', 20.00, '2024-01-01', 'YEAR'),
  ('01920000-0000-7000-8000-00000000cd03', '01920000-0000-7000-8000-00000000ca02', 'Epic', 0, null, 'UNKNOWN'),
  ('01920000-0000-7000-8000-00000000cd04', '01920000-0000-7000-8000-00000000ca03', 'Steam', 89.99, '2025-09-01', 'MONTH');

select is(
  (select count(*)::integer from public.xp_events where source_type not in ('user_game')),
  0,
  'compras não geram XP'
);

-- Custo por hora.
create temporary table cph as select public.stats_cost_per_hour() as r;
grant select on cph to authenticated;

select is((select (r ->> 'lifetime_spent')::numeric from cph), 139.89, 'gasto da vida: todas as compras');
select is(
  (select r -> 'best' -> 0 ->> 'cost_per_hour' from cph),
  '1.35',
  'várias lojas: Division 2 = (29,90 + 20,00) ÷ 37 h = R$ 1,35/h'
);
select is((select (r ->> 'counted_games')::integer from cph), 1, 'só Division 2 entra na média');
select is((select (r ->> 'free_games')::integer from cph), 1, 'Rocket League é grátis, fora da média');
select is((select (r ->> 'little_time_games')::integer from cph), 1, 'Hades II tem menos de 1 h: sem R$/h absurdo');
select is((select r ->> 'average_cost_per_hour' from cph), '1.35', 'custo médio por hora');
select is(
  (select r -> 'by_year' from cph),
  '[{"year": 2023, "spent": 29.90}, {"year": 2024, "spent": 20.00}, {"year": 2025, "spent": 89.99}]'::jsonb,
  'gasto por ano pela data da compra; sem data fica só na vida'
);
select is((select (r ->> 'undated_spent')::numeric from cph), 0.00, 'a compra sem data é a grátis (R$ 0)');

-- Período parcial: compra de "2024" não cabe em março de 2024.
select is(
  (public.stats_cost_per_hour('2024-03-01', '2024-03-31') ->> 'total_spent')::numeric,
  0::numeric,
  'compra com precisão de ano fica fora de um mês'
);
select is(
  (public.stats_cost_per_hour('2024-01-01', '2024-12-31') ->> 'total_spent')::numeric,
  20.00,
  'e entra no ano dela'
);

-- Outra moeda não é convertida.
insert into public.game_purchases (id, user_game_id, store, amount, currency, purchased_precision) values
  ('01920000-0000-7000-8000-00000000cd05', '01920000-0000-7000-8000-00000000ca03', 'GOG', 10, 'USD', 'UNKNOWN');
select is(
  (public.stats_cost_per_hour() ->> 'other_currency_purchases')::integer,
  1,
  'compra em outra moeda fica fora das somas, contada à parte'
);

-- Lixeira.
select public.trash_item('purchase', '01920000-0000-7000-8000-00000000cd02');
select is(
  public.stats_cost_per_hour() -> 'best' -> 0 ->> 'cost_per_hour',
  '0.81',
  'compra na lixeira sai da conta (29,90 ÷ 37 h)'
);
select ok(
  (select count(*) from public.list_trash() where entity = 'purchase') = 1,
  'a compra aparece na lixeira'
);
select public.trash_item('user_game', '01920000-0000-7000-8000-00000000ca01');
select is(
  (select count(*)::integer from public.game_purchases where user_game_id = '01920000-0000-7000-8000-00000000ca01' and deleted_at is null),
  0,
  'jogo na lixeira leva as compras'
);
select public.restore_trash((select deleted_batch_id from public.user_games where id = '01920000-0000-7000-8000-00000000ca01'));
select is(
  (select count(*)::integer from public.game_purchases where user_game_id = '01920000-0000-7000-8000-00000000ca01' and deleted_at is null),
  1,
  'restaurar o jogo traz as compras do lote dele'
);

select throws_ok(
  $$ insert into public.game_purchases (id, user_game_id, amount) values
     ('01920000-0000-7000-8000-00000000cd09', '01920000-0000-7000-8000-00000000ca01', -1) $$,
  '23514', null, 'valor negativo é recusado'
);
select throws_ok(
  $$ delete from public.game_purchases $$,
  '42501', null, 'cliente não apaga direto (só pela lixeira)'
);

-- Privacidade: B e anônimo não leem compras nem com o jogo público.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.user_games where id = '01920000-0000-7000-8000-00000000ca01'),
  1,
  'B vê o jogo público de A'
);
select is((select count(*)::integer from public.game_purchases), 0, 'mas não as compras dele');
select is((public.stats_cost_per_hour() ->> 'lifetime_spent')::numeric, 0::numeric, 'o custo por hora é só do próprio usuário');
select throws_ok(
  $$ insert into public.game_purchases (id, user_id, user_game_id, amount) values
     ('01920000-0000-7000-8000-00000000cd08', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-00000000ca01', 1) $$,
  '23503', null, 'B não registra compra no jogo de A (IDOR)'
);
reset role;
set local role anon;
select throws_ok($$ select * from public.game_purchases $$, '42501', null, 'anônimo não lê compras');

-- "Comprei" com preço cria a compra, uma vez.
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
insert into public.wishlist_items (id, game_id) values ('01920000-0000-7000-8000-00000000ce02', '01920000-0000-7000-8000-000000000cc4');
select public.convert_wishlist_item('01920000-0000-7000-8000-00000000ce02', '01920000-0000-7000-8000-00000000ca04', 'BACKLOG', null, 49.90);
select public.convert_wishlist_item('01920000-0000-7000-8000-00000000ce02', '01920000-0000-7000-8000-00000000ca04', 'BACKLOG', null, 49.90);
select results_eq(
  $$ select amount, purchased_precision::text from public.game_purchases where wishlist_item_id = '01920000-0000-7000-8000-00000000ce02' $$,
  $$ values (49.90::numeric(10,2), 'DAY'::text) $$,
  '"Comprei" com preço vira uma compra datada de hoje, uma vez só'
);
select is(
  (select count(*)::integer from public.xp_events where source_type = 'user_game' and source_id = '01920000-0000-7000-8000-00000000ca04'),
  1,
  '"Comprei" rende só o XP do jogo adicionado'
);
reset role;

-- Migração dos paid_amount: idempotente.
reset role;
insert into public.wishlist_items (id, user_id, game_id, paid_amount, converted_at, converted_user_game_id, currency) values
  ('01920000-0000-7000-8000-00000000ce01', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000000cc3',
   49.90, now(), '01920000-0000-7000-8000-00000000ca03', 'BRL');
insert into public.game_purchases (
  id, user_id, user_game_id, platform_id, amount, currency, purchased_on, purchased_precision, wishlist_item_id
)
select private.uuid_generate_v7(), w.user_id, w.converted_user_game_id, w.platform_id, w.paid_amount, w.currency,
       private.user_local_date(w.user_id, w.converted_at), 'DAY', w.id
from public.wishlist_items w
where w.paid_amount is not null and w.converted_at is not null
on conflict (wishlist_item_id) where wishlist_item_id is not null do nothing;
insert into public.game_purchases (
  id, user_id, user_game_id, platform_id, amount, currency, purchased_on, purchased_precision, wishlist_item_id
)
select private.uuid_generate_v7(), w.user_id, w.converted_user_game_id, w.platform_id, w.paid_amount, w.currency,
       private.user_local_date(w.user_id, w.converted_at), 'DAY', w.id
from public.wishlist_items w
where w.paid_amount is not null and w.converted_at is not null
on conflict (wishlist_item_id) where wishlist_item_id is not null do nothing;
select is(
  (select count(*)::integer from public.game_purchases where wishlist_item_id = '01920000-0000-7000-8000-00000000ce01'),
  1,
  'migrar o paid_amount duas vezes cria uma compra só'
);

select * from finish();

rollback;
