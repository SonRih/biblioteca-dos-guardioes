-- Fase 12E: ligação de appids da Steam ao catálogo (ADR-064). Só a service role; nunca cria jogos.

begin;

select plan(7);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');
insert into public.games (id, title) values ('01920000-0000-7000-8000-000000003001', 'Hades Steam');
insert into public.games (id, title, owner_user_id) values
  ('01920000-0000-7000-8000-000000003002', 'Jogo Manual', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select throws_ok(
  $$select public.catalog_link_external_refs('STEAM', '[]'::jsonb)$$,
  '42501', null, 'cliente não liga referências'
);
reset role;

set local role service_role;
select is(
  public.catalog_link_external_refs('STEAM', $j$[
    {"game_id":"01920000-0000-7000-8000-000000003001","external_id":"1145360"},
    {"game_id":"01920000-0000-7000-8000-000000003002","external_id":"999"},
    {"game_id":"01920000-0000-7000-8000-000000003001","external_id":"abc"}
  ]$j$::jsonb),
  1, 'liga só jogo de catálogo com appid numérico (manual e lixo ficam de fora)'
);
select is(
  public.catalog_link_external_refs('STEAM', '[{"game_id":"01920000-0000-7000-8000-000000003001","external_id":"1145360"}]'::jsonb),
  0, 'repetir é idempotente'
);
select is(
  (select count(*)::int from public.game_external_refs where source = 'STEAM' and game_id = '01920000-0000-7000-8000-000000003001'), 1, 'uma referência Steam gravada'
);
select throws_ok(
  $$select public.catalog_link_external_refs('IGDB', '[]'::jsonb)$$,
  '22023', null, 'só fontes de loja (Steam, GOG, Epic)'
);
select throws_ok(
  $$select public.catalog_link_external_refs('STEAM', (select jsonb_agg(jsonb_build_object('game_id', gen_random_uuid(), 'external_id', '1')) from generate_series(1, 201)))$$,
  '22023', null, 'lote limitado a 200'
);
reset role;
set local role anon;
select throws_ok(
  $$select public.catalog_link_external_refs('STEAM', '[]'::jsonb)$$,
  '42501', null, 'anon não executa'
);

select * from finish();
rollback;
