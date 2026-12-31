# 04 — Modelo de Dados

> Contrato do schema da Biblioteca dos Guardiões. Baseado nas ADR-011 a ADR-038.
> Mudanças estruturais exigem ADR (ADR-010). Cada tabela indica a **fase** em que é criada (ADR-033).
> Tipos e nomes são normativos; tamanhos máximos de texto são valores iniciais e podem ser ajustados por migration.

---

## 1. Princípios

1. **Global × pessoal.** Catálogo (`games`, `platforms`, `genres`…) é separado dos dados do usuário.
2. **`user_id` direto em toda tabela pessoal**, mesmo quando derivável por join, para RLS simples e barata. A coerência com o pai é garantida por constraint/trigger.
3. **Jornada ancorada em `user_game_id`**, nunca em `game_id` (ADR-027). Fusões de jogos não movem histórico.
4. **Histórico em eventos**; estado atual em agregados mutáveis (ADR-012, ADR-013).
5. **Data do fato ≠ data do registro**: toda tabela de evento tem a coluna do fato com precisão, separada de `created_at` (ADR-031).
6. **Tabelas legíveis por terceiros não têm colunas privadas** (ADR-018). Dado privado vai para tabela própria do dono.
7. **Nada de tabela para resolver tela.** Estatísticas são derivadas (doc 18).
8. Enums são extensíveis apenas por migration.

---

## 2. Convenções

### 2.1 Nomes

- Tabelas `snake_case` no plural; colunas `snake_case`; enums `snake_case` com valores em `UPPER_CASE`.
- Datas do fato: `*_on date` + `*_precision date_precision`. Instantes: `*_at timestamptz`.
- **Schemas (ADR-038):** tabelas, enums e RPCs de domínio em `public`; funções internas (triggers, UUID v7, validadores, `can_view`, `are_friends`, `has_role`, `profile_visibility`) e a sequência `sync_seq` em `private`, fora da API. Nenhuma função é executável por `PUBLIC`.
- **Grants explícitos (ADR-038):** toda tabela começa com `revoke all from anon, authenticated` e recebe só o necessário, por coluna onde há escrita. O teste `002_grants` guarda o retrato exato.
- IDs com UUID v7 têm `CHECK (private.uuid_is_v7(id))`; tabelas [S]/[E] também validam no trigger.

### 2.2 Colunas padrão de sincronização — marcadas **[S]**

Toda tabela pessoal mutável e sincronizável possui:

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | `uuid` PK | UUID v7; pode ser gerado no cliente; servidor valida versão (ADR-020) |
| `user_id` | `uuid` NOT NULL | → `profiles(id)` **ON DELETE CASCADE** |
| `created_at` | `timestamptz` NOT NULL | `now()` do servidor; cliente não define |
| `updated_at` | `timestamptz` NOT NULL | trigger |
| `client_created_at` | `timestamptz` NULL | informativo |
| `row_version` | `integer` NOT NULL default 1 | trigger incrementa a cada UPDATE |
| `server_seq` | `bigint` NOT NULL | sequência global `sync_seq`, atribuída por trigger em INSERT/UPDATE (pull incremental) |
| `deleted_at` | `timestamptz` NULL | lixeira (30 dias), depois expurgo físico (ADR-019) |
| `deleted_batch_id` | `uuid` NULL | agrupa exclusões propagadas para desfazer em conjunto |
| `origin` | `data_origin` NOT NULL default `MANUAL` | proveniência |

**Geração de UUID v7 no servidor (ADR-020):** todos os ambientes usam **PostgreSQL 17** por enquanto, que não tem `uuidv7()` nativo. A Fase 1 cria uma **função própria de UUID v7 em migration** (usada como `DEFAULT` de `id` em catálogo e registros de sistema) e a validação de versão dos IDs recebidos do cliente, ambas cobertas por pgTAP.

### 2.3 Eventos imutáveis — marcados **[E]**

Possuem `id`, `user_id`, `created_at`, `server_seq`, `origin`. O cliente não tem UPDATE nem DELETE; são removidos apenas por cascata (expurgo ou exclusão de conta).

### 2.4 Datas parciais

`*_precision` ∈ `DAY | MONTH | YEAR | UNKNOWN`:

- `UNKNOWN` ⇔ data NULL (CHECK);
- `MONTH` armazena o dia 1 do mês; `YEAR` armazena 1º de janeiro (CHECK de normalização).

---

## 3. Enums

| Enum | Valores | ADR |
|---|---|---|
| `visibility` | `PRIVATE`, `FRIENDS`, `PUBLIC` | 018 |
| `data_origin` | `MANUAL`, `IMPORT`, `SUGGESTION_ACCEPTED`, `SYSTEM` | 017 |
| `date_precision` | `DAY`, `MONTH`, `YEAR`, `UNKNOWN` | 013 |
| `user_game_status` | `BACKLOG`, `PLAYING`, `ON_HOLD`, `DROPPED`, `COMPLETED` | 012 |
| `hold_reason` | `WAITING_GROUP`, `WAITING_CONTENT`, `TAKING_BREAK`, `OTHER` | 012 |
| `tracking_mode` | `STORY`, `OPEN_ENDED` | 015 |
| `completion_kind` | `MAIN`, `MAIN_PLUS_EXTRAS`, `FULL`, `CHALLENGE`, `OTHER` | 013 |
| `play_mode` | `SOLO`, `COOP_LOCAL`, `COOP_ONLINE` | 013 |
| `participant_kind` | `USER`, `GUEST`, `REMOVED` | 014 |
| `participant_status` | `PENDING`, `ACCEPTED`, `DECLINED` | 014 |
| `moment_type` | `MOMENT`, `MILESTONE`, `FUNNY`, `OTHER` | 015 |
| `playtime_source` | `MANUAL`, `STEAM`, `GOG`, `EPIC`, `PLAYNITE`, `OTHER` | 016 |
| `session_source` | `MANUAL`, `IMPORT` | 016 |
| `external_source` | `IGDB`, `STEAM`, `GOG`, `EPIC`, `PLAYNITE`, `OTHER` | 011 |
| `game_relation_type` | `REMAKE_OF`, `REMASTER_OF`, `PORT_OF`, `EDITION_OF`, `SEQUEL_OF` | 011 |
| `platform_kind` | `PC_STORE`, `CONSOLE`, `MOBILE`, `OTHER` | 011 |
| `app_role` | `CURATOR`, `ADMIN` | 030 |
| `data_request_type` | `EXPORT`, `DELETE_ACCOUNT` | 019 |
| `data_request_status` | `PENDING`, `PROCESSING`, `DONE`, `FAILED` | 019 |
| `achievement_tier` | `BRONZE`, `SILVER`, `GOLD` | 028 |
| `reward_type` | `TITLE`, `AVATAR_BORDER`, `BADGE`, `PROFILE_BANNER`, `CHARACTER_SKIN`, `CHARACTER_AURA`, `ROOM_DECOR`, `KEEPSAKE`, `CHARACTER_PET`, `CHARACTER_STAND` | 028, 13A, 094, 095, 097, 125 |
| `friendship_status` | `PENDING`, `ACCEPTED`, `DECLINED`, `BLOCKED` | 035 |
| `activity_type` | `COMPLETION`, `REPLAY_COMPLETION`, `PLATFORM_ACHIEVEMENT`, `LEVEL_UP`, `GAME_ACHIEVEMENTS_DAILY`, `GAME_STARTED`, `GAME_ADDED`, `MOMENT`, `CAPTURE` | 035 |
| `reaction_kind` | `LIKE` | 035 |
| `integration_status` | `CONNECTED`, `ERROR`, `DISCONNECTED` | 017 |
| `suggestion_kind` | `ADD_GAME`, `LINK_GAME`, `MARK_COMPLETED`, `OTHER` | 017 |
| `suggestion_status` | `PENDING`, `ACCEPTED`, `DISMISSED` | 017 |

---

## 4. Fase 1 — Catálogo (dados globais)

Escrita: apenas service role (Edge) ou `CURATOR` via RPC; exceção para jogos manuais (abaixo). Leitura: `anon` e `authenticated`, exceto jogos manuais.

### `platforms`

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid PK | |
| `slug` | text UNIQUE NOT NULL | |
| `name` | text NOT NULL | |
| `kind` | `platform_kind` NOT NULL | |
| `parent_id` | uuid NULL | → `platforms` **RESTRICT** (ex.: PS5 → PlayStation) |
| `igdb_id` | int UNIQUE NULL | mapeamento de dimensão, não identidade |
| `sort_order` | smallint | |
| `owner_user_id` | uuid NULL | → `profiles` **CASCADE**. Preenchida só nas plataformas personalizadas do usuário (ADR-067); catálogo = NULL |
| `normalized_name` | text NULL | nome sem acento/caixa das personalizadas; `UNIQUE(owner_user_id, normalized_name)` |
| `created_at` | timestamptz | |

Plataformas personalizadas: raízes (sem `parent_id` e sem `igdb_id`), até 50 por usuário, legíveis só pelo dono; criação e renomeação pelas RPCs `create_custom_platform` e `rename_custom_platform` (ADR-067).

**Seed inicial:** Steam, Epic Games Store, GOG (`PC_STORE`); PlayStation, Xbox, Nintendo (`CONSOLE`); Outra (`OTHER`). Plataformas do IGDB entram como filhas das famílias.

### `genres`

`id` PK · `slug` UNIQUE · `name` · `igdb_id` int UNIQUE NULL · `created_at`. Taxonomia baseada no IGDB.

