-- Fase 1 / Etapa 1A — catálogo (doc 04 §4, ADR-011).
--
-- Tabelas: platforms, genres, games, game_external_refs, game_relations,
-- game_genres, game_platforms. Seed de plataformas e gêneros (taxonomia do IGDB).
--
-- Escrita no catálogo: apenas service role (curadoria por RPC entra em fase
-- futura). Exceção: o usuário cria e edita os próprios jogos manuais
-- (owner_user_id = ele) e define gêneros/plataformas deles.

-- ---------------------------------------------------------------------------
-- Dimensões
-- ---------------------------------------------------------------------------

create table public.platforms (
  id uuid primary key default private.uuid_generate_v7(),
  slug text not null,
  name text not null,
  kind public.platform_kind not null,
  parent_id uuid references public.platforms (id) on delete restrict,
  igdb_id integer,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  constraint platforms_id_v7 check (private.uuid_is_v7(id)),
  constraint platforms_slug_key unique (slug),
  constraint platforms_igdb_id_key unique (igdb_id),
  constraint platforms_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  constraint platforms_name_length check (char_length(btrim(name)) between 1 and 100),
  constraint platforms_parent_not_self check (parent_id <> id),
  constraint platforms_igdb_id_positive check (igdb_id > 0)
);

create index platforms_parent_id_idx on public.platforms (parent_id);

create table public.genres (
  id uuid primary key default private.uuid_generate_v7(),
  slug text not null,
  name text not null,
  igdb_id integer,
  created_at timestamptz not null default now(),
  constraint genres_id_v7 check (private.uuid_is_v7(id)),
  constraint genres_slug_key unique (slug),
  constraint genres_igdb_id_key unique (igdb_id),
  constraint genres_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  constraint genres_name_length check (char_length(btrim(name)) between 1 and 100),
  constraint genres_igdb_id_positive check (igdb_id > 0)
);

-- ---------------------------------------------------------------------------
-- games — catálogo (owner_user_id nulo) e jogos manuais (owner_user_id preenchido).
-- ---------------------------------------------------------------------------

create table public.games (
  id uuid primary key default private.uuid_generate_v7(),
  owner_user_id uuid references public.profiles (id) on delete cascade,
  title text not null,
  normalized_title text not null generated always as (private.normalize_title(title)) stored,
  first_release_on date,
  first_release_precision public.date_precision not null default 'UNKNOWN',
  summary text,
  cover_url text,
  banner_url text,
  tracking_hint public.tracking_mode,
  merged_into_game_id uuid references public.games (id) on delete restrict,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint games_id_v7 check (private.uuid_is_v7(id)),
  constraint games_title_length check (char_length(btrim(title)) between 1 and 300),
  constraint games_first_release_partial_date check (
    private.is_valid_partial_date(first_release_on, first_release_precision)
  ),
  constraint games_summary_length check (char_length(summary) <= 5000),
  constraint games_cover_url_https check (cover_url ~ '^https://' and char_length(cover_url) <= 2048),
  constraint games_banner_url_https check (banner_url ~ '^https://' and char_length(banner_url) <= 2048),
  constraint games_merged_not_self check (merged_into_game_id <> id)
);

comment on table public.games is
  'Catálogo (owner_user_id nulo) e jogos manuais do usuário (ADR-011).';

create index games_normalized_title_trgm_idx on public.games using gin (normalized_title extensions.gin_trgm_ops);
create index games_owner_user_id_idx on public.games (owner_user_id);
create index games_merged_into_game_id_idx on public.games (merged_into_game_id);
create index games_created_by_idx on public.games (created_by);

-- Escopo é identidade: um jogo não migra entre catálogo e manual (refs externas
-- e RLS dependem disso). A promoção de manual para catálogo é a fusão (ADR-011).
create function private.tg_games_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id or new.owner_user_id is distinct from old.owner_user_id then
    raise exception 'id e owner_user_id de games são imutáveis' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger games_guard
  before update on public.games
  for each row execute function private.tg_games_guard();

create trigger games_touch_timestamps
  before insert or update on public.games
  for each row execute function private.tg_touch_timestamps();

