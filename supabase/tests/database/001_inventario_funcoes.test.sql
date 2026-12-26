-- Inventário de funções e sequências (ADR-030, ADR-038, doc 05).
--
-- Falha se existir, em `public` ou `private`:
--   - função SECURITY DEFINER sem `search_path` vazio;
--   - função executável por PUBLIC;
--   - função de `public` executável por anon sem estar na allowlist;
--   - sequência utilizável por anon/authenticated.
--
-- A segunda parte cria sondas para provar que cada detector enxerga violações.

begin;

select plan(8);

prepare definer_sem_search_path_vazio as
  select format('%I.%I', n.nspname, p.proname)
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private')
    and p.prosecdef
    and not coalesce('search_path=""' = any (p.proconfig), false);

prepare funcoes_executaveis_por_public as
  select format('%I.%I', n.nspname, p.proname)
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
  where n.nspname in ('public', 'private')
    and a.grantee = 0
    and a.privilege_type = 'EXECUTE';

-- RPCs públicas a anônimos entram aqui uma a uma. Fase 6C (ADR-046): panorama e
-- mapa de atividade do perfil público (stats_owner exige visibilidade PUBLIC) e
-- playtime_breakdown, SECURITY INVOKER sob a RLS. Fase 13.1B (ADR-068): public_profile_state,
-- estado das seções do perfil para quem olha (nunca devolve o total do dono nem de seção fechada).
-- ADR-089: public_wishlist, só título, capa e data do que a visibilidade libera (sem preços).
-- ADR-102: public_card_showcase, só as cartas escolhidas e o que a visibilidade libera de cada uma.
-- Fase 14B: stats_game_totals (total por jogo no perfil), invoker como stats_overview.
prepare funcoes_public_para_anon as
  select format('%I.%I', n.nspname, p.proname)
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and has_function_privilege('anon', p.oid, 'EXECUTE')
    and p.proname not in ('stats_overview', 'activity_heatmap', 'playtime_breakdown', 'public_profile_state', 'stats_game_totals', 'public_wishlist', 'public_card_showcase');

prepare sequencias_para_clientes as
  select format('%I.%I', n.nspname, c.relname)
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private')
    and c.relkind = 'S'
    and (
      has_sequence_privilege('anon', c.oid, 'USAGE, SELECT, UPDATE')
      or has_sequence_privilege('authenticated', c.oid, 'USAGE, SELECT, UPDATE')
    );

-- Inventário real.
select is_empty('definer_sem_search_path_vazio', 'toda função SECURITY DEFINER tem search_path vazio');
select is_empty('funcoes_executaveis_por_public', 'nenhuma função de public/private é executável por PUBLIC');
select is_empty('funcoes_public_para_anon', 'nenhuma função de public fora da allowlist é executável por anon');
select is_empty('sequencias_para_clientes', 'nenhuma sequência é utilizável por anon/authenticated');

-- Autoverificação dos detectores.
create function private._sonda_definer() returns int
  language sql security definer as 'select 1';
create function private._sonda_definer_ok() returns int
  language sql security definer set search_path = '' as 'select 1';
revoke execute on function private._sonda_definer_ok() from public;
grant execute on function private._sonda_definer() to public;
create function public._sonda_rpc() returns int language sql as 'select 1';
grant execute on function public._sonda_rpc() to anon;
create sequence private._sonda_seq;
grant usage on sequence private._sonda_seq to authenticated;

select set_eq(
  'definer_sem_search_path_vazio',
  array['private._sonda_definer'],
  'detector acusa SECURITY DEFINER sem search_path vazio'
);
-- `public._sonda_rpc` não teve EXECUTE revogado de PUBLIC (padrão do Postgres).
select set_eq(
  'funcoes_executaveis_por_public',
  array['private._sonda_definer', 'public._sonda_rpc'],
  'detector acusa funções executáveis por PUBLIC'
);
select set_eq(
  'funcoes_public_para_anon',
  array['public._sonda_rpc'],
  'detector acusa função de public executável por anon'
);
select set_eq(
  'sequencias_para_clientes',
  array['private._sonda_seq'],
  'detector acusa sequência utilizável por clientes'
);

select * from finish();

rollback;
