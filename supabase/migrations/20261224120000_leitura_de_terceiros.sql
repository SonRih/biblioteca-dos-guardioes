-- Leitura de terceiros (auditoria de 24/12/2026, ADR-089).
--
-- 1. wishlist_items deixa de ser legível por terceiros: a linha inteira (preço pago, faixa aceita,
--    anotação) saía para quem consultasse a API direto, embora a tela nunca pedisse esses campos.
--    O perfil público passa a ler public_wishlist, que só devolve título, capa e data.
-- 2. A anotação da sessão sai de game_sessions (legível junto com o jogo) para uma tabela só do
--    dono, como as observações da conclusão (ADR-055).
-- 3. Índices de FK que faltavam (exclusão em cascata sem varrer a tabela).

-- 1. Wishlist -------------------------------------------------------------------------------------

drop policy wishlist_items_select on public.wishlist_items;
create policy wishlist_items_select_own on public.wishlist_items
  for select to authenticated using (user_id = (select auth.uid()));
revoke select on table public.wishlist_items from anon;

create function public.public_wishlist(p_user_id uuid)
returns table (
  id uuid,
  title text,
  cover_url text,
  first_release_on date,
  first_release_precision public.date_precision
)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, g.title, g.cover_url, g.first_release_on, g.first_release_precision
  from public.wishlist_items w
  join public.games g on g.id = w.game_id
  where w.user_id = p_user_id
    and w.deleted_at is null
    and w.converted_at is null
    -- Jogo manual é do dono: terceiros não o veem pela wishlist.
    and (g.owner_user_id is null or g.owner_user_id = (select auth.uid()))
    and private.can_view(
      w.user_id,
      private.effective_visibility(w.visibility, private.wishlist_visibility(w.user_id)),
      (select auth.uid())
    )
  order by w.created_at desc
  limit 24;
$$;

comment on function public.public_wishlist(uuid) is
  'Wishlist no perfil público (ADR-089): só título, capa e data do que a visibilidade libera. '
  'Preços, faixa aceita, valor pago e anotação nunca saem daqui.';

revoke execute on function public.public_wishlist(uuid) from public;
grant execute on function public.public_wishlist(uuid) to anon, authenticated;

-- 2. Anotação da sessão ---------------------------------------------------------------------------

create table public.game_session_notes (
  session_id uuid primary key
    references public.game_sessions (id) on delete cascade deferrable initially deferred,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  updated_at timestamptz not null default now(),
  constraint game_session_notes_body_length check (char_length(body) between 1 and 1000)
);

comment on table public.game_session_notes is
  'Anotação da sessão (ADR-089). Só o dono lê. Escrita pela porta de sempre: game_sessions.note, que '
  'um gatilho esvazia e guarda aqui. Acompanha a sessão na lixeira e no expurgo (CASCADE).';

create index game_session_notes_user_id_idx on public.game_session_notes (user_id);

alter table public.game_session_notes enable row level security;
revoke all on table public.game_session_notes from anon, authenticated;
grant select on table public.game_session_notes to authenticated;
create policy game_session_notes_select_own on public.game_session_notes
  for select to authenticated using (user_id = (select auth.uid()));

insert into public.game_session_notes (session_id, user_id, body)
select s.id, s.user_id, pg_catalog.btrim(s.note)
from public.game_sessions s
where pg_catalog.btrim(coalesce(s.note, '')) <> '';

-- A FK adiada deixa conferências pendentes, que impedem o ALTER TABLE abaixo.
set constraints all immediate;

-- Só esvazia a coluna: não é edição do usuário, então a versão de sync não anda.
alter table public.game_sessions disable trigger user;
update public.game_sessions set note = null where note is not null;
alter table public.game_sessions enable trigger user;

create function private.tg_game_sessions_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_body text := pg_catalog.btrim(coalesce(new.note, ''));
begin
  -- O texto nunca fica em game_sessions. O limite é conferido aqui, com o erro de sempre.
  if char_length(v_body) > 1000 then
    raise exception 'anotação com mais de 1000 caracteres' using errcode = '23514';
  end if;
  new.note := null;

  if tg_op = 'INSERT' then
    -- Id repetido: o INSERT vai falhar ou ser ignorado; a anotação de quem já existe não muda.
    if v_body = '' or exists (select 1 from public.game_sessions s where s.id = new.id) then
      return new;
    end if;
  elsif v_body = '' then
    delete from public.game_session_notes n where n.session_id = new.id and n.user_id = new.user_id;
    return new;
  end if;

  insert into public.game_session_notes (session_id, user_id, body)
  values (new.id, new.user_id, v_body)
  on conflict (session_id) do update
    set body = excluded.body, updated_at = pg_catalog.now()
    where public.game_session_notes.user_id = excluded.user_id;
  return new;
end;
$$;
revoke execute on function private.tg_game_sessions_note() from public;

-- "zz": depois dos gatilhos que preenchem user_id e a data local (ordem alfabética).
create trigger game_sessions_zz_note before insert or update of note on public.game_sessions
  for each row execute function private.tg_game_sessions_note();

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('game_session_notes', 'user_id', true,
    'CASCADE de profiles e da sessão; sem lixeira própria: acompanha a sessão e sai no expurgo dela');

-- 3. Índices de FK --------------------------------------------------------------------------------

create index user_game_platforms_user_game_id_idx on public.user_game_platforms (user_game_id);
create index external_library_entries_user_id_idx on public.external_library_entries (user_id);
create index integration_credentials_user_id_idx on public.integration_credentials (user_id);