### `games`

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid PK | |
| `owner_user_id` | uuid NULL | NULL = catálogo; preenchido = jogo manual. → `profiles` **CASCADE** |
| `title` | text NOT NULL | 1–300 |
| `normalized_title` | text NOT NULL | gerado: minúsculas, sem acento e pontuação; índice trigram |
| `first_release_on` | date NULL | |
| `first_release_precision` | `date_precision` NOT NULL default `UNKNOWN` | |
| `summary` | text NULL | ≤ 5000 |
| `cover_url`, `banner_url` | text NULL | CHECK `https://`, ≤ 2048 |
| `tracking_hint` | `tracking_mode` NULL | sugestão (ADR-015) |
| `app_type` | text NOT NULL default `GAME` | `GAME`/`DEMO`/`PROGRAM`/`DLC`/`SOUNDTRACK`/`OTHER` (Fase 14A, ADR-069). Catálogo: vem da Steam (só `service_role`); jogo manual: marcado por "Importar como demo/programa". Demos e programas ficam fora do valor da biblioteca e do custo por hora |
| `merged_into_game_id` | uuid NULL | → `games` **RESTRICT**; CHECK ≠ `id` |
| `created_by` | uuid NULL | curador; → `profiles` **SET NULL** |
| `created_at`, `updated_at` | timestamptz | |

RLS: catálogo legível por todos; manual legível pelo dono e por quem puder ver um `user_game` que o referencia; usuário insere/edita apenas manual próprio (pode enviar o `id` v7, ADR-020) e não apaga jogos. `id` e `owner_user_id` são imutáveis (trigger): um jogo não migra entre catálogo e manual; a promoção é a fusão.

### `game_external_refs`

`id` PK · `game_id` → `games` **CASCADE** · `source external_source` · `external_id text` · `url text NULL` · `created_at`.
`UNIQUE(source, external_id)`. Somente jogos de catálogo (trigger).

### `game_relations`

`from_game_id` → `games` **CASCADE** · `to_game_id` → `games` **CASCADE** · `relation_type` · `created_at`.
PK `(from_game_id, to_game_id, relation_type)`; CHECK `from ≠ to`.

### `game_genres` / `game_platforms`

- `game_genres`: `game_id` → `games` **CASCADE**, `genre_id` → `genres` **RESTRICT**, `is_primary bool`. PK composta; no máximo um primário por jogo.
- `game_platforms`: `game_id` → **CASCADE**, `platform_id` → **RESTRICT**. PK composta.
- O dono de um jogo manual pode definir os gêneros e plataformas do próprio jogo.

---

## 5. Fase 1 — Conta

### `profiles`

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid PK | = `auth.users.id`; → `auth.users` **CASCADE** |
| `username` | citext UNIQUE NOT NULL | 3–30, `[a-z0-9_]` |
| `display_name` | text NOT NULL | ≤ 60 |
| `avatar_path` | text NULL | Storage `{user_id}/avatar/…` |
| `created_at`, `updated_at` | timestamptz | |

Sem e-mail (fica em `auth.users`) e **sem colunas privadas** (ADR-037): é só o cartão mínimo, visível a autenticados; anônimos só o veem com `profile_visibility = PUBLIC`. O dono edita `username`, `display_name` e `avatar_path`. A fase de Gamificação adiciona `equipped_title_reward_id` e `equipped_border_reward_id` → `rewards` **SET NULL**.

**Cadastro (ADR-037):** trigger em `auth.users` cria `profiles`, `profile_bios` e `user_settings`. `username`/`display_name` vêm de `raw_user_meta_data` quando válidos; senão, placeholder (`guardiao_` + 8 hex; `Guardião`). Nunca do e-mail nem do nome do provedor OAuth. Username indisponível não falha o cadastro.

### `profile_bios` (ADR-037)

| Coluna | Tipo | Regra |
|---|---|---|
| `user_id` | uuid PK | → `profiles` **CASCADE** |
| `bio` | text NULL | ≤ 500, texto puro |
| `created_at`, `updated_at` | timestamptz | |

Linha criada no cadastro. Leitura: dono ou `can_view(user_id, profile_visibility, viewer)`. O dono só edita `bio`.

### `user_settings` (somente o dono)

| Coluna | Tipo | Default |
|---|---|---|
| `user_id` | uuid PK → `profiles` **CASCADE** | |
| `timezone` | text NOT NULL (IANA, validado) | `America/Sao_Paulo` |
| `locale` | text NOT NULL (`ll` ou `ll-RR`) | `pt-BR` |
| `currency` | char(3) NOT NULL (`[A-Z]{3}`) | `BRL` |
| `profile_visibility` | `visibility` | `PRIVATE` |
| `library_visibility` | `visibility` | `PRIVATE` |
| `default_game_visibility` | `visibility` | `PRIVATE` |
| `import_visibility_prompt_dismissed_at` | `timestamptz` | nulo; quando o dono decidiu o aviso de importados privados (Fase 13.1A, ADR-068) |
| `default_completion_visibility` | `visibility` | `PRIVATE` |
| `default_moment_visibility` | `visibility` | `PRIVATE` |
| `default_capture_visibility` | `visibility` | `PRIVATE` |
| `stats_visibility` | `visibility` | `PRIVATE` |
| `achievements_visibility` | `visibility` | `PRIVATE` (usada a partir da Gamificação) |
| `wishlist_visibility` | `visibility` | `PRIVATE` (usada a partir da Coleção) |
| `character_look` | jsonb NULL | personagem do próprio jogador (ADR-092); escrita só por `set_character` |
| `onboarding_completed_at` | timestamptz NULL | |
| + `updated_at`, `row_version`, `server_seq` | | |

O onboarding pré-seleciona `FRIENDS` para biblioteca, jogos, conclusões e medalhas; só grava se o usuário confirmar (ADR-035).

**Onboarding e usernames (Fase 2B):**
- `private.reserved_usernames` (`username citext` PK, sem grants a clientes) lista nomes de equipe, sistema e rotas.
- `private.is_reserved_username` considera reservado também o prefixo de impersonação `^(admin|adm|root|suporte|support|moderador|moderator|staff|equipe|oficial|official|sistema|system)(_|[0-9])`.
- O trigger `profiles_reserved_username` barra INSERT/UPDATE com `23514` e `hint = 'username_reserved'`. O cadastro trata reservado como inválido e usa placeholder (ADR-037).
- RPC `is_username_available(username)` → `available | current | taken | reserved | invalid`. `SECURITY DEFINER` (lê a lista privada), só `authenticated`.
- RPC `complete_onboarding(username, display_name, timezone, 8 visibilidades)`: `SECURITY INVOKER` (usa os grants por coluna e a RLS do próprio usuário). Grava perfil e configurações na mesma transação e preenche `onboarding_completed_at`. É o único caminho do onboarding; nada é gravado antes da confirmação.
- A pré-seleção segue este documento (biblioteca, **jogos**, conclusões e medalhas em `FRIENDS`), e não só a lista do doc 03/ADR-018 (biblioteca, conclusões e medalhas). Sem `default_game_visibility` em `FRIENDS`, a biblioteca "Amigos" ficaria vazia para amigos, porque vale a visibilidade mais restritiva.

### `user_roles`

`user_id` → `profiles` **CASCADE** · `role app_role` · `granted_at` · `granted_by` uuid NULL → `profiles` **SET NULL**. PK `(user_id, role)`. Escrita apenas por service role; o dono lê os próprios papéis. Função `has_role(role)`.

---

## 6. Fase 1 — Biblioteca e jornada

### `user_games` [S]

| Coluna | Tipo | Regra |
|---|---|---|
| `game_id` | uuid NOT NULL | → `games` **RESTRICT** |
| `status` | `user_game_status` NOT NULL default `BACKLOG` | só via RPC |
| `hold_reason` | `hold_reason` NULL | CHECK: `ON_HOLD` ⇔ motivo preenchido (pausa sempre tem contexto; `OTHER` existe) |
| `status_note` | text NULL | ≤ 280; visível com o jogo |
| `status_changed_at` | timestamptz NOT NULL | |
| `tracking_mode` | `tracking_mode` NOT NULL default `STORY` | |
| `added_on` | date NULL | data em que entrou na coleção (editável) |
| `added_precision` | `date_precision` NOT NULL default `DAY` | |
| `featured_slot` | smallint NULL | 1 = jogo principal; 2–4 secundários; UNIQUE `(user_id, featured_slot)` entre ativos |
| `favorite` | boolean NOT NULL default false | |
| `progress_percent` | smallint NULL | 0–100, declarado |
| `rating` | numeric(3,1) NULL | 1–10 em passos de 0,5 (ADR-070); NULL = sem nota |
| `review` | text NULL | ≤ 5000, texto puro; segue a visibilidade do jogo |
| `primary_platform_id` | uuid NULL | → `platforms` **SET NULL** |
| `excluded_playtime_sources` | `playtime_source[]` NOT NULL default `{}` | ADR-016 |
| `forced_playtime_sources` | `playtime_source[]` NOT NULL default `{}` | ADR-016 |
| `visibility` | `visibility` NOT NULL | default de `user_settings.default_game_visibility` |

`UNIQUE(user_id, game_id) WHERE deleted_at IS NULL`. Invariante "`COMPLETED` exige conclusão ativa": constraint trigger diferida + RPC.

**Regras de escrita (Fase 1):**
- O status **inicial** (e `hold_reason`/`status_note`) é declarado no INSERT; um trigger grava o evento inicial em `user_game_status_events` com a data local do usuário. **Mudanças** de status só por RPC (sem grant de UPDATE).
- O servidor preenche `status_changed_at`, `visibility` (de `default_game_visibility`, se omitida) e `added_on` (hoje, na data local, se omitido com precisão `DAY`).
- Não se adiciona jogo fundido (`merged_into_game_id` preenchido) nem jogo manual de outro usuário.
- Em toda tabela pessoal, `user_id` tem default `auth.uid()`. O cliente nunca faz DELETE físico: exclusão é lógica, pela RPC da lixeira. Item na lixeira não é editável, e filho não nasce sob pai na lixeira.
- **Coerência dono × pai** (trigger): o `user_id` do filho é o mesmo do `user_game` (ou da conclusão, para participantes); a captura só se vincula a conclusão e momento do mesmo `user_game`.

