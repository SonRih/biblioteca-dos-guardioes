-- Fase 14.3B (ADR-076): busca precisa. Com 2+ palavras de 3+ letras, todas aparecem no título (uma
-- pode ser erro de digitação); a semelhança só ordena. Ordem: exato → começa com → todas as palavras.

begin;

select plan(14);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000329001', 'Hollow Knight'),
  ('01920000-0000-7000-8000-000000329002', 'Hollow Knight: Silksong'),
  ('01920000-0000-7000-8000-000000329003', 'Batman: Arkham Knight'),
  ('01920000-0000-7000-8000-000000329004', 'Grand Theft Auto V'),
  ('01920000-0000-7000-8000-000000329005', 'GTA V'),
  ('01920000-0000-7000-8000-000000329006', 'Resident Evil 4'),
  ('01920000-0000-7000-8000-000000329007', 'Resident Evil 4 (2005)'),
  ('01920000-0000-7000-8000-000000329008', 'Resident Evil 5'),
  ('01920000-0000-7000-8000-000000329009', 'The Witcher 3: Wild Hunt'),
  ('01920000-0000-7000-8000-000000329010', 'The Witcher 2: Assassins of Kings'),
  ('01920000-0000-7000-8000-000000329011', 'The Legend of Zelda: Breath of the Wild'),
  ('01920000-0000-7000-8000-000000329012', 'Zelda II: The Adventure of Link'),
  ('01920000-0000-7000-8000-000000329013', 'Knightfall');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- O dono tem o Batman: antes, "hollow knight" mostrava o Batman em "Na sua biblioteca".
select public.add_to_library('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-000000329003');

create temporary table mine as
  select id from public.games where id::text like '01920000-0000-7000-8000-000000329%';
grant select on mine to authenticated;

select results_eq(
  $$ select title from public.search_games('hollow knight') where id in (select id from mine) $$,
  $$ values ('Hollow Knight'::text), ('Hollow Knight: Silksong'::text) $$,
  '"hollow knight": o exato, depois o que começa com o termo; sem o Batman'
);
select is_empty(
  $$ select 1 from public.search_games('hollow knight') where user_game_id is not null and id in (select id from mine) $$,
  '"hollow knight" não mostra o Batman em "Na sua biblioteca"'
);
select ok(
  (select score from public.search_games('hollow knight') where title = 'Hollow Knight')
    > (select score from public.search_games('hollow knight') where title = 'Hollow Knight: Silksong'),
  'título exato antes de "começa com"'
);
select is(
  (select title from public.search_games('hollw knight') where id in (select id from mine) limit 1),
  'Hollow Knight', 'erro de digitação numa palavra ainda acha'
);
select ok(
  not exists (select 1 from public.search_games('hollw knight') where title = 'Batman: Arkham Knight'),
  'erro de digitação não traz o Batman'
);
select ok(
  exists (select 1 from public.search_games('knight') where title = 'Batman: Arkham Knight'),
  'uma palavra só continua achando por semelhança/conteúdo ("knight" acha o Batman)'
);
select is(
  (select title from public.search_games('gta v') where id in (select id from mine) limit 1),
  'GTA V', '"gta v": o título exato primeiro'
);
select ok(
  not exists (select 1 from public.search_games('gta v') where title = 'Batman: Arkham Knight'),
  '"gta v" não traz ruído'
);
select results_eq(
  $$ select title from public.search_games('re 4') where id in (select id from mine) $$,
  $$ values ('Resident Evil 4'::text), ('Resident Evil 4 (2005)'::text) $$,
  '"re 4": todas as palavras como começo de palavra; sem o Resident Evil 5'
);
select is(
  (select title from public.search_games('the witcher 3') where id in (select id from mine) limit 1),
  'The Witcher 3: Wild Hunt', '"the witcher 3": o 3 primeiro'
);
select ok(
  (select count(*) from public.search_games('zelda') where id in (select id from mine)) = 2,
  '"zelda": os dois Zelda'
);
select ok(
  not exists (select 1 from public.search_games('knight hollow') where title = 'Batman: Arkham Knight')
  and exists (select 1 from public.search_games('knight hollow') where title = 'Hollow Knight'),
  'a ordem das palavras não importa para casar'
);
select is(
  (select title from public.search_games('resident evil 4') where id in (select id from mine) limit 1),
  'Resident Evil 4', 'continua: título exato antes dos parecidos'
);
select ok(
  not exists (select 1 from public.search_games('arkham hollow') where id in (select id from mine)),
  'duas palavras que não estão juntas em nenhum título não trazem nada'
);

select * from finish();
rollback;
