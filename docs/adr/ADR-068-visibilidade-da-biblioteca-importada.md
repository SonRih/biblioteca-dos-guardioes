# ADR-068 — Visibilidade da biblioteca importada e pré-visualização honesta

- **Status:** APROVADA
- **Data:** 2026-12-17
- **Decisão de origem:** Fase 13.1 (hotfix), Etapas 13.1A e 13.1B
- **Relacionadas:** ADR-018 (visibilidade efetiva = a mais restritiva), ADR-035, ADR-061 (importação), doc 05, doc 12

## Problema

Dois amigos não viam a biblioteca um do outro. As importações (Steam, Playnite, planilha, aceitação de sugestões) criavam `user_games` e conclusões com `PRIVATE` fixo, ignorando `default_game_visibility` e `default_completion_visibility`, que a adição manual respeitava. Além disso, "Ver como os outros veem" abria o perfil com o próprio dono logado (a RLS do dono mostra tudo), e o perfil de um amigo vazio não dizia por quê.

## Decisão

### 13.1A — importação respeita o padrão
1. `import_accept`, `import_completions` e `import_resolve_suggestion` passam a usar `private.default_visibility(user, 'game' | 'completion')`, como a adição manual. "Privado por padrão" continua valendo: quem manteve o padrão `PRIVATE` importa privado.
2. **Nada é tornado visível em lote sem escolha do dono.** A migration não altera a visibilidade de nenhum item existente. Em vez disso, `import_visibility_overview()` conta os **candidatos**: `origin = 'IMPORT'`, `row_version = 1` (o dono nunca editou o item; qualquer UPDATE incrementa a versão) e visibilidade mais restrita que o alvo. O alvo é `least(padrão do dono, seção "biblioteca" do perfil)`: aplicar nunca passa do teto.
3. A Biblioteca mostra o aviso "N jogos importados estão como Só eu, mas o seu padrão é Amigos" com **Aplicar o padrão** (`apply_import_visibility_default()`, idempotente: o item deixa de ser candidato) e **Manter como está** (`dismiss_import_visibility_prompt()`). O aviso vale até a escolha (`user_settings.import_visibility_prompt_dismissed_at`). As RPCs agem só sobre quem chama.
4. **Visibilidade em lote** (`set_games_visibility(ids, visibility)`): só jogos do próprio dono, até 500 por chamada (o cliente divide), sempre com confirmação da quantidade. A leitura continua pela cadeia mais restritiva.