### `user_game_private_notes` [S] — somente o dono

`user_game_id` → `user_games` **CASCADE** (UNIQUE) · `body text` ≤ 10000, texto puro. Nunca exposta a terceiros, ao feed ou a estatísticas.

### `user_game_platforms` [S]

`user_game_id` → `user_games` **CASCADE** · `platform_id` → `platforms` **RESTRICT**. `UNIQUE(user_game_id, platform_id) WHERE deleted_at IS NULL`. Plataformas/lojas em que o usuário tem ou joga o jogo.

### `user_game_status_events` [E]

| Coluna | Tipo | Regra |
|---|---|---|
| `user_game_id` | uuid NOT NULL | → `user_games` **CASCADE** |
| `from_status` | `user_game_status` NULL | NULL no evento inicial |
| `to_status` | `user_game_status` NOT NULL | |
| `hold_reason` | `hold_reason` NULL | |
| `note` | text NULL | ≤ 280 |
| `occurred_at` | timestamptz NOT NULL | |
| `local_date` | date NULL | data local do fato |
| `date_precision` | `date_precision` NOT NULL default `DAY` | permite registrar "comecei em 2024" |

Índices: `(user_id, local_date)`, `(user_game_id, occurred_at)`. Escrita só pelo servidor (trigger de criação e RPCs); o cliente só lê. CHECK `to_status = ON_HOLD` ⇔ `hold_reason` preenchido; data parcial validada.

### `game_sessions` [S]

| Coluna | Tipo | Regra |
|---|---|---|
| `user_game_id` | uuid NOT NULL | → `user_games` **CASCADE** |
| `local_date` | date NOT NULL | data local da jogada, gravada na criação |
| `tz` | text NOT NULL | fuso IANA usado para `local_date` |
| `started_at`, `ended_at` | timestamptz NULL | CHECK `ended_at ≥ started_at` |
| `duration_seconds` | integer NOT NULL | CHECK 1–86400 |
| `platform_id` | uuid NULL | → `platforms` **SET NULL** |
| `note` | text NULL | ≤ 1000; só porta de escrita: um gatilho guarda em `game_session_notes` (só do dono, ADR-089) e esvazia |
| `source` | `session_source` NOT NULL default `MANUAL` | |

Índices: `(user_id, local_date)`, `(user_game_id, local_date)`. Se o cliente omitir `tz`/`local_date`, o servidor usa o fuso atual de `user_settings` e `started_at` (ou agora). O cliente não declara `source = IMPORT`.

### `playtime_snapshots` [E]

| Coluna | Tipo | Regra |
|---|---|---|
| `user_game_id` | uuid NOT NULL | → `user_games` **CASCADE** |
| `source` | `playtime_source` NOT NULL | `MANUAL` = total declarado |
| `total_seconds` | bigint NOT NULL | ≥ 0 |
| `as_of` | timestamptz NOT NULL | |
| `as_of_date` | date NOT NULL | gerada (UTC) |

`UNIQUE(user_game_id, source, as_of_date)`. A fase de Integrações adiciona `integration_account_id` → `integration_accounts` **SET NULL**. O snapshot `MANUAL` é corrigido inserindo um novo (histórico preservado). O cliente só insere `source = MANUAL`; as demais fontes são do servidor. **Correção no mesmo dia (decisão aprovada em 2026-10-12, implementada na Fase 4A: ver "Fase 4A" abaixo):** com um snapshot por dia e eventos imutáveis, um total `MANUAL` digitado errado não pode ser corrigido por INSERT no mesmo dia. A correção será feita pela RPC `set_manual_playtime`: se já existir snapshot `MANUAL` do `user_game` naquela `as_of_date`, ela o substitui como **exceção explícita e auditada** à imutabilidade [E], no mesmo molde da fusão (flag local da transação, só dentro da RPC). A unicidade diária continua, e o cliente segue sem UPDATE/DELETE em `playtime_snapshots`. A forma da auditoria (o que fica registrado da versão substituída) é definida junto com a RPC.

### `game_completions` [S]

| Coluna | Tipo | Regra |
|---|---|---|
| `user_game_id` | uuid NOT NULL | → `user_games` **CASCADE** |
| `completed_on` | date NULL | |
| `date_precision` | `date_precision` NOT NULL | `UNKNOWN` ⇔ NULL |
| `started_on` | date NULL | |
| `started_precision` | `date_precision` NOT NULL default `UNKNOWN` | CHECK `started_on ≤ completed_on` quando ambos `DAY` |
| `kind` | `completion_kind` NOT NULL default `MAIN` | |
| `mode` | `play_mode` NOT NULL default `SOLO` | |
| `platform_id` | uuid NULL | → `platforms` **SET NULL** |
| `duration_seconds` | integer NULL | > 0, declarada |
| `rating` | numeric(3,1) NULL | 1–10 em passos de 0,5 (ADR-070) |
| `difficulty` | text NULL | 1–40, sem espaços nas pontas, sem controle; declarada pelo dono; segue a visibilidade da conclusão, como a nota (ADR-075). Agrupada por `private.difficulty_key` (sem maiúsculas e acentos) |
| ~~`notes`~~ | — | **removida na Fase 9A (ADR-055):** as observações vivem em `completion_notes`, só do dono |
| `visibility` | `visibility` NOT NULL | default de `default_completion_visibility` |

Índices: `(user_id, completed_on)`, `(user_game_id, completed_on)`. Ordinal não armazenado (ADR-013).

`user_games.masterpiece` boolean NOT NULL default false (ADR-085): selo 10+, só com `rating = 10` (gatilho `user_games_masterpiece` tira o selo de outra nota).

Gatilho `game_completions_settle_game` (ADR-083): conclusão que chega ao jogo (insert ou junção) leva o `user_game` a `COMPLETED` via `private.apply_status`; com uma única conclusão com nota e o jogo sem nota, a nota vai para `user_games.rating`.

### `companions` [S]

Companheiros de jornada do usuário (ADR-071). Privado do dono; escrita só por RPC.

| Coluna | Tipo | Regra |
|---|---|---|
| `name` | text NOT NULL | 1–80, sem espaços nas pontas, sem controle |
| `name_key` | text NOT NULL | **gerada**: minúsculas, sem acento, espaços colapsados |
| `nickname` | text NULL | 1–40 |
| `note` | text NULL | ≤ 280 |
| `color` | text NULL | `#rrggbb` |
| `icon` | text NULL | 1–8 caracteres |
| `linked_user_id` | uuid NULL | → `profiles` **SET NULL**; amigo do app; ≠ dono |
| `photo_path` | text NULL | foto no bucket privado `companion-photos`, `{user_id}/companions/{uuid}.{jpg\|png\|webp}`, sempre na pasta do dono (Fase 14.4B, ADR-079) |
| `title_key`, `room_level`, `pose` | text, smallint 1–5, text NULL | vitrine no Salão (ADR-099); nulo = padrão; escrita por `set_companion_display`, que confere o que foi conquistado |
| `character_look` | jsonb NULL | personagem montado pelo dono (ADR-092); objeto com chaves conhecidas, `private.character_look_ok`, ≤ 4.000 bytes, com uma cor por zona de cada peça em `paints` (ADR-122); do mascote, `gear`, `ride` e `petLevel`, este escrito só pelo servidor (ADR-123); nulo = modelo padrão |

`UNIQUE(user_id, name_key) WHERE deleted_at IS NULL`. RLS: só o dono lê; sem grant de escrita a `authenticated`. RPCs: `list_companions`, `companion_completions`, `save_companion`, `merge_companions`, `link_companion`, `delete_companion`, `set_companion_photo`, `set_character`, `companion_titles`, `set_companion_display`.

### `completion_participants` [S]

| Coluna | Tipo | Regra |
|---|---|---|
| `completion_id` | uuid NOT NULL | → `game_completions` **CASCADE** |
| `kind` | `participant_kind` NOT NULL | |
| `participant_user_id` | uuid NULL | → `profiles` **SET NULL** |
| `display_name` | text NULL | ≤ 80 |
| `invite_status` | `participant_status` NULL | só para `USER` |
| `responded_at` | timestamptz NULL | |
| `companion_id` | uuid NULL | → `companions` **SET NULL**; preenchido por gatilho para todo `GUEST` (ADR-071); `display_name` guarda o texto da época |

CHECK:
- `USER` ⇒ `participant_user_id` NOT NULL e `invite_status` NOT NULL;
- `GUEST` ⇒ `display_name` NOT NULL e `participant_user_id` NULL;
- `REMOVED` ⇒ ambos NULL.

O `SET NULL` com `kind = USER` viola o CHECK de propósito: força o job de exclusão de conta a anonimizar (`REMOVED`) antes de apagar o perfil (ADR-019). `UNIQUE(completion_id, participant_user_id)`. `user_id` é o dono da conclusão. **O cliente só insere `GUEST`** (política de INSERT `kind = GUEST`; sem grant em `participant_user_id`/`invite_status`). Desde a Fase 9B, `USER` nasce `PENDING` por `save_completion(p_friend_ids)` (só amigo aceito, sem bloqueio), o amigo responde por `respond_participation`, e desfazer a amizade ou bloquear converte a marcação em `GUEST` com o nome da época (ADR-014, emenda 9B).

**Leitura:** somente o dono (o amigo marcado vê o convite por `my_participation_invites()` e terceiros veem só os `ACCEPTED` por `completion_confirmed_participants()`, nunca pela tabela). Participante por nome é "dado privado do dono da conclusão" (ADR-014, doc 06 §3.1), o que prevalece sobre "herda de `user_game`" (§14), por ser o mais restritivo. A Fase Social revê isso para `USER`.

