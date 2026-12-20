# ADR-077 — Biblioteca grande: páginas de 500, janela na tela e cenário de carga

- **Status:** APROVADA
- **Data:** 2026-12-19
- **Decisão de origem:** Fase 14.3 (`docs/PROMPT-FASE-14.3.md`), Etapa 14.3C
- **Relacionadas:** ADR-043 (limites das estatísticas), ADR-065 (procurar no IGDB em lote), ADR-074 (revisar o que entrou), doc 18 §7

## Contexto

O amigo do dono tem 1.474 jogos na Steam. Medido no CI com 1.500 jogos, 300 conclusões, 50 companheiros, 2.000 sessões e a Steam simulada com 1.474 apps (`scripts/library-load.mjs`):

- `my_library()` devolvia a biblioteca inteira numa chamada, e o PostgREST corta respostas em **1.000 linhas** (`max_rows`, igual ao padrão da nuvem). Quem tivesse mais de 1.000 jogos via só 1.000, **sem aviso**.
- A Biblioteca desenhava todos os cartões de uma vez; "Revisar o que entrou" mostrava os primeiros 500 sem como ver o resto; Zerados pedia até 5.000 linhas (cortadas em 1.000); o painel de valor pedia até 2.000 itens.
- O "Procurar no IGDB" em lote parava no limite de buscas com uma frase genérica.

## Decisão

1. **Nenhuma tela pede mais de 500 linhas de uma vez.**
   - `my_library(p_limit ≤ 500, p_after_created_at, p_after_id)`: páginas na ordem estável `(created_at, id)`; o app pede as páginas em sequência (o cache offline continua com a biblioteca inteira).
   - Zerados (conclusões e capturas) e conquistas de um jogo: páginas de 500 com `range` e ordem estável (`fetchPages`).
   - "Revisar o que entrou": páginas de 500 com "Carregar mais"; "Selecionar todos" pega até um lote (500).
   - `stats_library_value`: a lista de jogos vem em no máximo 500 (o painel já mostra "Mostrando X de Y"); os totais continuam sobre a biblioteca inteira.
2. **Janela na tela:** a Biblioteca desenha 120 jogos e mais 120 quando o fim da lista aparece (ou no botão "Mostrar mais"); outro filtro volta ao começo.
3. **Nenhuma RPC devolve tudo sem limite:** as listas novas têm teto; as estatísticas seguem a ADR-043 (agregados e listas com `limit`).
4. **Índices:** nenhum novo. O filtro por dono já usa índices existentes e o volume por dono (milhares) ordena em memória; sem `explain` que justifique, não se cria índice.
5. **Procurar no IGDB em lote:** no limite de buscas, a tela diz "312 de 1.474 procurados · continua em 1 min · você pode sair desta tela (o que já foi ligado fica salvo)" e continua sozinha depois da espera; "Pausar" continua valendo.
6. **Cenário de carga só local/CI:** `pnpm library:load` (recusa URL que não seja local) e o passo "Carga — biblioteca grande" no CI, só em branches `perf/` ou sob demanda (`workflow_dispatch`).
7. **CI:** as portas dos simuladores (54398 e 54399) ficam reservadas no kernel (estavam na faixa efêmera do Linux) e os simuladores esperam a porta liberar em vez de falhar.

## Consequências

- Migration `20261126090000_biblioteca_grande.sql` (`my_library` paginada, `stats_library_value` com no máximo 500 itens).
- O tempo para abrir a Biblioteca cresce com o número de páginas (3 pedidos para 1.500 jogos), mas cada pedido é pequeno e a primeira tela desenha só 120 cartões.
- `import_accept` das entradas sem par não cria jogos (é preciso ligar ou criar manual); a importação em massa de 1.474 jogos ligados fica para o teste real do dono.
