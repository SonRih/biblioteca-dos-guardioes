# ADR-074 — Revisar o que entrou: edição em lote com desfazer

- **Status:** APROVADA
- **Data:** 2026-12-18
- **Decisão de origem:** Fase 14.2 (`docs/PROMPT-FASE-14.2.md`), Etapa 14.2D
- **Relacionadas:** ADR-066 (marcos de biblioteca), ADR-068 (visibilidade na importação), ADR-070 (importador de zerados), ADR-071 (companheiros), doc 06

## Contexto

Com 14 linhas o dono já achou trabalhoso conferir uma a uma. Uma biblioteca de centenas de jogos importados (Steam, Playnite, planilha) fica inviável de revisar jogo por jogo, e as integrações só **sugerem**: quem decide é o dono.

## Decisão

1. **Tela "Revisar o que entrou"** (`/revisar`): tabela dos jogos de origem `IMPORT` do dono (`review_items`), com jogo, status, como jogou, nota (ou a média das conclusões, ADR-072), plataforma, companheiros, tempo e visibilidade; e **filtros prontos** com contagem: sem nota, sem tempo, co-op sem companheiros, manuais sem capa, Na fila com conclusão e solo com companheiros.
2. **Edição em lote** (`review_apply`): as mesmas mudanças para até 500 jogos escolhidos — status, como jogou, nota, plataforma, companheiros (somados a todas as conclusões, sem repetir por grafia), tempo para zerar, visibilidade e modelo do jogo. Só as chaves presentes mudam. O servidor só mexe em jogos **do dono** (os demais são descartados e contados em `skipped`), é **idempotente** (repetir não altera nada) e valida (nota de 1 a 10 em meio ponto; tempo ≥ 1 min; pausa exige motivo e fica no jogo).
3. **Regras que o lote respeita:** "Concluído" só em jogo com conclusão (os outros ficam como estavam e voltam em `blocked`); o evento de status usa a data da última conclusão, não "hoje"; o **tempo** só entra em jogo com **uma** única conclusão (com mais de uma seria adivinhar qual; volta em `ambiguous`); mudar de status por aqui nunca gera XP nem altera conclusões.
4. **Desfazer sem tabela nova:** `review_apply` devolve o estado anterior (jogo e conclusões, mais os participantes criados) e `review_undo` o restaura, só para jogos e conclusões do dono. O app mostra um aviso com "Desfazer". Companheiros criados no caminho permanecem no Salão (o dono pode apagá-los lá).
5. **Correções sugeridas, só com confirmação:** "N jogos têm companheiros, mas estão como solo — mudar para co-op online?" e "N jogos têm conclusão, mas estão Na fila — marcar Concluído?". O app mostra a pergunta e um diálogo de confirmação; nada é aplicado sozinho (CLAUDE.md: integrações sugerem, o dono declara).

## Consequências

- Migration `20261123090000_revisao_em_lote.sql` (`review_items`, `review_apply`, `review_undo`; sem tabela nova).
- Entradas: link "Revisar importados" na Biblioteca e "Revisar o que entrou" em Importar e conectar.
- Online-only: a revisão depende do servidor (como o Salão dos Heróis); o app não finge offline.
