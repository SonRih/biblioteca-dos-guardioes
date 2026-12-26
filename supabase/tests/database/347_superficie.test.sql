-- Revisão de segurança de 26/12: o que roda com privilégio do dono do banco não cresce sem ninguém ver.

begin;

select plan(5);

select is_empty(
  $$ select n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'private') and p.prosecdef
       and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false) $$,
  'toda função SECURITY DEFINER fixa o search_path');
select is(
  (select string_agg(p.proname::text, ', ' order by p.proname::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')),
  'public_card_showcase, public_profile_state, public_wishlist',
  'sem login, só o perfil, a wishlist e as cartas públicos rodam com privilégio');
select is_empty(
  $$ select n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'private' and p.prosecdef and p.provolatile = 'v'
       and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute')) $$,
  'função interna que escreve não é chamada direto pelo app');
select is_empty(
  $$ select tablename || '.' || policyname from pg_policies
     where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'ALL') and with_check is null $$,
  'toda política de escrita confere o que está sendo gravado');
select is_empty(
  $$ select tablename || '.' || policyname from pg_policies
     where schemaname = 'public' and cmd <> 'SELECT' and 'anon' = any (roles::text[]) $$,
  'ninguém escreve sem login');

select * from finish();
rollback;
