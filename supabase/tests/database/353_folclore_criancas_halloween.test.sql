-- ADR-107: Folclore, Dia das Crianças e Halloween.
begin;

select plan(18);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');
create function pg_temp.a() returns uuid language sql immutable as $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.evento(p_key text, p_day date) returns jsonb language sql as
  $$ select e from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), p_day) -> 'events') e where e ->> 'key' = p_key $$;
create function pg_temp.premios(p_key text, p_day date) returns text language sql as
  $$ select coalesce(string_agg(p ->> 'asset_ref', ',' order by p ->> 'asset_ref'), '')
     from jsonb_array_elements(pg_temp.evento(p_key, p_day) -> 'prizes') p $$;

-- Folclore e Halloween
select is(pg_temp.premios('FOLCLORE_2027', '2027-08-20'), 'banner-folclore,sala-folclore,skin-ventos', 'Folclore: skin, banner e sala');
select is(pg_temp.premios('HALLOWEEN_2027', '2027-10-31'), 'banner-halloween,sala-halloween,skin-lanterna', 'Halloween: skin, banner e sala');
select is(pg_temp.premios('FOLCLORE_2028', '2028-08-20'), 'banner-folclore,sala-folclore', 'em 2028 a skin não volta');
select is(pg_temp.premios('HALLOWEEN_2028', '2028-10-31'), 'banner-halloween,sala-halloween', 'nem a do Halloween');
select is((select count(*)::int from public.quests where event_series in ('FOLCLORE', 'HALLOWEEN')), 6, 'três missões em cada');
select is(pg_temp.evento('FOLCLORE_2027', '2027-08-20') ->> 'needs', '2', 'duas bastam');
select throws_ok(
  format('select private.claim_event_prize_at(%L, %L, %L, %L)', pg_temp.a(), 'HALLOWEEN_2027',
    (select id from public.rewards where key = 'SKIN_LANTERNA'), '2027-10-31'),
  '42501', null, 'sem as missões, o baú não abre');

-- Presente do Dia das Crianças
select is(pg_temp.evento('DIA_DAS_CRIANCAS_2027', '2027-10-09'), null, 'na véspera, nada à vista');
select is(pg_temp.evento('DIA_DAS_CRIANCAS_2027', '2027-10-12') ->> 'claimed', 'false', 'no dia, fechado');
select is(jsonb_array_length(pg_temp.evento('DIA_DAS_CRIANCAS_2027', '2027-10-12') -> 'prizes'), 7, 'sete itens na caixa');
select lives_ok(format('select private.claim_gift_at(%L, %L, %L)', pg_temp.a(), 'DIA_DAS_CRIANCAS_2027', '2027-10-12'), 'abre sem missão');
select is(pg_temp.evento('DIA_DAS_CRIANCAS_2027', '2027-10-12') ->> 'claimed', 'true', 'aberto');
select is(
  (select bool_and((i ->> 'unique')::boolean) from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), '2027-10-12') -> 'items') i),
  true, 'efeito, sala e cartão são de edição única');
select is(pg_temp.evento('DIA_DAS_CRIANCAS_2028', '2028-10-12'), null, 'em 2028 o de 2027 não reaparece');

insert into public.rewards (key, type, name, asset_ref, event_series, event_edition, sort_order)
values ('BANNER_CRIANCAS_2028', 'PROFILE_BANNER', 'Outro', 'banner-outro', 'DIA_DAS_CRIANCAS', 'DIA_DAS_CRIANCAS_2028', 999);
select is(pg_temp.evento('DIA_DAS_CRIANCAS_2028', '2028-10-12') ->> 'claimed', 'false', 'o presente novo chega fechado para quem abriu o anterior');

-- Festa de uma vez só
select is(
  (select count(*)::int from public.rewards where event_series in ('NATAL_2026', 'ANO_DA_CABRA') and event_edition is null),
  0, 'Natal de 2026 e Ano da Cabra: tudo é de edição única');
select is(
  (select count(*)::int from public.rewards where event_series = 'DIA_DAS_CRIANCAS' and event_edition is null),
  0, 'nada do presente volta sozinho');

select is(
  (select count(*)::int from public.rewards where type = 'CHARACTER_SKIN' and event_edition is not null
    and event_series <> 'BOAS_VINDAS' and rarity is distinct from 'UNIQUE'),
  0, 'toda skin de festa aparece como edição única');

select * from finish();
rollback;
