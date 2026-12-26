-- ADR-102: cartas novas num envelope e até três cartas no perfil.
--
-- A carta em si continua derivada das conclusões (ADR-093). Aqui ficam só duas escolhas da pessoa: até
-- quando ela já viu cada carta (privado) e quais cartas mostra no perfil.

create table public.card_views (
  user_id uuid not null references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (user_id, user_game_id)
);
comment on table public.card_views is
  'Quando a pessoa abriu cada carta (ADR-102). Conclusão registrada depois disso vira envelope. Privado.';
create index card_views_user_game_id_idx on public.card_views (user_game_id);

create table public.card_showcase (
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot smallint not null,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, slot),
  constraint card_showcase_slot check (slot between 1 and 3),
  constraint card_showcase_unique unique (user_id, user_game_id)
);
comment on table public.card_showcase is
  'Até três cartas no perfil (ADR-102). Outras pessoas leem só por public_card_showcase, que confere a visibilidade.';
create index card_showcase_user_game_id_idx on public.card_showcase (user_game_id);

alter table public.card_views enable row level security;
alter table public.card_showcase enable row level security;
revoke all on table public.card_views, public.card_showcase from anon, authenticated;
grant select on table public.card_views, public.card_showcase to authenticated;
grant all on table public.card_views, public.card_showcase to service_role;
create policy card_views_select_own on public.card_views
  for select to authenticated using (user_id = (select auth.uid()));
create policy card_showcase_select_own on public.card_showcase
  for select to authenticated using (user_id = (select auth.uid()));

-- O que o app precisa para montar os envelopes. `since`: o que foi registrado antes das cartas em
-- envelope conta como já visto.
create function public.my_card_state()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'since', '2026-12-26T12:00:00Z'::timestamptz,
    'seen', coalesce((
      select jsonb_agg(jsonb_build_object('user_game_id', v.user_game_id, 'seen_at', v.seen_at))
      from public.card_views v where v.user_id = (select auth.uid())
    ), '[]'::jsonb),
    'showcase', coalesce((
      select jsonb_agg(s.user_game_id order by s.slot)
      from public.card_showcase s where s.user_id = (select auth.uid())
    ), '[]'::jsonb)
  );
$$;

-- Marca cartas como abertas. O horário é do servidor.
create function public.mark_cards_seen(p_user_game_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if coalesce(cardinality(p_user_game_ids), 0) > 2000 then
    raise exception 'cartas demais de uma vez' using errcode = '22023';
  end if;
  insert into public.card_views (user_id, user_game_id, seen_at)
  select v_uid, ug.id, now()
  from public.user_games ug
  where ug.user_id = v_uid and ug.deleted_at is null and ug.id = any (p_user_game_ids)
  on conflict (user_id, user_game_id) do update set seen_at = excluded.seen_at;
end;
$$;

-- As cartas do perfil, inteiras e na ordem: até três jogos zerados da própria pessoa.
create function public.set_card_showcase(p_user_game_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_ids uuid[] := coalesce(p_user_game_ids, '{}');
begin
  if cardinality(v_ids) > 3 then
    raise exception 'o perfil mostra no máximo 3 cartas' using errcode = '22023';
  end if;
  if cardinality(v_ids) <> (select count(distinct x) from unnest(v_ids) x) then
    raise exception 'carta repetida' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(v_ids) x
    where not exists (
      select 1 from public.user_games ug
      join public.game_completions c on c.user_game_id = ug.id and c.deleted_at is null
      where ug.id = x and ug.user_id = v_uid and ug.deleted_at is null
    )
  ) then
    raise exception 'carta não encontrada' using errcode = '42501';
  end if;
  delete from public.card_showcase where user_id = v_uid;
  insert into public.card_showcase (user_id, slot, user_game_id)
  select v_uid, o.ord::smallint, o.id from unnest(v_ids) with ordinality as o (id, ord);
end;
$$;

-- As cartas que quem olha pode ver: jogo e conclusão passam pela cadeia de visibilidade (jogo, biblioteca,
-- conclusão), e só entram as conclusões visíveis. A nota do jogo vai junto porque faz parte da carta que a
-- pessoa escolheu mostrar; tempo exato, plataforma, anotações e com quem jogou não vão.
create function public.public_card_showcase(p_user_id uuid, p_as text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_level integer := private.reader_level(p_user_id, p_as);
  v_lib public.visibility := private.library_visibility(p_user_id);
begin
  if not private.level_sees(v_lib, v_level) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_game_id', ug.id, 'title', g.title, 'cover_url', g.cover_url,
      'rating', ug.rating, 'masterpiece', ug.masterpiece,
      'completions', c.items
    ) order by s.slot)
    from public.card_showcase s
    join public.user_games ug on ug.id = s.user_game_id and ug.deleted_at is null
    join public.games g on g.id = ug.game_id
    cross join lateral (
      select jsonb_agg(jsonb_build_object('id', x.id, 'completed_on', x.completed_on,
        'date_precision', x.date_precision, 'kind', x.kind, 'mode', x.mode, 'created_at', x.created_at)) as items
      from public.game_completions x
      where x.user_game_id = ug.id and x.deleted_at is null
        and private.level_sees(private.effective_visibility(x.visibility, ug.visibility, v_lib), v_level)
    ) c
    where s.user_id = p_user_id and c.items is not null
      and private.level_sees(private.effective_visibility(ug.visibility, v_lib), v_level)
  ), '[]'::jsonb);
end;
$$;

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('card_views', 'user_id', true, 'CASCADE de profiles e do jogo'),
  ('card_showcase', 'user_id', true, 'CASCADE de profiles e do jogo');

revoke all on function public.my_card_state(), public.mark_cards_seen(uuid[]), public.set_card_showcase(uuid[])
  from public, anon;
revoke all on function public.public_card_showcase(uuid, text) from public;
grant execute on function public.my_card_state(), public.mark_cards_seen(uuid[]), public.set_card_showcase(uuid[])
  to authenticated, service_role;
grant execute on function public.public_card_showcase(uuid, text) to anon, authenticated, service_role;
