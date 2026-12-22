# Relatório da Fase 14.3 — Planilhas de verdade, busca precisa e biblioteca grande

Data: 2026-12-22. Cinco etapas, cada uma com PR, CI verde e merge squash: 14.3A (#108), 14.3B (#109), 14.3C (#110), 14.3D (#112) e 14.3E (#113). Decisões: **ADR-075** a **ADR-078**.

O executor parou depois de abrir o #110 com CI verde. O revisor conferiu a migration da 14.3C e fez o merge em 22/12, e escreveu este relatório a partir dos PRs, das ADRs e das migrations.

## O que entrou

### 14.3A — Planilhas reais e dificuldade (ADR-075; doc 18 regra 32)

| Formato real | Antes | Agora |
|---|---|---|
| `Data` = `16/12/26` | linha recusada | 16/12/2026 (`aa` ≤ ano atual → 20aa; `mm/aa` também) |
| `co-op` = `TRUE/FALSE` | virava companheiro "TRUE" | caixa de seleção detectada pelo conteúdo; nunca vira nome nem observação; `TRUE` → co-op (online sugerido) |
| `100%` = `TRUE` | ignorada | tipo 100% |
| `[feat. Ana, Beto]` no texto | ficava no tipo | vira companheiros (com a coluna "Com quem", sem repetir) |
| `Complete o Modo Carreira` | 100% | História (verbos não marcam 100%) |
| `Console` = `PS2`, `X360`, `DSi` | família (`playstation`) | console específico (`ps2`, `xbox-360`, `ds`); sem par, a prévia oferece criar a plataforma personalizada |
| `Jogo` com 🔁 no fim | título com emoji | emoji e símbolos das pontas removidos |
| `Lanç.` | ignorada | ano de lançamento, usado para casar com o catálogo/IGDB |
| `Dificuldade` | ignorada | campo novo da conclusão |
| `Publisher`, `Review`, `Missão` | ignoradas | ignoradas por padrão; "Juntar na observação" opcional |
| mesmo jogo em várias linhas | — | um jogo com várias conclusões; linha idêntica (jogo, data, precisão) fica de fora |

- **Prévia de 300 linhas:** resumo por situação, problemas no topo, filtros, "Confirmar as N sugestões", 100 por vez.
- **Dificuldade** (`game_completions.difficulty`, até 40 caracteres, segue a visibilidade da conclusão): formulário, importação (completa a vazia sem sobrescrever) e Estatísticas → "Por dificuldade".
- **Segurança:** `import_completions` passa a aceitar só plataformas do catálogo ou do próprio dono. Antes, o slug `custom-…` de outra pessoa podia casar.
- Testes: Vitest com fixture fictícia de 41 linhas, pgTAP `328_planilha_real`, Playwright `importar-planilha-real`.

### 14.3B — Busca precisa (ADR-076)

- **"hollow knight"** não traz mais Batman: Arkham Knight. Com 2 ou mais palavras de 3+ letras, todas precisam estar no título (palavra ou começo de palavra), com tolerância a um erro de digitação ("hollw knight" acha). Termos curtos ("zelda", "gta v", "re 4") continuam por "contém" e semelhança.
- Ordem: exato → começa com o termo → todas as palavras → semelhança.
- **Homônimos do IGDB** (os dois "Hollow Knight Silksong"): vira um resultado só quando só um é reconhecível (plataforma e ano); o vazio vai para "Edições e extras". Remakes homônimos completos (RE4 2005 × 2023) continuam separados. Vale também para o "Procurar no IGDB" das importações.
- Testes: pgTAP `329_busca_precisa`; Vitest do matching.

### 14.3C — Biblioteca grande (ADR-077)

- **Bug real encontrado:** `my_library()` devolvia tudo numa chamada e o PostgREST corta em 1.000 linhas. Quem tivesse mais de 1.000 jogos (o amigo do dono tem 1.474) veria só 1.000, sem aviso. Agora é paginada em 500, na ordem `(created_at, id)`.
- Biblioteca desenha 120 cartões e mais 120 na rolagem. Zerados, capturas, conquistas e "Revisar o que entrou" em páginas de 500. Valor da biblioteca com lista de no máximo 500 (totais sobre tudo).
- "Procurar no IGDB" em lote: "312 de 1.474 procurados · continua em 1 min · você pode sair desta tela", e continua sozinho.
- Cenário de carga só local/CI (`pnpm library:load`, recusa URL não local): 1.500 jogos, 300 conclusões, 50 companheiros, 2.000 sessões e Steam simulada com 1.474 apps.
- CI: portas 54398/54399 reservadas; a falha intermitente da Steam simulada está resolvida.
- Nenhum índice novo (sem `explain` que justificasse).

### 14.3D — Anos lado a lado e consoles (ADR-078; doc 18 regras 33 e 34)

- **Anos lado a lado:** um cartão por ano com jogos zerados, tempo para zerar, co-op e 100%; abre a retrospectiva do ano. "Sem data" à parte.
- **Consoles:** grade com ícone genérico da família (arte própria, sem logos), zerados e tempo para zerar; o número abre a lista.
- O que já existia não foi refeito.

### 14.3E — Textos legais finais

- `/privacidade` e `/termos` sem aviso de rascunho: responsável Richard Souza, contato bibliotecadosguardioes@gmail.com, idade mínima 16 anos, integrações só a pedido, exportação/lixeira/exclusão, nada vendido nem usado para publicidade.
- A configuração do Google não foi mexida. **Publicar o app OAuth do Google agora é tarefa do dono.**

## Para o dono aplicar

1. No PC novo, criar `supabase\.env` com `SUPABASE_AUTH_EXTERNAL_GOOGLE_ENABLED=false` (o arquivo local se perdeu na formatação de 18/12; sem ele a CLI não lê o `config.toml`). Só afeta o ambiente local.
2. `pnpm exec supabase db push` — migrations: `20261124090000_planilha_real`, `20261125090000_busca_precisa`, `20261127090000_estatisticas_anos_consoles`, `20261128090000_biblioteca_grande`.
3. `pnpm exec supabase functions deploy` (mudaram `catalog-search` e `import-link`, pelo código compartilhado de busca).

**Até o `db push`, o site no ar já tem o código da 14.3 e falha em telas que usam as funções novas** (Biblioteca paginada, salvar conclusão com dificuldade).

## Pendências e riscos

- **Medições de desempenho em números** (antes e depois) não foram registradas pelo executor; ficam para o teste real do dono.
- **Prints** da prévia de 40 linhas, da busca e das Estatísticas não foram gerados nesta fase (só `f143-privacidade` e `f143-termos` sob `E2E_SCREENSHOTS=1`).
- O teste grande com a Steam (1.474 jogos) e a planilha real do amigo continua pendente, numa conta de teste.