### `game_moments` [S]

`user_game_id` → `user_games` **CASCADE** · `type moment_type` default `MOMENT` · `title` ≤ 120 NULL · `body` ≤ 5000 NULL (texto puro) · `occurred_on date NULL` + `date_precision` · `visibility`. CHECK `title` ou `body` não nulos. Índice `(user_id, occurred_on)`.

### `captures` [S]

| Coluna | Tipo | Regra |
|---|---|---|
| `user_game_id` | uuid NOT NULL | → `user_games` **CASCADE** |
| `completion_id` | uuid NULL | → `game_completions` **SET NULL** |
| `moment_id` | uuid NULL | → `game_moments` **SET NULL** |
| `storage_path` | text UNIQUE NOT NULL | `{user_id}/captures/{id}.{ext}`; gerado por trigger a partir de `id` e `mime_type` (`jpg`/`png`/`webp`); imutável |
| `mime_type` | text NOT NULL | `image/jpeg`, `image/png`, `image/webp` |
| `size_bytes` | integer NOT NULL | 1 B a 10 MB (10485760), decidido na Fase 1 |
| `width`, `height` | integer NULL | |
| `caption` | text NULL | ≤ 500 |
| `taken_on` | date NULL + `date_precision` | |
| `visibility` | `visibility` NOT NULL | |

Somente capturas enviadas pelo usuário; nunca importadas. A linha é criada após o upload; o expurgo apaga o objeto.

### `user_game_achievements` [S] — conquistas **do jogo**

| Coluna | Tipo | Regra |
|---|---|---|
| `user_game_id` | uuid NOT NULL | → `user_games` **CASCADE** |
| `custom_name` | text NULL | ≤ 200; conquista registrada manualmente |
| `description` | text NULL | ≤ 1000 |
| `unlocked_on` | date NULL + `date_precision` | |

A fase de Integrações adiciona `game_achievement_id` → `game_achievements` **RESTRICT**, com CHECK "`custom_name` ou `game_achievement_id`" e `UNIQUE(user_game_id, game_achievement_id)`. Até lá, `custom_name` é obrigatório (CHECK). Independente de conclusão.

**Datas parciais sem default:** `game_completions.date_precision`, `game_moments.date_precision`, `captures.date_precision` e `user_game_achievements.date_precision` não têm default; o cliente envia a precisão explicitamente (`UNKNOWN` quando não houver data).

### `game_merges`

`id` PK · `user_id` → `profiles` **CASCADE** · `from_game_id` → `games` **RESTRICT** · `to_game_id` → `games` **RESTRICT** · `kept_user_game_id` → `user_games` **SET NULL** · `discarded_user_game_id` uuid NULL (sem FK; pode ter sido expurgado) · `merged_at` · `reverted_at` NULL · `kept_previous_game_id` → `games` **SET NULL** (game_id do mantido antes da fusão; Fase 4C) · `discard_batch_id` uuid NULL (lote da lixeira do descartado; Fase 4C) · `kind` text NOT NULL default `MERGE` (`MERGE` | `RELINK`, ADR-084: troca de um jogo do catálogo por outro no mesmo registro). Escrita só por `merge_game`/`relink_game`/`revert_merge`; o dono lê as próprias fusões e trocas.

`private.game_merge_moves` (Fase 4C): `merge_id` → `game_merges` **CASCADE** · `table_name` · `row_id` (PK composta). Quais linhas a fusão moveu do descartado para o mantido — só ids, sem conteúdo; sem acesso de clientes.

### Fase 4A — adicionar jogos

- **Defaults das colunas preenchidas por trigger** (tipos de INSERT opcionais; o trigger continua a autoridade):
  - `server_seq default 0` em todas as tabelas [S]/[E] e em `user_settings`;
  - `captures.storage_path default ''`;
  - `visibility default private.default_visibility(auth.uid(), '<tipo>')` em `user_games`, `game_completions`, `game_moments` e `captures`. Sem sessão (ex.: service role), o padrão é `PRIVATE`, o mais restritivo.
- **`search_games(query, limit ≤ 50)`** (invoker, RLS de `games`): título normalizado (`like` com índice trigram ou `word_similarity > 0.45`), sem jogos fundidos. Traz `user_game_id` quando o jogo já está na biblioteca e `related` (remake/remaster/edição…) para agrupar.
- **`create_manual_game(game_id, …, genre_ids[], platform_ids[], primary_genre_id)`** (invoker): jogo manual com gêneros e plataformas numa transação, idempotente pelo id.
- **`add_to_library(user_game_id, game_id, status, hold_reason, tracking_mode, platform_ids[], visibility, completion_id, completed_on, completed_precision)`** (invoker): status inicial declarado, plataformas e, se `COMPLETED`, a conclusão mínima (data pode ser `UNKNOWN`) na mesma transação. Idempotente pelo id do `user_game`.
- **`set_manual_playtime(user_game_id, snapshot_id, total_seconds)`** (definer, só `authenticated`): declara o total `MANUAL`.
  - No mesmo dia (UTC), **substitui** o snapshot do dia sob a flag local `app.manual_playtime_correction` (só `total_seconds`/`as_of` de uma linha `MANUAL`) e grava a correção em **`playtime_snapshot_corrections`** (`snapshot_id`, `previous_total_seconds`, `new_total_seconds`, `corrected_at`; só o dono lê; está no registro de dados pessoais).
  - Em outro dia, cria um snapshot novo (histórico).
  - Idempotente pelo id do snapshot; total entre 0 e 100 mil horas.

### Fase 4B — biblioteca

- **`review_items(filter, limit, offset)`** (invoker) / **`review_apply(ids, changes)`** / **`review_undo(previous, added_participants)`** (definers, só `authenticated`; ADR-074): a tela "Revisar o que entrou". `review_items` lista os jogos `IMPORT` do dono com os filtros prontos e as contagens; `review_apply` aplica as mesmas mudanças a até 500 jogos do dono (status sem `ON_HOLD`, modo, nota, plataforma, companheiros, tempo, visibilidade, modelo), é idempotente e devolve `previous` e `added_participants`; `review_undo` restaura. Sem tabela nova.
- **`my_library()`** (invoker, RLS): a biblioteca ativa do usuário numa consulta — dados do jogo, status/motivo, `tracking_mode`, destaque, favorito, nota (mais a média e a quantidade de notas das conclusões, para a nota consolidada da ADR-072), plataformas e gêneros (ids), nº de conclusões ativas, **tempo total** (política da ADR-016), última sessão e última atividade. Filtros e ordenação ficam no cliente (bibliotecas pessoais têm centenas de itens; revisitar com paginação se as medições pedirem).
- **`playtime_breakdown(user_game_ids[])`** (invoker): tempo por fonte — o snapshot mais recente de cada fonte, com `included` e `auto_excluded` (agregadora PLAYNITE fora quando há fonte específica, salvo `forced_playtime_sources`; `excluded_playtime_sources` do usuário), mais a linha `SESSIONS` (Σ sessões). Derivado, nunca armazenado.
- **`set_featured(user_game_id, slot = null)`** (invoker): `featured_slot` 1 = jogo principal ("Missão atual"), 2–4 = secundários; quem ocupava a posição sai dela na mesma transação; sem `slot`, o jogo sai dos destaques. Jogo inexistente, de outro usuário ou na lixeira → `P0002`.
- Status, conclusão e lixeira continuam pelas RPCs da Fase 1 (`set_status`, `complete_game`, `trash_item`), com chave de idempotência UUID v7 gerada no cliente.

### Fase 5A — sessões e conclusões

- **`save_completion(completion_id, user_game, date_precision, completed_on?, kind='MAIN', mode='SOLO', platform?, duration_seconds?, rating?, notes?, visibility?, participants text[]?, mark_completed=true)`** → `game_completions`. Definer, só `authenticated`. Cria ou edita a conclusão (o `completion_id` v7 é a chave: reenvio da mesma conclusão edita, não duplica) e sincroniza os **participantes por nome** (`GUEST`) na mesma transação: nomes aparados, sem vazios e sem repetir ignorando maiúsculas, no máximo 20; quem sai da lista vai para a lixeira num lote próprio, quem continua tem a grafia atualizada; `participants` nulo = não mexer, vazio = nenhum. Ao **criar** com `mark_completed`, o jogo vira `COMPLETED` (evento datado pela conclusão, com a mesma precisão); sem ele, registra conclusão antiga sem mudar o status. Edição não muda status. `completion_id` de outro usuário ou de outro jogo → `23505`; conclusão na lixeira → `P0002`.
- Sessões continuam por INSERT/UPDATE com grants por coluna (`local_date` e `tz` enviados pelo cliente, no fuso do usuário) e `trash_item('session')`. Ordinal da conclusão e "rejogando" (`PLAYING` com conclusão ativa) seguem **derivados**.
- O cliente passa a enviar a **data do fato** com precisão em `set_status` (`local_date`, `date_precision`) e expõe `user_games.progress_percent` (0–100, declarado, nunca usado para inferir status).

### Fase 6A — estatísticas (doc 18, ADR-043)

