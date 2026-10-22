# ADR-049 — Hall da Fama completo: detalhe, ordenações, estante e perfil público

- **Status:** APROVADA
- **Data:** 2026-10-22
- **Decisão de origem:** Fase 7, Etapa 7C (decisão técnica dentro do escopo autorizado)
- **Relacionadas:** ADR-013 (conclusões e ordinal), ADR-014 (participantes), ADR-018 (perfil público), ADR-023 (estado na URL), ADR-043 §10 (Hall no adaptador), ADR-046, doc 18

## Contexto

A Fase 5 entregou o Hall básico (por ano, filtros de ano, plataforma e modo). A Fase 7 pede o detalhe de cada jogo com a linha do tempo das conclusões, mais ordenações e o filtro por tipo, uma estante por ano com contadores vindos das RPCs da Fase 6 e o Hall no perfil público respeitando a visibilidade das conclusões.

## Decisão

1. **Detalhe** em `/hall-da-fama/:userGameId`, só leitura. Ele lê `getJourney` (a mesma porta da página do jogo) e monta a linha do tempo no domínio (`buildHallTimeline`): conclusões numeradas pela regra do ordinal (data do fato, desempate pelo registro), e para cada uma as capturas e os momentos com aquele `completion_id`. Para editar, o usuário vai à página do jogo. Nenhuma tabela ou coluna nova.
2. **Ordenações e agrupamento** ficam na URL (`ordem` = `recentes` | `nota` | `tempo` | `replays`, `agrupar` = `ano` | `nenhum`, `tipo` = `CompletionKind`). "Tempo" é a soma das durações informadas nas conclusões. Quem não tem nota ou tempo vai para o fim, e o empate segue a ordem "recentes". "Limpar filtros" mantém a ordem e o agrupamento, que são preferências de leitura.
3. **Estante por ano**: os contadores vêm de `stats_completions('year')` na vida toda. A série anual ganha `coop` (conclusões em `COOP_LOCAL` ou `COOP_ONLINE` naquele ano) com uma migration aditiva (`20261026090000_hall_estante.sql`): `create or replace` com a mesma assinatura e os mesmos grants, e nenhuma regra de período ou precisão muda. Escolher um ano na estante aplica o filtro `ano`. Se a RPC falhar, a estante some e o Hall continua completo.
4. **A lista do Hall continua no adaptador** (ADR-043 §10, limite de 5000 conclusões). Os contadores da estante saem do banco, então o cliente não conta milhares de linhas. Paginação fica para quando as medições mostrarem necessidade.
5. **Hall no perfil público**: `PublicProfilePort.getHall` lê `game_completions` com o cliente de quem olha. A RLS existente (`can_view_user_game` com a visibilidade da conclusão, do jogo e da biblioteca, a mais restritiva) decide o que aparece, e a lixeira fica fora. Só pedimos data, precisão, tipo e modo. Nota, tempo e notas não são exibidos no perfil, mas são visíveis pela API para quem pode ler a conclusão (doc 04: `notes`, `rating` e `duration_seconds` são visíveis junto com a conclusão). Plataforma não é pedida; participantes são só do dono (ADR-014) e capturas seguem a própria RLS. O perfil mostra até 12 jogos com "Zerado N×" contando só as conclusões visíveis. Sem nada visível, a seção não aparece. Não há nova RPC nem nova seção de visibilidade: a visibilidade das conclusões já é a configuração que vale.

## Consequências

- O contrato de `stats_completions` cresce de forma compatível: `series[].coop`. O doc 18 e os testes dourados foram atualizados.
- pgTAP `192_hall`: série anual com co-op, B e anônimo só com conclusões PUBLIC, biblioteca privada esconde tudo, lixeira fora, B sem acesso à estante de A.
- Um amigo vê, no perfil, o recorte FRIENDS que a RLS já libera hoje. Isso não muda nada no social (Fase 9).
