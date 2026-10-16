-- Fase 6 / Etapa 6A — validação de fuso sem ler o catálogo a cada linha.
--
-- private.is_valid_timezone consultava pg_timezone_names, que lê os arquivos
-- de fuso a cada chamada (~20 ms). Cada sessão chama duas vezes (CHECK e
-- trigger), o que tornava inserções em lote lentas (a medição da 6A estourou o
-- statement_timeout com 200 sessões). Agora: cache dos nomes IANA numa tabela
-- privada; o catálogo só é consultado para um nome que não esteja no cache
-- (mesma resposta de antes, sem falso negativo se o servidor ganhar fusos novos).

create table private.timezone_names (
  name text primary key
);

insert into private.timezone_names (name)
select name from pg_catalog.pg_timezone_names;

revoke all on private.timezone_names from public, anon, authenticated;

create or replace function private.is_valid_timezone(p_tz text)
returns boolean
language sql
stable
strict
parallel safe
security definer
set search_path = ''
as $$
  select exists (select 1 from private.timezone_names t where t.name = p_tz)
      or exists (select 1 from pg_catalog.pg_timezone_names n where n.name = p_tz);
$$;
