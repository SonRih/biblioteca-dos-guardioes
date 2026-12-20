# ADR-078 — Anos lado a lado e consoles nas Estatísticas

- **Status:** APROVADA
- **Data:** 2026-12-19
- **Decisão de origem:** Fase 14.3 (`docs/PROMPT-FASE-14.3.md`), Etapa 14.3D
- **Relacionadas:** ADR-043 (estatísticas), ADR-067 (plataformas personalizadas), ADR-073 (o passado conta), ADR-075 (dificuldade), doc 18 regras 31 a 34

## Contexto

A planilha do amigo do dono tem um painel com os anos lado a lado e um quadro por console. O app já tinha a retrospectiva do ano, "Mais rejogados", "Com quem você mais zerou", "Solo × co-op", "Tipo de conclusão" e "Plataforma"; nada disso foi refeito.

## Decisão

1. **Anos lado a lado** (`stats_completion_years`): uma faixa com um cartão por ano que tem conclusões, do mais recente ao mais antigo, com **jogos zerados** (conclusões), **tempo para zerar** somado (o declarado nas conclusões; não é tempo jogado), **co-op** e **100%**. Dia, mês ou só o ano entram no ano; as sem data ficam num cartão "Sem data". A faixa é a vida toda (o período da página não se aplica); plataforma, gênero, status, modelo e importados valem. O cartão abre a retrospectiva daquele ano; "Sem data" abre a lista.
2. **Consoles**: uma grade com um cartão por console usado nas conclusões do período (`stats_completions_platforms` passa a devolver o tempo para zerar somado, o slug e a família). Ícone **genérico** da família, desenhado no app (computador, console de mesa, portátil, outro), **sem logos de marcas**; plataformas personalizadas usam o ícone "outro". Cada número abre a lista (grupo `platform`).
3. **Dificuldade**: o bloco "Por dificuldade" da 14.3A (ADR-075, regra 32).
4. `stats_completion_games` ganha o grupo `year` (chave `AAAA`; vazia = sem data).

## Consequências

- Migration `20261127090000_estatisticas_anos_consoles.sql`.
- Sem tabela nova: tudo é derivado das conclusões (doc 18: estatísticas reconstruíveis).
