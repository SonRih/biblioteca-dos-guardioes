-- UUID v7 (ADR-020): geração no servidor e validação dos IDs recebidos.

begin;

select plan(11);

-- Exemplo da RFC 9562 (apêndice A.6).
select ok(private.uuid_is_v7('017f22e2-79b0-7cc3-98c4-dc0c0c07398f'), 'aceita o exemplo v7 da RFC 9562');
select ok(not private.uuid_is_v7(gen_random_uuid()), 'rejeita UUID v4');
select ok(not private.uuid_is_v7('00000000-0000-0000-0000-000000000000'), 'rejeita o UUID nulo');
-- Versão 7 com variante errada (0xxx, NCS).
select ok(not private.uuid_is_v7('017f22e2-79b0-7cc3-08c4-dc0c0c07398f'), 'rejeita versão 7 com variante não RFC');

select ok(
  (select bool_and(private.uuid_is_v7(private.uuid_generate_v7())) from generate_series(1, 1000)),
  'gera UUIDs com versão 7 e variante RFC 9562'
);

select is(
  (select count(distinct private.uuid_generate_v7()) from generate_series(1, 1000)),
  1000::bigint,
  'não repete IDs em 1000 gerações'
);

-- Os 48 bits iniciais são o instante Unix em ms.
select ok(
  abs(
    ('x' || lpad(replace(left(private.uuid_generate_v7()::text, 13), '-', ''), 16, '0'))::bit(64)::bigint
    - floor(extract(epoch from clock_timestamp()) * 1000)::bigint
  ) < 5000,
  'o timestamp embutido corresponde ao relógio do servidor'
);

-- Ordenação temporal, inclusive dentro do mesmo milissegundo (fração em rand_a).
create temporary table _ids (n int, id uuid);
do $$
begin
  for i in 1..20 loop
    insert into _ids values (i, private.uuid_generate_v7());
    -- 0,5 ms: vários IDs no mesmo milissegundo, nunca no mesmo microssegundo.
    perform pg_sleep(0.0005);
  end loop;
end;
$$;

select results_eq(
  'select n from _ids order by id',
  'select n from _ids order by n',
  'IDs gerados em sequência ordenam na ordem de geração'
);

-- Catálogo usa o gerador como DEFAULT.
insert into public.genres (slug, name) values ('sonda-uuid', 'Sonda UUID');
select ok(
  private.uuid_is_v7((select id from public.genres where slug = 'sonda-uuid')),
  'DEFAULT de id no catálogo gera v7'
);

-- ID enviado que não é v7 é rejeitado.
select throws_ok(
  $$ insert into public.genres (id, slug, name) values (gen_random_uuid(), 'sonda-v4', 'Sonda v4') $$,
  '23514',
  null,
  'id v4 enviado é rejeitado pelo CHECK'
);
select lives_ok(
  $$ insert into public.genres (id, slug, name) values ('017f22e2-79b0-7cc3-98c4-dc0c0c07398f', 'sonda-v7', 'Sonda v7') $$,
  'id v7 enviado é aceito'
);

select * from finish();

rollback;
