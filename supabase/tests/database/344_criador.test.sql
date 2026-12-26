-- Fase 15.5 (ADR-096): formato novo da aparência, visuais salvos e raridade.

begin;

select plan(17);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select lives_ok(
  $$ select public.set_character(null, '{"skin": "#e0a077", "eyes": "anime", "eyeColor": "#2f7fd0", "brows": "reta", "mouth": "sorriso", "mark": "sardas", "glasses": "redondo", "neck": "corrente", "wrist": "relogio", "back": "mochila", "backColor": "#d23b2c", "left": "espada", "right": null, "hatColor": null, "outfit": "terno"}') $$,
  'aceita as partes novas');
select lives_ok(
  $$ select public.set_character(null, '{"face": "feliz", "cape": "#d23b2c", "outfit": "ninja"}') $$,
  'e o formato antigo');
select throws_ok(
  $$ select public.set_character(null, '{"glassesColor": "red"}') $$, '22023', null, 'cor fora do formato é recusada');
select throws_ok(
  $$ select public.set_character(null, '{"sapato": "tenis"}') $$, '22023', null, 'parte desconhecida é recusada');
select throws_ok(
  $$ select public.set_character(null, '{"left": "espada", "outfit": "dragao"}') $$, '42501', null,
  'skin não conquistada continua recusada');

select lives_ok($$ select public.save_character_version('  Casual ', '{"outfit": "camiseta"}') $$, 'salva um visual');
select is((select name from public.character_versions), 'Casual', 'o nome vem sem sobra de espaço');
select lives_ok(
  $$ select public.save_character_version('Festa', '{"outfit": "terno"}', (select id from public.character_versions)) $$,
  'troca nome e aparência do que já existe');
select is((select name || ' ' || (look ->> 'outfit') from public.character_versions), 'Festa terno', 'sem criar outro');
select throws_ok(
  $$ select public.save_character_version('X', '{"outfit": "dragao"}') $$, '42501', null,
  'visual com skin não conquistada é recusado');
select throws_ok($$ select public.save_character_version('  ', '{}') $$, '22023', null, 'nome vazio é recusado');
select public.save_character_version('V' || n, '{}') from generate_series(2, 8) as n;
select throws_ok($$ select public.save_character_version('V9', '{}') $$, '23514', null, 'o nono não entra');
select throws_ok(
  $$ insert into public.character_versions (user_id, name, look) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x', '{}') $$,
  '42501', null, 'escrita direta não é concedida');

create temp table alvo as select id from public.character_versions where name = 'Festa';
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.character_versions), 0, 'ninguém lê os visuais de outra pessoa');
select throws_ok($$ select public.delete_character_version((select id from alvo)) $$, 'P0002', null, 'nem apaga');

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok($$ select public.delete_character_version((select id from alvo)) $$, 'o dono apaga');

reset role;
select results_eq(
  $$ select s ->> 'asset_ref', s ->> 'rarity' from jsonb_array_elements(private.wardrobe_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2026-12-26') -> 'skins') s
     where s ->> 'asset_ref' in ('skin-arcade', 'skin-neon', 'skin-cristal', 'skin-dragao', 'skin-solar', 'skin-cabra') order by 1 $$,
  $$ values ('skin-arcade', 'UNCOMMON'), ('skin-cabra', 'UNIQUE'), ('skin-cristal', 'EPIC'),
            ('skin-dragao', 'LEGENDARY'), ('skin-neon', 'RARE'), ('skin-solar', 'LEGENDARY') $$,
  'cada skin tem o seu selo');

select * from finish();
rollback;