-- ---------------------------------------------------------------------------
-- Referências externas — não são identidade; só jogos de catálogo.
-- ---------------------------------------------------------------------------

create table public.game_external_refs (
  id uuid primary key default private.uuid_generate_v7(),
  game_id uuid not null references public.games (id) on delete cascade,
  source public.external_source not null,
  external_id text not null,
  url text,
  created_at timestamptz not null default now(),
  constraint game_external_refs_id_v7 check (private.uuid_is_v7(id)),
  constraint game_external_refs_source_external_id_key unique (source, external_id),
  constraint game_external_refs_external_id_length check (char_length(btrim(external_id)) between 1 and 200),
  constraint game_external_refs_url_https check (url ~ '^https://' and char_length(url) <= 2048)
);

create index game_external_refs_game_id_idx on public.game_external_refs (game_id);

create function private.tg_game_external_refs_catalog_only()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.games g where g.id = new.game_id and g.owner_user_id is not null) then
    raise exception 'referências externas só existem para jogos de catálogo' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger game_external_refs_catalog_only
  before insert or update of game_id on public.game_external_refs
  for each row execute function private.tg_game_external_refs_catalog_only();

-- Nenhuma função interna executável por PUBLIC (ADR-030).
revoke execute on all functions in schema private from public;

-- ---------------------------------------------------------------------------
-- Relações (edições, versões) — não são duplicatas (ADR-011 item 3).
-- ---------------------------------------------------------------------------

create table public.game_relations (
  from_game_id uuid not null references public.games (id) on delete cascade,
  to_game_id uuid not null references public.games (id) on delete cascade,
  relation_type public.game_relation_type not null,
  created_at timestamptz not null default now(),
  primary key (from_game_id, to_game_id, relation_type),
  constraint game_relations_not_self check (from_game_id <> to_game_id)
);

create index game_relations_to_game_id_idx on public.game_relations (to_game_id);

-- ---------------------------------------------------------------------------
-- Gêneros e plataformas do jogo.
-- ---------------------------------------------------------------------------

create table public.game_genres (
  game_id uuid not null references public.games (id) on delete cascade,
  genre_id uuid not null references public.genres (id) on delete restrict,
  is_primary boolean not null default false,
  primary key (game_id, genre_id)
);

create unique index game_genres_one_primary_idx on public.game_genres (game_id) where is_primary;
create index game_genres_genre_id_idx on public.game_genres (genre_id);

create table public.game_platforms (
  game_id uuid not null references public.games (id) on delete cascade,
  platform_id uuid not null references public.platforms (id) on delete restrict,
  primary key (game_id, platform_id)
);

create index game_platforms_platform_id_idx on public.game_platforms (platform_id);

-- ---------------------------------------------------------------------------
-- Seed (dados de referência, iguais em todos os ambientes).
-- ---------------------------------------------------------------------------

insert into public.platforms (slug, name, kind, sort_order) values
  ('steam', 'Steam', 'PC_STORE', 1),
  ('epic', 'Epic Games Store', 'PC_STORE', 2),
  ('gog', 'GOG', 'PC_STORE', 3),
  ('playstation', 'PlayStation', 'CONSOLE', 4),
  ('xbox', 'Xbox', 'CONSOLE', 5),
  ('nintendo', 'Nintendo', 'CONSOLE', 6),
  ('other', 'Outra', 'OTHER', 7);

-- Gêneros do IGDB (slug e id do IGDB; nome em pt-BR).
insert into public.genres (slug, name, igdb_id) values
  ('point-and-click', 'Point-and-click', 2),
  ('fighting', 'Luta', 4),
  ('shooter', 'Tiro', 5),
  ('music', 'Música', 7),
  ('platform', 'Plataforma', 8),
  ('puzzle', 'Quebra-cabeça', 9),
  ('racing', 'Corrida', 10),
  ('real-time-strategy-rts', 'Estratégia em tempo real (RTS)', 11),
  ('role-playing-rpg', 'RPG', 12),
  ('simulator', 'Simulação', 13),
  ('sport', 'Esporte', 14),
  ('strategy', 'Estratégia', 15),
  ('turn-based-strategy-tbs', 'Estratégia por turnos (TBS)', 16),
  ('tactical', 'Tático', 24),
  ('hack-and-slash-beat-em-up', 'Hack and slash / Beat ''em up', 25),
  ('quiz-trivia', 'Quiz / Trivia', 26),
  ('pinball', 'Pinball', 30),
  ('adventure', 'Aventura', 31),
  ('indie', 'Indie', 32),
  ('arcade', 'Arcade', 33),
  ('visual-novel', 'Visual novel', 34),
  ('card-and-board-game', 'Cartas e tabuleiro', 35),
  ('moba', 'MOBA', 36);

