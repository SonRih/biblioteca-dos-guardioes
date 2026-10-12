-- Triggers das colunas padrão [S] e dos eventos imutáveis [E] (doc 04 §2.2/§2.3).
--
-- As tabelas reais [S]/[E] entram na Etapa 1B; aqui os triggers são exercitados
-- em sondas criadas na transação (descartadas no rollback).

begin;

select plan(19);

create table public._sonda_pai (id uuid primary key);

create table public._sonda_s (
  id uuid primary key,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null default 0,
  note text
);
create trigger _sonda_s_sync before insert or update on public._sonda_s
  for each row execute function private.tg_sync_columns();

create table public._sonda_e (
  id uuid primary key,
  user_id uuid not null,
  pai_id uuid not null references public._sonda_pai (id) on delete cascade,
  created_at timestamptz not null default now(),
  server_seq bigint not null default 0,
  note text
);
create trigger _sonda_e_insert before insert on public._sonda_e
  for each row execute function private.tg_event_insert();
create trigger _sonda_e_immutable before update or delete on public._sonda_e
  for each row execute function private.tg_event_immutable();

-- Valores enviados pelo cliente que o servidor deve ignorar usam 2001-01-01.

-- [S] INSERT ------------------------------------------------------------------

select throws_ok(
  $$ insert into public._sonda_s (id, user_id) values (gen_random_uuid(), gen_random_uuid()) $$,
  '23514',
  null,
  '[S] rejeita id que não é v7'
);

insert into public._sonda_s (id, user_id, created_at, updated_at, client_created_at, row_version, server_seq)
values (
  '017f22e2-79b0-7cc3-98c4-dc0c0c07398f',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '2001-01-01 00:00:00+00', '2001-01-01 00:00:00+00', '2001-01-01 00:00:00+00', 99, -1
);

select is((select created_at from public._sonda_s), now(), '[S] created_at é do servidor');
select is((select updated_at from public._sonda_s), now(), '[S] updated_at é do servidor');
select is((select client_created_at from public._sonda_s), '2001-01-01 00:00:00+00'::timestamptz, '[S] client_created_at é preservado');
select is((select row_version from public._sonda_s), 1, '[S] row_version começa em 1');
select ok((select server_seq from public._sonda_s) > 0, '[S] server_seq vem da sync_seq');

create temporary table _seq as select server_seq as s1 from public._sonda_s;

-- [S] UPDATE ------------------------------------------------------------------

update public._sonda_s set note = 'editado', created_at = '2001-01-01 00:00:00+00', row_version = 50, server_seq = 1;

select is((select row_version from public._sonda_s), 2, '[S] UPDATE incrementa row_version');
select ok((select server_seq from public._sonda_s) > (select s1 from _seq), '[S] UPDATE avança server_seq');
select is((select created_at from public._sonda_s), now(), '[S] UPDATE preserva created_at');

select throws_ok(
  $$ update public._sonda_s set id = '017f22e2-79b0-7cc3-98c4-dc0c0c073990' $$,
  'P0001',
  null,
  '[S] id é imutável'
);
select throws_ok(
  $$ update public._sonda_s set user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' $$,
  'P0001',
  null,
  '[S] user_id é imutável'
);

-- [E] -------------------------------------------------------------------------

insert into public._sonda_pai values ('017f22e2-79b0-7cc3-98c4-dc0c0c0739a0');

select throws_ok(
  $$ insert into public._sonda_e (id, user_id, pai_id)
     values (gen_random_uuid(), gen_random_uuid(), '017f22e2-79b0-7cc3-98c4-dc0c0c0739a0') $$,
  '23514',
  null,
  '[E] rejeita id que não é v7'
);

insert into public._sonda_e (id, user_id, pai_id, created_at, server_seq)
values (
  '017f22e2-79b0-7cc3-98c4-dc0c0c0739b0',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '017f22e2-79b0-7cc3-98c4-dc0c0c0739a0',
  '2001-01-01 00:00:00+00', -1
);

select is((select created_at from public._sonda_e), now(), '[E] created_at é do servidor');
select ok(
  (select server_seq from public._sonda_e) > (select server_seq from public._sonda_s),
  '[E] server_seq vem da mesma sequência global'
);

select throws_ok(
  $$ update public._sonda_e set note = 'x' $$,
  'P0001',
  null,
  '[E] UPDATE é proibido'
);
select throws_ok(
  $$ delete from public._sonda_e $$,
  'P0001',
  null,
  '[E] DELETE direto é proibido (mesmo para o dono do banco)'
);
select is((select count(*) from public._sonda_e), 1::bigint, '[E] evento continua lá');

-- Remoção só por cascata do pai (expurgo/exclusão de conta).
select lives_ok(
  $$ delete from public._sonda_pai $$,
  '[E] cascata do pai remove o evento'
);
select is((select count(*) from public._sonda_e), 0::bigint, '[E] evento removido pela cascata');

select * from finish();

rollback;