- **`v_journey_events`** (view `security_invoker`): `UNION ALL` de sessões, conclusões, eventos de status, momentos, capturas e conquistas do jogo, sem itens na lixeira nem filhos de jogo na lixeira. Colunas: `user_id`, `user_game_id`, `event_type`, `local_date`, `date_precision`, `origin`, `source_id`, `duration_seconds`, `platform_id`, `to_status`, `effective_visibility`. Só `authenticated` lê; a RLS das fontes vale.
- **RPCs `SECURITY INVOKER`** (só `authenticated`; `p_user_id` padrão = quem chama; de outra pessoa só com `stats_visibility` visível, senão `42501`): `stats_overview`, `stats_playtime(bucket)`, `stats_completions(bucket)` (a série traz o tempo para zerar por mês), `stats_completion_games(group, key)` (a lista de jogos por trás de cada número, 14.2C), `stats_distribution(dimension, measure)`, `stats_rankings(kind, limit ≤ 50)`, `stats_backlog`, `activity_heatmap(ano, incluir importados = não)`, `journey_milestones`, `year_recap(ano)`. Filtros comuns: `p_from`/`p_to` (os dois ou nenhum), `p_platform_id` (família), `p_genre_id`, `p_status`, `p_tracking_mode`, `p_include_imports`. Devolvem `jsonb` agregado.
- **Auxiliares em `private`**: `partial_end`, `fits_period`, `overlaps_period`, `stats_visibility`, `stats_owner`, `stats_check_period`, `stats_scope`, `stats_game_platform`, `platform_family`, `stats_game_on_platform`, `stats_snapshot_deltas`, `stats_sessions`, `stats_completions_base`.
- Nada é armazenado; `user_stats_daily` não foi criado (medição na ADR-043 e no relatório da fase).

### Fase 5B — momentos, capturas e conquistas

- **`game_moments.completion_id`** → `game_completions` **SET NULL**: vínculo opcional; trigger exige conclusão do mesmo `user_game` e do mesmo dono (`23503`). Grants de INSERT/UPDATE na coluna.
- **`user_game_achievements.icon_url`**: ícone opcional, CHECK `^https://` sem espaços, aspas ou `<>`, até 2048. Grants de INSERT/UPDATE.
- **`captures.has_thumbnail`** (INSERT pelo cliente) e **`captures.thumb_path`** (gerada de `storage_path`: `{user_id}/captures/{id}.thumb.webp`, índice único). Políticas de Storage para a miniatura (envio WebP ≤ 512 kB na própria pasta; leitura de terceiros pela RLS da captura); a remoção de órfãos não alcança original nem miniatura de captura existente; `list_expired_trash_objects` inclui a miniatura (ADR-042).
- Envio de captura: original → miniatura → linha; falha na linha → cliente remove os arquivos órfãos.

### Fase 4.5A — busca no IGDB (ADR-041)

- **Plataformas:** nova família `pc` ("PC", `OTHER`, depois das lojas). As 24 plataformas mapeadas do IGDB entram como **filhas** das famílias, com `igdb_id` e o `kind` da família: PC (Windows, Mac, Linux), PlayStation (PS1–PS5, Vita, PSP), Xbox (original, 360, One, Series X|S) e Nintendo (NES, SNES, N64, GameCube, Wii, Wii U, Switch, Switch 2, DS, 3DS). Formulários mostram só as famílias; jogos de catálogo usam as filhas.
- **Só da service role** (Edge Functions; sem grants a clientes, ADR-038):

| Objeto | O quê |
|---|---|
| `private.catalog_search_cache` | `cache_key` PK (≤ 200) · `payload jsonb` · `expires_at` · `created_at`. Candidatos da fonte por termo normalizado; sem dado de usuário. |
| `private.catalog_rate_events` | `user_id` → `profiles` **CASCADE** · `action` (`search`/`import`) · `created_at`. Cota por usuário; linhas com mais de 1 dia são apagadas. Log anti-abuso, fora da exportação. |
| `private.integration_health` | `source` PK · `last_success_at` · `last_failure_at` · `last_failure_code` (`^[a-z0-9_]{1,60}$`). |
| Vault `integration_app_token_<fonte>` | token de app + expiração (JSON). |
| `catalog_cache_get(key)` / `catalog_cache_put(key, payload, ttl)` | cache; TTL entre 1 s e 1 h; payload ≤ 512 kB; gravar limpa vencidos. |
| `consume_catalog_quota(user, action, limit, window)` → bool | janela deslizante, serializada por usuário e ação. |
| `integration_app_token(source)` / `save_integration_app_token(source, token, expires_at)` | leitura e gravação do token no Vault. |
| `record_integration_health(source, ok, code)` / `integration_health(source)` | saúde da conexão. |
| `catalog_lookup(user, source, external_ids[≤ 100])` | `external_id`, `game_id` (catálogo) e o `user_game_id` ativo **desse** usuário. |

### Fase 4.5B — importação sob demanda (ADR-041)

- **`catalog_import_game(source, external_id, title, precision, genre_ids[], platform_ids[], relations, url?, first_release_on?, cover_url?, banner_url?, tracking_hint?)`** → `(game_id, created)`. Definer, **só a service role** (Edge Function `catalog-import`).
  - Serializa por `(source, external_id)`; se a referência já existe, devolve o jogo existente (`created = false`) sem alterar nada.
  - Senão, numa transação: jogo de catálogo (`owner_user_id` e `created_by` nulos), `game_external_refs`, gêneros (o primeiro informado é o principal; ids desconhecidos ignorados), plataformas (sem repetir) e relações `REMAKE_OF`/`REMASTER_OF`/`PORT_OF`/`EDITION_OF` só com jogos que já estão no catálogo pela referência da mesma fonte (no máximo 50; tipo ou direção fora da lista → `22023`).
  - Não toca em dados pessoais: adicionar à biblioteca continua sendo `add_to_library`, pelo usuário.
- **Fase 4.5C:** `private.normalize_title` descarta símbolos de marca (™ ® © ℗ ℠) antes do `unaccent`, que transformava ® em "(R)". Fica igual à normalização do matching do servidor (pgTAP `150_normalizacao_paridade`).
- **`search_games`** passa a ordenar pela relevância (`score`); a 4A ordenava pela coluna `related` por engano. Mesma assinatura.
- **Fase 14.3B (ADR-076):** `search_games` com 2+ palavras de 3+ letras exige todas no título (como palavra ou começo de palavra; uma pode ser erro de digitação). Ordem: exato → começa com → todas as palavras → semelhança. Mesma assinatura.

### RPCs da Fase 1 (Etapa 1C)

Todas em `public`, `SECURITY DEFINER` com `search_path` vazio, `EXECUTE` só para `authenticated`. Checam `auth.uid()` e só tocam dados do próprio usuário. Item inexistente, de outro usuário ou na lixeira recebe a mesma resposta (`P0002`), sem revelar que existe. Chave de idempotência reaproveitada por outro usuário ou em outra mutação → `23505`.

| RPC | Idempotência | Regras |
|---|---|---|
| `set_status(user_game, status, event_id, hold_reason?, note?, local_date?, date_precision='DAY')` | `event_id` (v7) | Qualquer transição declarada. `COMPLETED` só com conclusão ativa. Sem mudança de status/motivo: só atualiza a nota, sem evento. O evento tem `occurred_at` = instante do registro e `local_date`/`date_precision` = data do fato (padrão: hoje, na data local). |
| `complete_game(user_game, completion_id, date_precision, completed_on?, …)` | `completion_id` | Cria a conclusão e, se o status não for `COMPLETED`, muda para `COMPLETED` com evento datado pela conclusão. Conclusão antiga sem mudar o status: INSERT direto em `game_completions`. |
| `trash_item(entidade, id, new_status?, hold_reason?)` → lote | item já na lixeira devolve o lote existente | Entidades: `user_game`, `private_note`, `user_game_platform`, `session`, `completion`, `participant`, `moment`, `capture`, `achievement`. `user_game` leva os filhos ativos no mesmo lote (quem já estava na lixeira mantém o próprio lote); `completion` leva os participantes; capturas vinculadas continuam. A última conclusão de um jogo `COMPLETED` exige `new_status` ≠ `COMPLETED` na mesma chamada. |
| `restore_trash(lote)` → linhas restauradas | restaurar de novo devolve 0 | Só até 30 dias. Filho não volta com o pai na lixeira. Conflito com jogo readicionado → `23505`. |
| `merge_game(merge_id, from_game, to_game, keep_user_game?)` | `merge_id` | `from` = jogo manual próprio, ainda não fundido; `to` = catálogo, não fundido. Reaponta o `user_game`; a jornada não se move. Se o usuário tiver os dois jogos, `keep_user_game` é obrigatório e os registros do descartado vão para o mantido. Eventos [E] mudam só `user_game_id`, sob a flag local `app.merge_reassign`, ligada e desligada dentro da RPC (exceção auditada, ADR-011). O descartado vai para a lixeira. Em conflitos de unicidade, o mantido prevalece: plataforma duplicada e snapshot da mesma fonte e dia ficam com o descartado; a nota privada do descartado é anexada à do mantido. Registra `game_merges`. |

| `revert_merge(merge_id)` (Fase 4C) | fusão já desfeita devolve a linha | Só o dono (`P0002` para outros). O jogo manual deixa de estar fundido; o mantido volta ao `kept_previous_game_id`; havendo descartado, as linhas registradas em `private.game_merge_moves` voltam para ele (eventos [E] sob `app.merge_reassign`) e o lote dele sai da lixeira via `restore_trash` — depois de 30 dias recusa com `P0001`, sem efeito parcial. Texto de nota anexado ao mantido continua lá (era cópia; a nota original volta com o descartado). Marca `reverted_at`; a fusão pode ser refeita com outro `merge_id`. |

**Fusão é decisão do usuário sobre o próprio jogo manual** (doc 06 §3, ADR-011 item 5): não exige o papel `CURATOR`, porque não altera dados globais do catálogo — só o jogo manual do próprio usuário e os registros dele. A curadoria do catálogo (R8) continua sendo da service role/curador.

**Pendências registradas:** expurgo físico após 30 dias (inclui apagar objetos pelo Storage API) — feito na Fase 2C; reversão de fusão — feita na Fase 4C.

### Storage (Etapa 1C)

