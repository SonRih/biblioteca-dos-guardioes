-- ADR-105: skin de evento não volta; cada edição tem a sua.
begin;

select plan(14);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');

create function pg_temp.premios(p_day date, p_event text) returns text language sql as
  $$ select coalesce(string_agg(p ->> 'asset_ref', ',' order by p ->> 'asset_ref'), '')
     from jsonb_array_elements(private.wardrobe_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', p_day) -> 'events') e,
       jsonb_array_elements(e -> 'prizes') p
     where e ->> 'key' = p_event $$;
create function pg_temp.skin(p_day date, p_asset text) returns jsonb language sql as
  $$ select s from jsonb_array_elements(private.wardrobe_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', p_day) -> 'skins') s
     where s ->> 'asset_ref' = p_asset $$;

select is(
  (select count(*)::int from public.rewards where type = 'CHARACTER_SKIN' and event_series is not null and event_edition is null),
  0, 'toda skin de evento tem edição');
select throws_ok(
  $$ insert into public.rewards (key, type, name, asset_ref, event_series, sort_order)
     values ('SKIN_SEM_EDICAO', 'CHARACTER_SKIN', 'Sem edição', 'skin-semedicao', 'CARNAVAL', 999) $$,
  '23514', null, 'o banco recusa skin de evento sem edição');
select throws_ok(
  $$ insert into public.rewards (key, type, name, asset_ref, event_series, event_edition, sort_order)
     values ('SKIN_TROCADA', 'CHARACTER_SKIN', 'Trocada', 'skin-trocada', 'CARNAVAL', 'PASCOA_2028', 999) $$,
  '23503', null, 'e edição de outra festa');

-- Carnaval de 2027 (30/01 a 13/02 ou perto disso) e o de 2028.
select is(
  pg_temp.premios((select starts_on from public.events where key = 'CARNAVAL_2027'), 'CARNAVAL_2027'),
  'banner-carnaval,sala-carnaval,skin-frevo', 'a primeira edição tem a skin dela');
select is(
  pg_temp.premios((select starts_on from public.events where key = 'CARNAVAL_2028'), 'CARNAVAL_2028'),
  'banner-carnaval,sala-carnaval', 'na seguinte ela não volta; banner e sala, sim');
select is(pg_temp.skin((select starts_on from public.events where key = 'CARNAVAL_2027'), 'skin-frevo') ->> 'unique', 'true', 'edição única');
select is(pg_temp.skin((select starts_on from public.events where key = 'CARNAVAL_2028'), 'skin-frevo'), null, 'fora do guarda-roupa de quem não ganhou');

insert into public.rewards (key, type, name, asset_ref, event_series, event_edition, sort_order)
values ('SKIN_NOVA', 'CHARACTER_SKIN', 'Nova', 'skin-nova', 'CARNAVAL', 'CARNAVAL_2028', 999);
select is(
  pg_temp.premios((select starts_on from public.events where key = 'CARNAVAL_2028'), 'CARNAVAL_2028'),
  'banner-carnaval,sala-carnaval,skin-nova', 'a skin nova entra só na edição dela');
select is(
  pg_temp.premios((select starts_on from public.events where key = 'CARNAVAL_2027'), 'CARNAVAL_2027'),
  'banner-carnaval,sala-carnaval,skin-frevo', 'e não aparece na anterior');

select throws_ok(
  format('select private.claim_event_prize_at(%L, %L, %L, %L)', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'CARNAVAL_2028',
    (select id from public.rewards where key = 'SKIN_FREVO'), (select starts_on from public.events where key = 'CARNAVAL_2028')),
  '22023', 'prêmio ou evento inválido', 'não dá para escolher a skin de outra edição');

insert into public.user_rewards (user_id, reward_id)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id from public.rewards where key = 'SKIN_FREVO';
select isnt(pg_temp.skin('2030-01-01', 'skin-frevo') ->> 'unlocked_at', null, 'quem ganhou continua com ela');

select is(
  (select p ->> 'unique' from jsonb_array_elements(private.event_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      (select e from public.events e where e.key = 'CARNAVAL_2027'), '2027-02-05') -> 'prizes') p
   where p ->> 'asset_ref' = 'banner-carnaval'), 'false', 'o banner volta');
select is(has_function_privilege('anon', 'private.event_prizes(public.events)', 'execute'), false, 'visitante não lista prêmios');
select is(has_function_privilege('authenticated', 'private.event_prizes(public.events)', 'execute'), false, 'nem a pessoa, direto');

select * from finish();
rollback;
