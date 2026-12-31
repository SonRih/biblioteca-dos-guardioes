-- ADR-122: partes de roupas diferentes, cor por zona e a coleção Era Perdida.
begin;

select plan(21);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');
create function pg_temp.a() returns uuid language sql immutable as $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.pode(p_look jsonb) returns boolean language sql as $$ select private.look_allowed(pg_temp.a(), p_look) $$;
create function pg_temp.ganha(p_key text) returns void language sql as $$
  insert into public.user_rewards (user_id, reward_id) select pg_temp.a(), id from public.rewards where key = p_key
$$;

-- Formato
select ok(private.character_look_ok('{"outfit": "guardiao", "legs": "cavaleiro", "feet": null, "gloves": "nada", "beardColor": "#aabbcc"}'),
  'calça, calçado e luvas de outra roupa, e cor da barba');
select ok(private.character_look_ok('{"paints": {"roupa.a": "#1f3b5c", "chapeu.m": "#d9a93f"}}'), 'uma cor por zona');
select ok(private.character_look_ok('{"outfitColor": "#1f3b5c", "hat": "elmo"}'), 'visual guardado antes continua valendo');
select ok(not private.character_look_ok('{"paints": {"roupa.a": "vermelho"}}'), 'cor inválida não entra');
select ok(not private.character_look_ok('{"paints": {"roupa.a": "#1f3b5c; url(x)"}}'), 'nem com sobra');
select ok(not private.character_look_ok('{"paints": {"<b>": "#1f3b5c"}}'), 'nome de zona só com letras');
select ok(not private.character_look_ok('{"paints": ["#1f3b5c"]}'), 'cores são um objeto');
select ok(not private.character_look_ok('{"paints": {"roupa.a": null}}'), 'zona sem cor não se guarda');
select ok(not private.character_look_ok('{"armas": "canhao"}'), 'chave desconhecida continua recusada');
select ok(
  not private.character_look_ok(jsonb_build_object('paints',
    (select jsonb_object_agg(chr(97 + i / 26) || chr(97 + i % 26) || '.a', '#1f3b5c') from generate_series(0, 80) i))),
  'no máximo oitenta cores');

-- Posse
select ok(pg_temp.pode('{"outfit": "guardiao", "legs": "cavaleiro", "gloves": "nada"}'), 'peça livre é de todos');
select ok(not pg_temp.pode('{"outfit": "guardiao", "legs": "neandertal"}'), 'a calça de uma skin pede a skin');
select ok(not pg_temp.pode('{"outfit": "guardiao", "feet": "jarl"}'), 'o calçado também');
select ok(not pg_temp.pode('{"outfit": "guardiao", "gloves": "jarl"}'), 'e as luvas');
select ok(not pg_temp.pode('{"left": "jarl"}'), 'e a arma, mesmo fora das coleções');
select ok(not pg_temp.pode('{"left": "abobora"}'), 'a abóbora é da skin da lanterna');
select ok(pg_temp.pode('{"left": "lanterna", "right": null}') and pg_temp.pode('{"left": "cristal"}'),
  'a lanterna e a lâmina de cristal são itens livres');
select pg_temp.ganha('SKIN_JARL');
select ok(pg_temp.pode('{"outfit": "guardiao", "feet": "jarl", "gloves": "jarl", "left": "jarl"}'), 'com a skin ganha, cada peça dela se mistura');

-- Coleção nova
select results_eq(
  $$ select name, rarity::text from public.rewards where collection = 'ERA' order by sort_order $$,
  $$ values ('Neandertal', 'RARE'), ('Filha da Mata', 'EPIC'), ('Caçadora de Tiranos', 'LEGENDARY') $$,
  'a Era Perdida tem rara, épica e lendária');
select is(
  (select p.key from public.rewards r join public.rewards p on p.id = r.requires_reward_id where r.key = 'SKIN_PRESAS'),
  'SKIN_SELVAGEM', 'a lendária pede a épica');
select is(
  (select count(distinct r.id) from public.quests q join public.rewards r on r.id = q.reward_id
   where r.key in ('SKIN_NEANDERTAL', 'SKIN_SELVAGEM', 'SKIN_PRESAS', 'SKIN_JARL')),
  4::bigint, 'todas têm missão');

select * from finish();
rollback;
