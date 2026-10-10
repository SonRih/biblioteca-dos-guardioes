# Fase 1 — Banco (núcleo + jornada)

A Fase 0 está concluída (CI #1 verde). Você está autorizado a executar a **Fase 1** do `docs/13-ROADMAP.md`, e somente ela. O contrato é o `docs/04-MODELO-DE-DADOS.md` + ADRs 011–020, 027, 029, 030, 031 e 036.

## Decisões pendentes já respondidas pelo dono do produto

- **Escala de avaliação:** inteiro de 1 a 10 (`rating smallint`, CHECK 1–10, NULL = sem nota).
- **Uploads:** capturas até **10 MB**, avatares até **2 MB**; tipos aceitos JPEG, PNG e WebP (sem SVG, sem GIF). Limite aplicado no bucket do Storage, não só no cliente.
- **UUID v7:** função própria em migration (PG 17 em todos os ambientes), conforme ADR-020.
- **Rotação de segredos** do projeto em nuvem: segue pendente como ação manual, mas **não bloqueia** esta fase, porque a Fase 1 é 100% local.

## Como trabalhar: em 3 etapas, cada uma com PR

Trabalhe em branches curtas, uma por etapa, com Pull Request para a `main` (ADR-025). Em cada etapa: migrations + testes pgTAP + CI verde no PR → merge (squash) → próxima etapa. Não junte as três num PR só.

### Etapa 1A — Base, catálogo e conta (`feat/db-base-catalogo-conta`)
- função de UUID v7 + validação de versão dos IDs recebidos;
- enums da Fase 1; sequência `sync_seq`; triggers das colunas padrão de sync (doc 04 §2.2) e de imutabilidade dos eventos [E] (§2.3);
- catálogo: `platforms`, `genres`, `games`, `game_external_refs`, `game_relations`, `game_genres`, `game_platforms`;
- seed: plataformas (Steam, Epic, GOG, PlayStation, Xbox, Nintendo, Outra) e gêneros baseados na taxonomia do IGDB;
- conta: `profiles`, `user_settings`, `user_roles` + trigger que cria perfil e configurações (padrão PRIVATE) ao cadastrar usuário em `auth.users`;
- funções `has_role`, `can_view`, `are_friends` (retorna falso até a Fase Social);
- RLS e grants por coluna em tudo.

### Etapa 1B — Biblioteca e jornada (`feat/db-jornada`)
- `user_games`, `user_game_private_notes`, `user_game_platforms`, `user_game_status_events`, `game_sessions`, `playtime_snapshots`, `game_completions`, `completion_participants` (só convidado por nome), `game_moments`, `captures`, `user_game_achievements`, `game_merges`;
- todas as colunas exigidas pelas ADR-029 (sync) e ADR-031 (datas do fato, precisão, `local_date`/`tz`, `origin`);
- índices do doc 04 §15; `ON DELETE` do §13; visibilidade do §14.

### Etapa 1C — Regras (RPC) e Storage (`feat/db-rpcs-storage`)
- RPCs: `set_status`, `complete_game`, `merge_game`, exclusão e restauração da lixeira (30 dias), com as invariantes do doc 06 / ADR-012 e ADR-013;
- buckets de Storage (capturas e avatares) com políticas `{user_id}/…`, limites de tamanho e tipos acima.

## Testes obrigatórios (pgTAP)

- **A×B em todas as tabelas pessoais:** B não consegue SELECT, INSERT-como-A, UPDATE nem DELETE em dados privados de A. Anônimo não lê nada privado.
- **Inventário** (já existe): nenhuma tabela sem RLS, nenhuma view sem `security_invoker`.
- **Grants:** UPDATE direto em colunas protegidas (`status`, `user_id`, `created_at`, `row_version`, `server_seq`…) falha; status só muda por RPC.
- **Invariantes:**
  - COMPLETED exige ao menos uma conclusão ativa;
  - `hold_reason` só existe com ON_HOLD;
  - apagar a última conclusão de um jogo COMPLETED exige novo status na mesma chamada;
  - eventos [E] não aceitam UPDATE nem DELETE;
  - data parcial: `date_precision = UNKNOWN` ⇔ data nula;
  - sessão com duração entre 1 s e 24 h.
- **Idempotência:** reenviar a mesma mutação com o mesmo UUID não duplica nada.
- **UUID v7:** a função gera IDs v7 válidos e ordenáveis; ID que não é v7 é rejeitado.
- **Fusão:** `merge_game` reaponta a jornada sem perder histórico e é registrada em `game_merges`.
- **Storage:** B não lê nem grava em `{A}/…`; arquivo grande demais ou de tipo proibido é rejeitado.
- Regere os tipos do banco (`supabase gen types`) em `src/infrastructure/` (ou onde a ADR-026 indicar) e garanta que `pnpm typecheck` passa.

## Fora de escopo

Telas, autenticação na UI, cliente Supabase no app, wishlist, coleções, gamificação, social, integrações, `data_requests` (Fase 2), qualquer coisa no projeto Supabase em nuvem.

## Regras

- Migration aplicada é imutável: correções viram nova migration.
- Se o doc 04 tiver lacuna ou contradição, **pare e pergunte** antes de inventar estrutura; registre a resposta (doc 04 ou ADR).
- Não desative RLS, testes, lint ou strict para fazer algo passar.

## Ao terminar cada etapa

Resumo curto: PR (link), migrations criadas, número de testes pgTAP e status do CI.

## Ao terminar a fase

- lista de tabelas, funções e políticas criadas;
- total de testes pgTAP e resultado;
- lacunas encontradas no doc 04 e como foram resolvidas;
- doc 13 atualizado com a Fase 1 concluída.

Depois **pare**. A Fase 2 só começa com nova autorização.