| Bucket | Caminho | Limite | Tipos |
|---|---|---|---|
| `captures` (privado) | `{user_id}/captures/{id v7}.{jpg\|png\|webp}` (igual a `captures.storage_path`) | 10 MB | JPEG, PNG, WebP |
| `avatars` (privado) | `{user_id}/avatar/{nome}.{jpg\|jpeg\|png\|webp}` (igual a `profiles.avatar_path`) | 2 MB | JPEG, PNG, WebP |

- O limite e os tipos valem no bucket, aplicados pelo storage-api, e também nas políticas de INSERT, pelos metadados (`size`, `mimetype`, extensão coerente).
- **Leitura:** o dono lê a própria pasta. Terceiros leem o arquivo só se puderem ver a linha correspondente: a captura, pela RLS de `public.captures` (ou seja, pela visibilidade efetiva), e o avatar atual, pela RLS de `public.profiles`.
- **Escrita:** só na própria pasta. Captura não é sobrescrita. O cliente só apaga arquivo de captura órfão (sem linha em `public.captures`); o expurgo apaga os demais.

---

## 7. Fase 2 — Conta (LGPD)

### `data_requests`

`id` PK · `user_id uuid` **sem FK** (o registro sobrevive à exclusão como prova de atendimento) · `type data_request_type` · `status data_request_status` · `requested_at` · `completed_at` NULL · `export_path` NULL (expira). Sem conteúdo pessoal.

Implementado na Fase 2C (ADR-039):
- **Regras:** CHECK `export_path` só em `EXPORT`; `completed_at` ⇔ status final. O dono lê os próprios pedidos; a escrita é só das Edge Functions (service role).
- **`private.personal_data_registry`:** fonte única das tabelas com dado pessoal (dono, inclusão no export, regra de exclusão), com teste pgTAP de cobertura. **Toda tabela pessoal nova entra nele.**
- **RPCs só para service role:** `export_user_data`, `prepare_account_deletion`, `list_expired_trash_objects`, `purge_expired_trash`, `list_expired_exports`, `clear_export_paths`.
- **RPC `list_trash()`** (`SECURITY INVOKER`, `authenticated`): um item por lote nos últimos 30 dias, com o jogo para contexto.
- **Bucket `exports`:** privado, zip até 50 MB, sem políticas para clientes. O expurgo diário é agendado por `pg_cron` + `pg_net` com URL e segredo do Vault.

---

## 8. Fase 6 — Estatísticas (condicional)

### `user_stats_daily` — somente se as medições justificarem (ADR-031)

PK `(user_id, local_date)` · `user_id` → `profiles` **CASCADE** · `active_events`, `sessions`, `session_seconds`, `completions`, `moments`, `captures` (int) · `rebuilt_at`.
**Somente o dono** (mistura itens privados e visíveis). Reconstruível por `rebuild_user_stats(user_id)`.

---

## 9. Fase 7 — Coleção

### `collections` [S]

`name` ≤ 80 · `description` ≤ 500 NULL · `sort_order` · `visibility`. Listas com nomes humanos ("No radar", "Dando uma pausa").

### `collection_games` [S]

`collection_id` → `collections` **CASCADE** · `user_game_id` → `user_games` **CASCADE** · `position int`. `UNIQUE(collection_id, user_game_id) WHERE deleted_at IS NULL`.

### `wishlist_items` [S] (ADR-034)

| Coluna | Tipo | Regra |
|---|---|---|
| `game_id` | uuid NOT NULL | → `games` **RESTRICT** |
| `priority` | smallint NULL | |
| `note` | text NULL | ≤ 1000 |
| `lowest_price_amount` | numeric(10,2) NULL | ≥ 0 |
| `lowest_price_on` | date NULL | |
| `lowest_price_store` | text NULL | ≤ 80 |
| `accept_price_min` | numeric(10,2) NULL | ≥ 0 |
| `accept_price_max` | numeric(10,2) NULL | ≥ `accept_price_min` |
| `current_price_amount` | numeric(10,2) NULL | |
| `current_price_checked_at` | timestamptz NULL | |
| `currency` | char(3) NOT NULL default `BRL` | |
| `converted_user_game_id` | uuid NULL | → `user_games` **SET NULL** |
| `converted_at` | timestamptz NULL | |
| `visibility` | `visibility` NOT NULL | |

`UNIQUE(user_id, game_id) WHERE deleted_at IS NULL AND converted_at IS NULL`.

**Leitura só do dono** (ADR-089): terceiros recebem título, capa e data por `public_wishlist(user_id)`.

---

## 10. Fase 8 — Gamificação (ADR-028)

Escrita apenas por funções do servidor; cliente só lê.

| Tabela | Colunas principais | FKs / regras |
|---|---|---|
| `xp_rules` | `rule_key` PK, `amount` > 0, `daily_cap` NULL, `uniqueness` (`PER_SOURCE`/`PER_USER`/`NONE`), `active`, `version`, `description` | nunca apagada; desativada |
| `xp_events` [E] | `rule_key`, `source_type`, `source_id`, `amount` (negativo em compensação), `voids_event_id` NULL, `local_date` (data local de registro, base do teto) | `rule_key` → `xp_rules` **RESTRICT**; `voids_event_id` → `xp_events` **NO ACTION** (ADR-050 §4); `UNIQUE(user_id, rule_key, source_id) WHERE amount > 0 AND voids_event_id IS NULL`; `UNIQUE(voids_event_id)` |
| `levels` | `level` PK, `xp_required` UNIQUE | |
| `user_levels` | `user_id` PK, `total_xp`, `level`, `updated_at` | → `profiles` **CASCADE**; cache reconstruível |
| `user_level_ups` [E] | `level`, `xp_event_id`, `created_at` | → `profiles` **CASCADE**; `xp_event_id` → `xp_events` **CASCADE**; `UNIQUE(user_id, level)`: a primeira vez em cada nível (ADR-050 §5) |
| `pet_periods` [E] | `reward_id` (o mascote), `started_at`, `ended_at` NULL | → `profiles` **CASCADE**; `reward_id` → `rewards` **RESTRICT**; `UNIQUE(user_id) WHERE ended_at IS NULL`: um mascote por vez (ADR-123). Escrito só por `set_character` |
| `quest_periods` [E] | `reward_id`, `track` (`SKIN`, `PET` ou `EXTRA`), `started_at`, `ended_at` NULL | → `profiles` **CASCADE**; `reward_id` → `rewards` **RESTRICT**; `UNIQUE(user_id, track) WHERE ended_at IS NULL`: uma missão por trilha (ADR-125). Escrito só por `choose_quest` e `claim_skin`; o progresso é derivado dos fatos que entraram nesses períodos |
| `user_pets` | PK `(user_id, reward_id)`, `xp`, `level` 1–30, `updated_at` | → `profiles` **CASCADE**; cache reconstruível por `private.refresh_pets`: soma de `xp_events` nos períodos (ADR-123). Mudar de nível atualiza `petLevel` em `character_look` |
| `platform_achievements` | `id`, `key` UNIQUE, `category`, `name`, `description`, `icon`, `criteria_key`, `active` | |
| `achievement_tiers` | `achievement_id`, `tier`, `threshold` | → `platform_achievements` **CASCADE**; PK `(achievement_id, tier)` |
| `user_platform_achievements` [E] | `achievement_id`, `tier`, `unlocked_at`, `evidence jsonb` | → `platform_achievements` **RESTRICT**; `UNIQUE(user_id, achievement_id, tier)` |
| `rewards` | `id`, `key` UNIQUE, `type reward_type`, `name`, `asset_ref`, `unlock_level` NULL, `unlock_achievement_id` NULL, `unlock_tier` NULL, `edition_year` NULL, `edition_style` NULL, `edition_tier` NULL (presente do ano, ADR-087 e ADR-091), `by_quests`, `min_level` NULL (nível que abre a missão, ADR-125), `event_series` NULL (guarda-roupa, ADR-094) e `event_edition` NULL (só naquela edição; obrigatória em skin de evento, ADR-105) e `collection` NULL (ADR-106) | `unlock_achievement_id` → `platform_achievements` **RESTRICT**; `(event_series, event_edition)` → `events(series, key)` **RESTRICT**; CHECK uma regra de desbloqueio |
| `events` | `key` PK, `series`, `name`, `starts_on`, `ends_on`, `needs`, `kind` (`QUESTS`, `GIFT` ou `WELCOME`) | catálogo global; leitura de autenticados (ADR-094); presente não tem missão (`needs = 0`, ADR-095); boas-vindas não tem fim (ADR-125) |
| `quests` | `key` PK, `reward_id` NULL, `event_series` NULL, `metric`, `genres` NULL, `target`, `sort_order` | `reward_id` → `rewards` **CASCADE**; CHECK um dono só; leitura de autenticados (ADR-094) |
| `user_rewards` [E] | `reward_id`, `unlocked_at`, `evidence jsonb` NULL (retrato da jornada nas lembranças, ADR-095) | → `rewards` **RESTRICT**; `UNIQUE(user_id, reward_id)` |
| `character_versions` [E] | `name` (1 a 24), `look`, `created_at`, `updated_at` | visuais salvos do próprio personagem (ADR-096), até 8; → `profiles` **CASCADE**; só o dono lê; escrita por `save_character_version` e `delete_character_version` |
| `lab_dates` | `today` | data simulada da conta de testes (ADR-098); → `profiles` **CASCADE**; escrita por `lab_set_today` |
| `profile_showcase` | `user_id`, `slot` (1–6), `user_platform_achievement_id` | → `profiles` **CASCADE**; → `user_platform_achievements` **CASCADE**; PK `(user_id, slot)` |

`profiles.equipped_title_reward_id` / `equipped_border_reward_id` → `rewards` **SET NULL**; alterados só por `equip_reward`. `user_settings.room_decor_reward_id` → `rewards` **SET NULL**; alterado só por `set_room_decor` (ADR-095).

