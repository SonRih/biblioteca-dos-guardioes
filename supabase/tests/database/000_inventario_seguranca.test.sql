-- Inventário de segurança do schema exposto `public` (ADR-018, ADR-030, doc 05).
--
-- Falha se existir:
--   - tabela sem RLS habilitada;
--   - view sem `security_invoker = true`;
--   - materialized view (nunca expostas pela API).
--
-- Na Fase 0 não há objetos em `public`, então as verificações passam trivialmente.
-- A segunda parte cria sondas dentro da transação para provar que cada detector
-- enxerga violações (e ignora objetos corretos); o rollback final as descarta.

begin;

select plan(6);

prepare tabelas_sem_rls as
  select format('%I.%I', n.nspname, c.relname)
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and not c.relrowsecurity;

prepare views_sem_security_invoker as
  select format('%I.%I', n.nspname, c.relname)
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'v'
    and not coalesce(
      (
        select o.option_value::boolean
        from pg_options_to_table(c.reloptions) o
        where o.option_name = 'security_invoker'
      ),
      false
    );

prepare materialized_views_expostas as
  select format('%I.%I', n.nspname, c.relname)
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'm';

-- Inventário real.
select is_empty('tabelas_sem_rls', 'toda tabela em public tem RLS habilitada');
select is_empty('views_sem_security_invoker', 'toda view em public usa security_invoker');
select is_empty('materialized_views_expostas', 'nenhuma materialized view em public');

-- Autoverificação dos detectores.
create table public._sonda_sem_rls (id int);
create table public._sonda_com_rls (id int);
alter table public._sonda_com_rls enable row level security;

create view public._sonda_view_definer as select 1 as x;
create view public._sonda_view_invoker with (security_invoker = true) as select 1 as x;

create materialized view public._sonda_mv as select 1 as x;

select set_eq(
  'tabelas_sem_rls',
  array['public._sonda_sem_rls'],
  'detector acusa tabela sem RLS e ignora tabela com RLS'
);
select set_eq(
  'views_sem_security_invoker',
  array['public._sonda_view_definer'],
  'detector acusa view sem security_invoker e ignora view com security_invoker'
);
select set_eq(
  'materialized_views_expostas',
  array['public._sonda_mv'],
  'detector acusa materialized view em public'
);

select * from finish();

rollback;
