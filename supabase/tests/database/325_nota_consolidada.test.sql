-- Fase 14.2B (ADR-072): nota consolidada. A do jogo vale; sem ela, a média das notas das conclusões
-- (derivada). Desde a 14.6 (ADR-083), a nota da ÚNICA conclusão vira a nota do jogo. Biblioteca, "Valeu a pena?" e "nota média" usam a mesma regra.

begin;

select plan(12);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000325001', 'Brick by Brick'),
  ('01920000-0000-7000-8000-000000325002', 'Lego Marvel'),
  ('01920000-0000-7000-8000-000000325003', 'Sem Nota');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-000000325001');
select public.add_to_library('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-000000325002');
select public.add_to_library('01920000-0000-7000-8000-00000000a003', '01920000-0000-7000-8000-000000325003');

-- Brick by Brick: duas conclusões (7 e 5), sem nota do jogo.
select public.save_completion('01920000-0000-7000-8000-00000000b001', '01920000-0000-7000-8000-00000000a001', 'DAY', '2026-01-10', p_rating => 7);
select is((select rating from public.user_games where id = '01920000-0000-7000-8000-00000000a001'), 7.0,
  'ADR-083: a nota da única conclusão vira a nota do jogo');
select public.save_completion('01920000-0000-7000-8000-00000000b002', '01920000-0000-7000-8000-00000000a001', 'DAY', '2026-02-10', p_rating => 5);
select is((select rating from public.user_games where id = '01920000-0000-7000-8000-00000000a001'), 7.0,
  'ADR-083: a segunda conclusão não troca a nota do jogo (a média fica como opção)');
-- O dono apaga a nota do jogo: daqui em diante vale a média derivada.
update public.user_games set rating = null where id = '01920000-0000-7000-8000-00000000a001';
-- Lego Marvel: uma conclusão com 8,5 e nota do jogo 9.
select public.save_completion('01920000-0000-7000-8000-00000000b003', '01920000-0000-7000-8000-00000000a002', 'DAY', '2026-03-10', p_rating => 8.5);
update public.user_games set rating = 9 where id = '01920000-0000-7000-8000-00000000a002';
-- Sem Nota: conclusão sem nota.
select public.save_completion('01920000-0000-7000-8000-00000000b004', '01920000-0000-7000-8000-00000000a003', 'DAY', '2026-03-12');

select results_eq(
  $$ select title, rating, completion_rating_avg, completion_rating_count from public.my_library() order by title $$,
  $$ values ('Brick by Brick'::text, null::numeric, 6.0::numeric, 2),
            ('Lego Marvel'::text, 9.0::numeric, 8.5::numeric, 1),
            ('Sem Nota'::text, null::numeric, null::numeric, 0) $$,
  'my_library traz a nota do jogo e a média das conclusões, sem gravar nada'
);
select is((select rating from public.user_games where id = '01920000-0000-7000-8000-00000000a001'), null, 'a média nunca é gravada como nota do jogo');

-- Média com meio ponto.
select public.save_completion('01920000-0000-7000-8000-00000000b005', '01920000-0000-7000-8000-00000000a001', 'DAY', '2026-04-10', p_rating => 8.5);
select is((select completion_rating_avg from public.my_library() where title = 'Brick by Brick'), 6.8, 'média de 7, 5 e 8,5 = 6,8');
select is((select completion_rating_count from public.my_library() where title = 'Brick by Brick'), 3, 'conta as 3 conclusões com nota');

-- Conclusão na lixeira não conta.
select public.trash_item('completion', '01920000-0000-7000-8000-00000000b005');
select is((select completion_rating_avg from public.my_library() where title = 'Brick by Brick'), 6.0, 'conclusão apagada sai da média');

-- Valeu a pena?: usa a mesma regra.
select is(
  (select (e ->> 'rating')::numeric from jsonb_array_elements(public.stats_library_value() -> 'items') e where e ->> 'title' = 'Brick by Brick'),
  6.0, 'tabela "Valeu a pena?": média das conclusões quando o jogo não tem nota'
);
select is(
  (select (e ->> 'rating')::numeric from jsonb_array_elements(public.stats_library_value() -> 'items') e where e ->> 'title' = 'Lego Marvel'),
  9.0, 'tabela "Valeu a pena?": a nota do jogo vale'
);

-- Nota média por jogo: Brick 6,0 e Lego 9,0 -> 7,5 (cada jogo uma vez; Sem Nota fica fora).
select is((public.stats_completions('year', null, '2026-01-01', '2026-12-31') ->> 'avg_rating')::numeric, 7.5, 'nota média por jogo, sem contar conclusões em dobro');
-- Período só de janeiro: só a conclusão de 7 do Brick.
select is((public.stats_completions('year', null, '2026-01-01', '2026-01-31') ->> 'avg_rating')::numeric, 7.0, 'a média do período usa as conclusões do período');
select is((public.stats_completions('year', null, '2026-03-12', '2026-03-12') ->> 'avg_rating'), null, 'sem nota nenhuma, sem média');

select * from finish();
rollback;