-- ---------------------------------------------------------------------------
-- RLS e grants.
-- ---------------------------------------------------------------------------

alter table public.platforms enable row level security;
alter table public.genres enable row level security;
alter table public.games enable row level security;
alter table public.game_external_refs enable row level security;
alter table public.game_relations enable row level security;
alter table public.game_genres enable row level security;
alter table public.game_platforms enable row level security;

revoke all on table
  public.platforms,
  public.genres,
  public.games,
  public.game_external_refs,
  public.game_relations,
  public.game_genres,
  public.game_platforms
from anon, authenticated;

-- Dimensões e referências: leitura pública.
grant select on table public.platforms, public.genres, public.game_external_refs to anon, authenticated;

create policy platforms_select_all on public.platforms
  for select to anon, authenticated
  using (true);

create policy genres_select_all on public.genres
  for select to anon, authenticated
  using (true);

-- Refs só existem para catálogo (trigger), que é público.
create policy game_external_refs_select_all on public.game_external_refs
  for select to anon, authenticated
  using (true);

-- games: catálogo para todos; manual só para o dono. A Etapa 1B estende a
-- leitura do manual a quem puder ver um user_game que o referencia (doc 04 §4).
grant select on table public.games to anon, authenticated;
grant insert (
  id,
  owner_user_id,
  title,
  first_release_on,
  first_release_precision,
  summary,
  cover_url,
  banner_url,
  tracking_hint
) on table public.games to authenticated;
grant update (
  title,
  first_release_on,
  first_release_precision,
  summary,
  cover_url,
  banner_url,
  tracking_hint
) on table public.games to authenticated;

create policy games_select_catalog on public.games
  for select to anon, authenticated
  using (owner_user_id is null);

create policy games_select_own_manual on public.games
  for select to authenticated
  using (owner_user_id = (select auth.uid()));

create policy games_insert_own_manual on public.games
  for insert to authenticated
  with check (owner_user_id = (select auth.uid()));

create policy games_update_own_manual on public.games
  for update to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));

-- Relações, gêneros e plataformas: visíveis quando o jogo é visível (a subconsulta
-- aplica a RLS de games a quem consulta).
grant select on table public.game_relations, public.game_genres, public.game_platforms to anon, authenticated;

create policy game_relations_select_visible on public.game_relations
  for select to anon, authenticated
  using (
    exists (select 1 from public.games g where g.id = from_game_id)
    and exists (select 1 from public.games g where g.id = to_game_id)
  );

create policy game_genres_select_visible on public.game_genres
  for select to anon, authenticated
  using (exists (select 1 from public.games g where g.id = game_id));

create policy game_platforms_select_visible on public.game_platforms
  for select to anon, authenticated
  using (exists (select 1 from public.games g where g.id = game_id));

-- O dono de um jogo manual define os gêneros e plataformas dele.
grant insert (game_id, genre_id, is_primary), delete on table public.game_genres to authenticated;
grant update (is_primary) on table public.game_genres to authenticated;
grant insert (game_id, platform_id), delete on table public.game_platforms to authenticated;

create policy game_genres_write_own_manual on public.game_genres
  for all to authenticated
  using (
    exists (select 1 from public.games g where g.id = game_id and g.owner_user_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.games g where g.id = game_id and g.owner_user_id = (select auth.uid()))
  );

create policy game_platforms_write_own_manual on public.game_platforms
  for all to authenticated
  using (
    exists (select 1 from public.games g where g.id = game_id and g.owner_user_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.games g where g.id = game_id and g.owner_user_id = (select auth.uid()))
  );
