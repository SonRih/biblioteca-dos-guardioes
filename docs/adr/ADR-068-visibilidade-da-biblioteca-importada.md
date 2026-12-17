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

### 13.1B — pré-visualização honesta e estados claros
5. **Simulação no servidor.** `public_profile_state(p_user_id, p_as)` e `profile_preview_data(p_as)` aplicam a regra de `can_view` (doc 05) por **nível de leitor**: 0 = qualquer pessoa (só `PUBLIC`), 1 = amigo (`FRIENDS` e `PUBLIC`), 3 = o dono. `p_as` só existe para o próprio dono (`auth.uid() = dono`, senão 42501) e só aceita níveis **menores** que o do dono (`FRIENDS` ou `PUBLIC`): a simulação só restringe, nunca amplia. `profile_preview_data` não recebe `user_id`: lê sempre os dados de quem chama.
6. **"Visitante" continua sendo leitura real sem sessão** (cliente anônimo, a RLS de verdade); só o **amigo** precisa de simulação, porque o dono não pode virar amigo de si mesmo. O teste pgTAP 318 confere que o estado e as listas simulados são idênticos aos reais de um amigo e de um anônimo.
7. **Estados por seção** (`public_profile_state`, também para leitores reais, inclusive anônimos): `open` (a seção está aberta para este leitor), `visible` (quantos itens ELE vê) e `has_hidden` (existe algo que ele não vê). Nunca devolve o total do dono nem qualquer contagem de seção fechada. A tela diz "A biblioteca de Fulano é privada" (fechada), "Fulano ainda não compartilhou jogos com amigos" (aberta, tudo restrito) ou "Fulano ainda não tem jogos…" (vazio de verdade). Contagem exibida = jogos visíveis ao leitor; "Ver tudo" aparece sempre que houver mais que a prévia.
8. A faixa da pré-visualização é fixa no topo e traz o seletor "Ver como: Visitante (sem conta) · Amigo".

## Consequências

- Migrations `20261114090000_visibilidade_importacao.sql` e `20261115090000_perfil_previa.sql`; pgTAP `317` e `318`; Playwright `visibilidade`.
- `public_profile_state` é a única função nova liberada para `anon` (allowlist do teste 001).
- Coleções não aparecem no perfil público hoje; quando aparecerem, devem entrar no estado por seção.