**Fase 13A — banner do perfil (ADR-054, emenda):** `profile_banners` (`user_id` PK → `profiles` **CASCADE**; `reward_id` → `rewards` **CASCADE**). Fica fora de `profiles` porque quem vê o banner é `achievements_visibility` (RLS `can_view`), não o cartão. Escrita só por `equip_reward('PROFILE_BANNER', id)`. Seis recompensas `PROFILE_BANNER` (`asset_ref` `banner-*`) desbloqueadas por nível.

**Fase 8A — XP (ADR-050):**

- Regras, tetos e curva (`xp_required(L) = 10 × (L² − 1)`, níveis 1–100) na ADR-050.
- Crédito só por `private.grant_xp(user_id, rule_key, source_type, source_id, at)`, chamada por triggers `AFTER INSERT` em `user_games`, `user_game_status_events`, `game_sessions`, `game_completions`, `game_moments`, `captures` e `collections`. Só `origin = MANUAL` (e sessão `source = MANUAL`, ≥ 15 min) credita; UPDATE nunca credita.
- Lixeira: `AFTER UPDATE OF deleted_at` nas mesmas fontes grava compensação (`private.void_xp`) ou restauração (`private.restore_xp`). O expurgo físico não mexe no ledger.
- `private.rebuild_xp(user_id)` (só `service_role`/migration) reprocessa as fontes pela ordem de `created_at`, sob a flag local `app.xp_rebuild`.
- RPCs `xp_progress()` e `xp_history(limit ≤ 200, before)` (invoker, só `authenticated`). `xp_rules` e `levels` são legíveis por autenticados; `xp_events`, `user_levels` e `user_level_ups`, só pelo dono.

**Fase 8B — medalhas (ADR-051):**

- Catálogo com `description` em modelo (`{n}`, `{singular|plural}`), `icon` (desenho próprio), `category`, `sort_order`; tiers em `achievement_tiers`. Anfitrião com `active = false` até a Fase 9.
- `private.achievement_value(criteria_key, user_id, include_imports)` sobre `stats_completions_base` e `stats_scope` (ADR-031). `evidence = {value, threshold, imported}`.
- `private.evaluate_achievements(user_id, keys[])` idempotente, chamada por triggers `FOR EACH STATEMENT` (tabela de transição `new_rows`) em `user_games`, `game_completions`, `game_moments`, `captures`, `collections` e `collection_games`. Desbloqueio nunca é revogado.
- RPC `my_achievements()` (só `authenticated`): medalhas ativas, tiers com data e o valor atual.

**Fase 8C — recompensas e vitrine (ADR-054):**

- `rewards` com `key`, `sort_order` e CHECK de exatamente uma regra de desbloqueio; `BADGE` reservado. `user_rewards` [E] por `private.unlock_rewards` (triggers por comando em `user_level_ups` e `user_platform_achievements`).
- RPCs `equip_reward(type, reward_id | null)` (só título e borda), `set_showcase(ids[])` (até 6, do próprio usuário) e `my_rewards()`.
- `user_platform_achievements` e `profile_showcase` legíveis por `can_view(user_id, achievements_visibility, viewer)`; terceiros (e o cliente) leem `user_platform_achievements` sem `evidence` (grants por coluna). Catálogos legíveis por anônimos.

---

## 10.5 Fase 8.5 — Jornada viva

### `active_sessions` (ADR-052)

| Coluna | Tipo | Regra |
|---|---|---|
| `user_id` | uuid PK | → `profiles` **CASCADE**; no máximo uma sessão por usuário |
| `id` | uuid UNIQUE | UUID v7 do cliente; vira o id da `game_session` |
| `user_game_id` | uuid NOT NULL | → `user_games` **CASCADE**; jogo na lixeira descarta a sessão (trigger) |
| `platform_id` | uuid NULL | → `platforms` **SET NULL** |
| `started_at` | timestamptz NOT NULL | `now()` do servidor |
| `state` | text NOT NULL default `RUNNING` | `RUNNING` \| `PAUSED` (ADR-060) |
| `accumulated_seconds` | integer NOT NULL default 0 | segundos jogados nos trechos já fechados (ADR-060) |
| `resumed_at` | timestamptz NOT NULL | início do trecho atual (ADR-060) |
| `paused_at` | timestamptz NULL | só em `PAUSED` (CHECK) |
| `created_at` | timestamptz NOT NULL | |

Estado efêmero, sem colunas [S]. Só o dono lê; escrita só por `start_session`, `switch_session_game`, `stop_session` (calcula a duração; < 1 min descarta; > 12 h pede confirmação ou ajuste para menos; cria a `game_session` manual; idempotente) e `cancel_session`. **ADR-060:** `pause_session`/`resume_session` (idempotentes); `stop_session` soma só os trechos `RUNNING` e aceita `p_stopped_at` ("parei às", entre o último retomar e agora). `current_session()` devolve a sessão com `state`, `accumulated_seconds`, `resumed_at`, `server_now` e o número da sessão no jogo.

### `game_purchases` [S] (ADR-053)

| Coluna | Tipo | Regra |
|---|---|---|
| `user_game_id` | uuid NOT NULL | → `user_games` **CASCADE**; jogo na lixeira leva as compras no lote |
| `platform_id` | uuid NULL | → `platforms` **SET NULL** |
| `store` | text NULL | 1–80 |
| `amount` | numeric(10,2) NOT NULL | ≥ 0 (0 = grátis ou brinde) |
| `currency` | char(3) NOT NULL default `BRL` | |
| `purchased_on` + `purchased_precision` | date NULL + `date_precision` | data parcial |
| `note` | text NULL | ≤ 280 |
| `wishlist_item_id` | uuid NULL | → `wishlist_items` **SET NULL**; único: a compra do "Comprei" |

Várias por jogo (uma por cópia; R2). **Privada do dono**: só ele lê, qualquer que seja a visibilidade do jogo; nada no perfil público. Lixeira por `trash_item('purchase')`. Não gera XP. `convert_wishlist_item` cria a compra a partir de `paid_amount`. Estatística: `stats_cost_per_hour` (doc 18, regras 14–18).

## 11. Fase 9 — Social (ADR-035)

| Tabela | Colunas principais | FKs / regras |
|---|---|---|
| `friendships` | `id`, `requester_id`, `addressee_id`, `status`, `blocked_by` NULL, `created_at`, `responded_at` | ambos → `profiles` **CASCADE**; CHECK `requester ≠ addressee`; UNIQUE no par não ordenado |
| `feed_preferences` | `user_id` PK; um boolean por `activity_type` | → `profiles` **CASCADE**; defaults: `COMPLETION`, `REPLAY_COMPLETION`, `PLATFORM_ACHIEVEMENT`, `LEVEL_UP`, `GAME_ACHIEVEMENTS_DAILY` = true; demais = false |
| `activities` | `id`, `user_id`, `type`, `user_game_id` NULL, `source_type`, `source_id`, `aggregate_key` NULL, `payload jsonb` (só ids e contagens), `occurred_at`, `created_at` — **sem `visibility` nem `deleted_at`: a visibilidade é calculada na leitura pela RLS a partir da fonte (ADR-057)** | `user_id` → `profiles` **CASCADE**; `user_game_id` → `user_games` **CASCADE**; UNIQUE `(user_id, type, source_id)` e `aggregate_key` |
| `franchise_edits` | `user_id`, `franchise_id`, `action` (`HIDDEN`, `ADDED`), `igdb_game_id?`, `game_id?` (ADR-113) | → `profiles`, `franchises` e `games` **CASCADE** |
| `collection_wanted` | `user_id`, `collection_id`, `game_id` (ADR-113) | → `profiles`, `collections` e `games` **CASCADE** |
| `posts` | `user_id`, `user_game_id?`, `capture_id?`, `body`, `created_at` (ADR-111) | → `profiles` **CASCADE**; → `user_games` e `captures` **SET NULL** |
| `reactions` | `activity_id`, `user_id`, `kind`, `created_at` | → `activities` **CASCADE**; → `profiles` **CASCADE**; PK `(activity_id, user_id)` |
| `comments` | `id`, `activity_id`, `author_id`, `body` (≤ 1000, texto puro), `created_at` (apagar é apagar de vez; sem edição; ADR-057) | → `activities` **CASCADE**; `author_id` → `profiles` **CASCADE** |

Nesta fase, `completion_participants` passa a aceitar `kind = USER` (exige amizade aceita; **entregue na 9B**, ver ADR-014).

**Fase 9A — amizades (ADR-056) e observações (ADR-055):**

- `friendships` ganha `mutual_block`, `silenced_request_at` e `requested_at` (o prazo de 30 dias conta daqui). O cliente não tem grant na tabela: lê e escreve só pelas RPCs `request_friendship`, `respond_friendship`, `cancel_request`, `remove_friend`, `block_user`, `unblock_user`, `my_friends`, `my_friend_requests`, `my_blocked_users`, `relationship_with` e `social_counters`, que nunca revelam recusa nem bloqueio.
- `private.are_friends` responde pela amizade `ACCEPTED`; `private.is_blocked` diz se há bloqueio em qualquer sentido.
- `private.social_rate_events` (log de 1 dia) limita ações sociais; 20 pedidos de amizade por dia.
- `completion_notes` [S]: `completion_id` → `game_completions` **CASCADE** (único), `body` 1–5000. Só o dono lê; escrita só por `save_completion`/`complete_game`. Sem lixeira própria: acompanha a conclusão.
- Anfitrião ativo: `FRIENDS_BROUGHT` = amizades aceitas iniciadas pelo usuário (1/3/5).

---

## 12. Integrações e importação (Fase 12, ADR-017, ADR-034, ADR-061)

Enums: `integration_source` (`STEAM`, `PLAYNITE`, `CSV`), `integration_status` (`CONNECTED`, `ERROR`, `DISCONNECTED`), `suggestion_kind` (`ADD_GAME`, `LINK_GAME`, `MARK_COMPLETED`, `OTHER`), `suggestion_status`.

