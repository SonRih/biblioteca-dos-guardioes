# Relatório — Fase 1: Banco (núcleo + jornada)

> Concluída em 2026-10-12. Escopo: `docs/PROMPT-FASE-1.md`; contrato: doc 04 + ADRs 011–020, 027, 029–031, 036, 037 e 038. 100% local; nada foi feito no projeto Supabase em nuvem.

## Entregas

| Etapa | Branch | PR | CI |
|---|---|---|---|
| 1A — base, catálogo e conta | `feat/db-base-catalogo-conta` | [#1](https://github.com/SonRih/biblioteca-dos-guardioes/pull/1) → `cd78e0f` | verde (segredos, app, banco) |
| 1B — biblioteca e jornada | `feat/db-jornada` | [#2](https://github.com/SonRih/biblioteca-dos-guardioes/pull/2) → `4672684` | verde (segredos, app, banco) |
| 1C — RPCs e Storage | `feat/db-rpcs-storage` | [#3](https://github.com/SonRih/biblioteca-dos-guardioes/pull/3) → `ff5b970` | verde (segredos, app, banco) |

### Migrations

1. `20261012120000_base.sql`: extensões (citext, pg_trgm, unaccent), schema `private`, enums, UUID v7, validadores, `sync_seq`, triggers [S]/[E].
2. `20261012120100_conta.sql`: perfil, bio, configurações, papéis, trigger de cadastro, funções de autorização.
3. `20261012120200_catalogo.sql`: catálogo e seed (7 plataformas, 23 gêneros do IGDB).
4. `20261012130000_jornada.sql`: biblioteca e jornada (12 tabelas).
5. `20261012140000_rpcs.sql`: RPCs de status, conclusão, lixeira e fusão.
6. `20261012140100_storage.sql`: buckets e políticas de Storage.

## Tabelas (23, todas com RLS)

- **Catálogo:** `platforms`, `genres`, `games`, `game_external_refs`, `game_relations`, `game_genres`, `game_platforms`.
- **Conta:** `profiles`, `profile_bios`, `user_settings`, `user_roles`.
- **Jornada [S]:** `user_games`, `user_game_private_notes`, `user_game_platforms`, `game_sessions`, `game_completions`, `completion_participants`, `game_moments`, `captures`, `user_game_achievements`.
- **Jornada [E]:** `user_game_status_events`, `playtime_snapshots`.
- **Auditoria:** `game_merges`.

## Funções

- **RPCs (`public`, SECURITY DEFINER, só `authenticated`):** `set_status`, `complete_game`, `trash_item`, `restore_trash`, `merge_game`.
- **Autorização e visibilidade (`private`):** `has_role`, `are_friends` (falso até a Fase Social), `can_view`, `profile_visibility`, `library_visibility`, `effective_visibility`, `can_view_user_game`, `default_visibility`.
- **Base (`private`):** `uuid_generate_v7`, `uuid_is_v7`, `is_valid_partial_date`, `is_valid_timezone`, `normalize_title`, `user_timezone`, `user_local_date`, `storage_image_allowed`.
- **Internas das RPCs (`private`):** `require_uid`, `lock_user_game`, `apply_status`, `assert_completed_has_completion`, `trash_table`.
- **Triggers (`private`):** `tg_sync_columns`, `tg_event_insert`, `tg_event_immutable`, `tg_touch_timestamps`, `tg_user_settings_sync`, `handle_new_user`, `tg_games_guard`, `tg_game_external_refs_catalog_only`, `tg_user_games_before_insert`, `tg_user_games_initial_status_event`, `tg_user_games_completed_invariant`, `tg_game_completions_completed_invariant`, `tg_check_user_game_parent`, `tg_check_completion_parent`, `tg_default_visibility`, `tg_game_sessions_local_date`, `tg_captures_before_write`.

## Políticas

- **51 em `public`.** Padrão: leitura pelo dono, ou por terceiros via `can_view` com a visibilidade efetiva (item ∧ `user_game` ∧ biblioteca), excluindo a lixeira; INSERT/UPDATE só como dono, com grants por coluna; nenhum DELETE físico pelo cliente. Somente o dono: `user_settings`, `user_roles`, `user_game_private_notes`, `completion_participants`, `game_merges`.
- **7 em `storage.objects`:** `captures_objects_{select,insert,delete_orphan}` e `avatars_objects_{select,insert,update,delete}`.

## Testes pgTAP — 422 em 13 arquivos (todos passando, local e no CI)

| Arquivo | Cobre |
|---|---|
| `000_inventario_seguranca` | tabela sem RLS, view sem `security_invoker`, materialized view |
| `001_inventario_funcoes` | SECURITY DEFINER sem `search_path`, EXECUTE para PUBLIC/anon, sequências |
| `002_grants` | retrato exato de grants de tabela e de coluna |
| `010_uuid_v7` | versão, variante, ordenação, rejeição de não v7 |
| `011_sync_e_eventos` | colunas [S] e imutabilidade [E] |
| `020_conta` | cadastro, A×B, anônimo, visibilidade do perfil, papéis |
| `030_catalogo` | seed, jogo manual, escrita no catálogo bloqueada, invariantes |
| `040_jornada_axb` | A×B e anônimo em todas as tabelas pessoais; visibilidade efetiva; lixeira |
| `041_jornada_invariantes` | colunas protegidas, invariantes, datas parciais, sessões, snapshots, capturas, idempotência, cascata |
| `050_rpcs_status_conclusao` | `set_status`, `complete_game`, replays, idempotência, isolamento |
| `051_lixeira` | `trash_item`/`restore_trash`, lotes, última conclusão, 30 dias |
| `052_fusao` | `merge_game` simples e com conflito, exceção auditada, idempotência |
| `060_storage` | buckets, A×B, tamanho, tipo, formato do caminho, leitura pela RLS |

## Decisões

- **ADR-037:** bio em `profile_bios`; o cadastro usa a metadata quando é válida, senão placeholder.
- **ADR-038:** schema `private`; nenhuma função para PUBLIC; grants explícitos com teste de retrato.
- **Doc 04 (registradas na própria seção):**
  - `ON_HOLD` ⇔ `hold_reason`;
  - status inicial declarado no INSERT, com evento por trigger;
  - padrões do servidor (visibilidade, `added_on`, `tz`/`local_date`, `storage_path`);
  - coerência dono × pai;
  - datas parciais sem default nas tabelas de evento do usuário;
  - participantes `GUEST` visíveis só ao dono;
  - regras das RPCs e da fusão;
  - Storage com limites no bucket e nas políticas.
- Decisões do dono no prompt: nota 1–10; captura 10 MB e avatar 2 MB; JPEG/PNG/WebP; UUID v7 próprio.

## Lacunas do doc 04 encontradas e como foram resolvidas

| Lacuna | Resolução |
|---|---|
| `bio` (privada) em `profiles` (legível por terceiros) | ADR-037: tabela `profile_bios` |
| De onde vêm `username`/`display_name` no cadastro | ADR-037: metadata válida ou placeholder |
| Onde ficam as funções internas | ADR-038: schema `private` |
| §14 diz que participantes herdam do `user_game`; ADR-014/doc 06 dizem que `GUEST` é dado privado do dono | o mais restritivo: só o dono (doc 04) |
| `added_precision` default `DAY` com `added_on` nulo viola a data parcial | servidor preenche `added_on` com a data local de hoje |
| `RESTRICT` em `user_games.game_id` e exclusão de conta | testado: a cascata funciona; contrato mantido |
| Total `MANUAL` não pode ser corrigido no mesmo dia (unicidade diária + [E]) | decisão aprovada: RPC `set_manual_playtime` na Fase 4, como exceção explícita e auditada (doc 04 §6) |

## Pendências para as próximas fases

- Job de expurgo após 30 dias (linhas + objetos via Storage API) e exclusão de conta ordenada (ADR-019): Fase 2.
- Reversão de fusão (`reverted_at`): Fase 4, com a UI de fusão.
- Usernames reservados (admin, suporte…): Fase 2 (nota do revisor).
- RPC `set_manual_playtime` (correção no mesmo dia do total `MANUAL`): Fase 4.
- Rotação de segredos do projeto em nuvem: ação manual do dono, ainda pendente.
- Teste de upload real pelo storage-api (HTTP): os limites do bucket são aplicados pelo serviço e não são exercitados no pgTAP.