| Tabela | Colunas principais | FKs / regras |
|---|---|---|
| `integration_accounts` | `id`, `user_id`, `source`, `external_account_id`, `display_name`, `status`, `last_sync_at`, `last_error_code` | → `profiles` **CASCADE**; `UNIQUE(user_id, source)`; cliente só **SELECT** |
| `integration_credentials` | `integration_account_id` PK, `user_id`, `vault_secret_id` | → `integration_accounts` **CASCADE**; RLS sem política e **sem grants ao cliente**; fora da exportação |
| `external_library_entries` | `id`, `user_id`, `integration_account_id`, `external_game_id`, `title`, `store`, `platform_hint`, `ref_source`/`ref_id`, `release_year`, `playtime_seconds`, `last_played_at`, `completed_hint`, `favorite_hint`, `raw jsonb` (≤ 2 KB), `matched_game_id`, `candidate_game_id`, `match_status` (`EXACT`/`CONFIRMED`/`SUGGESTED`/`NONE`), `state` (`PENDING`/`IMPORTED`/`DISMISSED`), `imported_user_game_id`, `igdb_checked_at`, `igdb_candidate jsonb` (≤ 1,5 KB: `{id, title, year, cover_url}`; sugestão do IGDB, ainda não é jogo do catálogo; `cover_url` só do domínio de imagens do IGDB) | → `integration_accounts` **CASCADE**; jogos **SET NULL**; `UNIQUE(integration_account_id, external_game_id)` (reimportar atualiza); cliente só **SELECT** |
| `import_runs` | `id`, `user_id`, `integration_account_id`, `kind` (`LIBRARY`/`COMPLETIONS`), `created_user_game_ids[]`, `created_completion_ids[]`, `counts`, `undone_at` | base do "desfazer a última importação"; cliente só **SELECT** |
| `import_suggestions` | `id`, `user_id`, `integration_account_id`, `entry_id`, `kind`, `candidate_game_id`, `target_user_game_id`, `payload jsonb` (≤ 2 KB), `status` | `UNIQUE(entry_id, kind)`; cliente só **SELECT** |
| `game_achievements` (catálogo) | `id`, `game_id`, `source`, `external_id`, `name`, `description`, `icon_url`, `hidden` | → `games` **CASCADE**; `UNIQUE(game_id, source, external_id)` (fase futura) |
| `game_store_data` (global, Fase 14A, ADR-069) | `game_id` PK, `developers[]`, `publishers[]`, `supports_windows/mac/linux`, `is_free`, `itad_game_id`, `itad_url`, `steam_checked_at`/`steam_status`, `itad_checked_at`/`itad_status` | → `games` **CASCADE**; só jogos do catálogo (RLS); cliente só **SELECT**, escrita só `service_role` por `prices_apply` |
| `price_observations` (global, Fase 14A) | `id`, `game_id`, `source` (`STEAM`/`ITAD`), `store` (slug), `country`, `currency`, `amount`, `regular_amount`, `discount_percent`, `is_free`, `url`, `observed_at` | → `games` **CASCADE**; `UNIQUE(game_id, source, store, country)`: guarda a última leitura (o histórico fica no ITAD); mesma regra de acesso |
| `price_lows` (global, Fase 14A) | `game_id`, `country`, `currency`, `amount`, `store`, `lowest_on`, `source` (`ITAD`), `observed_at` | PK `(game_id, country)`; → `games` **CASCADE**; mesma regra de acesso |

Também: `external_library_entries.app_type` (sugestão da fonte: demo, programa…; só vira tipo do jogo se o dono escolher) e `integration_accounts.steam_level`/`steam_account_created_at` (nível e idade da conta Steam, só leitura; sem avatar). `playtime_snapshots.integration_account_id` (FK **SET NULL**; um snapshot por jogo, fonte e dia; o Playnite grava uma soma só, as lojas ficam em `external_library_entries`). Lojas de PC novas (`ubisoft`, `ea`, `battlenet`, `itch`, `amazon`, `humble`) entram como filhas da família `pc` em `platforms`. Toda escrita é por RPC (`integration_upsert_account`, `import_stage_entries`, `import_review`, `import_resolve_entry`, `import_accept`, `import_resolve_suggestion`, `import_last_run`, `import_undo_last`, `disconnect_integration`, `game_import_sources`). **Fase 12.1 (ADR-065):** `import_link_record` (grava um lote de buscas no IGDB e reaplica o matching), `import_high_confidence` (título idêntico e ano igual: total e próximo lote), `import_igdb_reject` ("não é este") e `import_manual_games` (jogos manuais da biblioteca); `import_summary` ganha `igdb_pending` e `high_confidence`, `import_review` ganha `igdb`, `igdb_checked` e `high_confidence`. A ligação por appid/GOG usa `catalog_link_external_refs` (só service role). Tudo está em `private.personal_data_registry` (credenciais nunca exportadas).

---

## 13. Regras de `ON DELETE` (resumo)

| Situação | Regra | Motivo |
|---|---|---|
| `auth.users` → `profiles` → dados pessoais | **CASCADE** | exclusão de conta apaga tudo do usuário |
| Agregado pessoal → filhos (`user_games` → sessões, conclusões…) | **CASCADE** | só dispara no expurgo físico |
| Dado pessoal → catálogo (`user_games.game_id`, `wishlist_items.game_id`) | **RESTRICT** | jogo de catálogo não some; "remoção" é fusão |
| Dado → dimensões (`platforms`, `genres`) | **RESTRICT** (obrigatória) / **SET NULL** (opcional) | |
| Vínculos opcionais (`captures.completion_id`, `moment_id`, `primary_platform_id`) | **SET NULL** | o item continua existindo |
| Referência a outro usuário em conclusões (`participant_user_id`) | **SET NULL** + CHECK que força anonimização prévia | ADR-014/019 |
| Amizades, reações e comentários do usuário excluído | **CASCADE** | conteúdo do próprio usuário |
| Ledger → regras (`xp_events.rule_key`) | **RESTRICT** | regras são desativadas, nunca apagadas |
| `data_requests.user_id` | sem FK | prova de atendimento |

Exclusão lógica (lixeira) não usa FK: a RPC propaga `deleted_at` e `deleted_batch_id` aos filhos.

---

## 14. Visibilidade

| Entidade | Coluna própria | Herda de |
|---|---|---|
| perfil (`profile_bios`, seções) | `user_settings.*_visibility` | — |
| `user_games` | sim | biblioteca |
| `game_completions`, `game_moments`, `captures` | sim | `user_game` |
| `game_sessions`, `playtime_snapshots`, `user_game_status_events`, `user_game_achievements`, `user_game_platforms` | não | `user_game` |
| `completion_participants` (`GUEST`; `USER` pendente ou recusado) | — | somente o dono (ADR-014) |
| `completion_participants` (`USER` aceito) | — | quem lê a conclusão, só por `completion_confirmed_participants()`; bloqueio esconde (ADR-014, 9B) |
| `user_game_private_notes` | — | **nunca** visível a terceiros |
| `completion_notes` | — | **nunca** visível a terceiros (ADR-055) |
| `friendships` | — | só pelas RPCs, como cada um vê (ADR-056) |
| `collections` | sim | — |
| `wishlist_items` | sim | `wishlist_visibility` |
| `activities` | sim | fonte (nunca maior) |
| `user_platform_achievements`, `profile_showcase` | não | `achievements_visibility` |

**Visibilidade efetiva = a mais restritiva da cadeia.** Função `effective_visibility(...)` + `can_view(owner, visibility, viewer)` nas políticas (ADR-018).

---

## 15. Índices principais (Fase 1)

- `games`: GIN trigram em `normalized_title`; `(owner_user_id)`.
- `user_games`: `(user_id, status)`, `(user_id, server_seq)`, únicos parciais citados.
- `user_game_status_events`: `(user_id, local_date)`, `(user_game_id, occurred_at)`.
- `game_sessions`: `(user_id, local_date)`, `(user_game_id, local_date)`.
- `game_completions`: `(user_id, completed_on)`, `(user_game_id, completed_on)`.
- `game_moments`: `(user_id, occurred_on)`. `captures`: `(user_id, taken_on)`, `(user_game_id)`.
- Toda tabela [S]: `(user_id, server_seq)` para pull incremental.

---

## 16. Diagrama (Fase 1)

```mermaid
erDiagram
    profiles ||--|| user_settings : configura
    profiles ||--|| profile_bios : bio
    profiles ||--o{ user_roles : papeis
    profiles ||--o{ games : "jogos manuais"
    games ||--o{ game_external_refs : refs
    games ||--o{ game_relations : relaciona
    games }o--o{ genres : game_genres
    games }o--o{ platforms : game_platforms
    profiles ||--o{ user_games : possui
    games ||--o{ user_games : referenciado
    user_games ||--o| user_game_private_notes : notas
    user_games }o--o{ platforms : user_game_platforms
    user_games ||--o{ user_game_status_events : historico
    user_games ||--o{ game_sessions : sessoes
    user_games ||--o{ playtime_snapshots : "tempo por fonte"
    user_games ||--o{ game_completions : conclusoes
    game_completions ||--o{ completion_participants : participantes
    user_games ||--o{ game_moments : momentos
    user_games ||--o{ captures : capturas
    game_completions |o--o{ captures : opcional
    game_moments |o--o{ captures : opcional
    user_games ||--o{ user_game_achievements : "conquistas do jogo"
    profiles ||--o{ game_merges : fusoes
```

---

## 17. O que **não** existe no banco

- `sync_queue`: é estrutura do cliente (Dexie), fase Offline.
- Totais de playtime, ordinal de conclusão, "rejogando", estatísticas: **derivados**.
- Tokens de integração fora do Vault.
