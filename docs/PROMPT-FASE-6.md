# Fase 6 — Estatísticas

A Fase 5 foi revisada e **aprovada** (relatório `docs/relatorios/FASE-5.md`; Jornada, Conclusões com replay e "com quem", Capturas, Conquistas e Hall da Fama aprovados). Você está autorizado a executar a **Fase 6** do `docs/13-ROADMAP.md`, e somente ela. Esta é a fase do **foco principal do produto** (doc 17): análise de dados da jornada.

## Autorização

Mesmas regras das fases anteriores: dúvida técnica → opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas. Pare só por decisão de produto real, CI vermelho que você não consiga corrigir ou ação manual do dono. Siga de uma etapa para a outra sem esperar.

**Economia de uso:** a fase anterior parou por limite de uso. Prefira edições pontuais de arquivo a scripts grandes de edição, não releia arquivos grandes sem necessidade e faça commit/push ao fim de cada parte estável (não deixe trabalho grande sem commit).

## Contrato

- `docs/18-ANALISE-DE-DADOS.md` é o contrato: dois níveis de apresentação (§2), visões (§3), **regras de correção 1–13 (§4)**, stream virtual (§5), RPCs (§6), custo (§7), **testes dourados como pré-requisito das telas (§8)**, biblioteca de gráficos (§9), segurança (§10). ADR-031 e o ajuste 2.2 (análise rica, visual acolhedor).
- Doc 12: paleta preto/grafite/âmbar, sem azul dominante, sem estética de dashboard corporativo. A densidade de informação é bem-vinda; a aparência administrativa não.
- Estatística é derivada e reconstruível; data do fato ≠ data do registro; tempo sem data nunca é rateado; estatística de terceiros só sobre o que é visível; `activities` e `xp_events` não são fonte.

## Observação de UX vinda da revisão da Fase 5

Na página de *Alan Wake* o cabeçalho diz "Sem tempo registrado" embora as conclusões tenham duração (14 h e 11 h). Duração de conclusão não é tempo de jogo (ADR-016), mas a tela não pode parecer contraditória. Resolva de forma honesta (por exemplo, "Sem tempo de jogo declarado · 25 h nas conclusões" ou um convite para declarar o total), sem somar automaticamente e sem rateio. Registre a decisão.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 6A — Fundação de dados (`feat/stats-fundacao`)
- **Testes dourados primeiro** (doc 18 §8): suíte pgTAP + Vitest com os casos obrigatórios (conclusão retroativa; precisões MONTH/YEAR/UNKNOWN; replay e conclusão antiga cadastrada depois; sessão às 23:30 em fusos diferentes; fusão manual → catálogo; item na lixeira; importação/`origin`; dono × amigo × anônimo vendo totais diferentes; jogo sem gênero/plataforma).
- `v_journey_events` (security_invoker) e as RPCs de agregação do doc 18 §6 (`stats_overview`, `stats_time`, `stats_completions`, `activity_heatmap`, `year_recap` e as demais que o doc pedir), SECURITY INVOKER, parâmetros validados, intervalo máximo e `statement_timeout`. Agregados em JSON, nunca linhas brutas.
- Leve para RPC as leituras do Hall da Fama/Início que hoje buscam até milhares de linhas no cliente (pendência da Fase 5), se isso simplificar.
- Medição: registre p95 local das RPCs com o seed de demonstração **ampliado** (gere um usuário de carga só local com alguns milhares de eventos). `user_stats_daily` só se a medição justificar (doc 18 §7); caso contrário, documente que não foi necessário.

### 6B — Área Estatísticas (`feat/stats-tela`)
- **ADR da biblioteca de gráficos** (doc 18 §9): compare 2–3 opções (ex.: Recharts, visx, uPlot, SVG próprio) por peso no bundle, acessibilidade, tematização e manutenção. Escolha e justifique. Carregue a área por rota lazy para não pesar o pacote inicial.
- Rota **Estatísticas** com filtros globais em search params (período, plataforma, gênero, status, modo) e as visões do doc 18 §3: panorama, tempo (por semana/mês/ano, top jogos, plataformas, gêneros, dia da semana/horário quando houver início), conclusões (por mês/ano, primeiras × replays, solo × co-op, com quem mais jogou, tempo médio para zerar, nota média), gêneros e plataformas (biblioteca × jogados × concluídos × tempo), backlog e pausas (tamanho ao longo do tempo, pausados por motivo e há quanto tempo, abandonados por período), marcos.
- Sempre mostrar o que ficou de fora ("+3 conclusões sem data", "tempo sem data só no total da vida").
- Gráficos acessíveis: título, descrição, tabela alternativa ou resumo textual, cores com contraste, nada que dependa só de cor, tooltips por teclado.
- Comparativo entre períodos (este ano × ano passado; este mês × mês passado).

### 6C — Crônica, mapa de atividade e resumo anual (`feat/stats-cronica`)
- **Início em estilo crônica** (doc 18 §2): frases-resumo da sua jornada recente ("Você zerou 2 jogos este mês…"), mantendo a Missão atual e os Últimos zerados; leve e acolhedor.
- **Mapa de atividade** (heatmap do ano) com camada opcional de minutos; dias com sessão, conclusão, momento, captura, status e conquista; filtro para esconder importações.
- **Resumo do ano** (`/estatisticas/ano/:ano`): composição das visões para o ano + comparação com o ano anterior, pensado para ser bonito de ver e, no futuro, compartilhável (não implemente o compartilhamento agora).
- Estatísticas no **perfil público** respeitando a visibilidade de "Estatísticas" do usuário (padrão "Só eu"): mostre só se permitido e só sobre itens visíveis ao visitante.

## Dados de demonstração

Amplie o seed só local para que as estatísticas fiquem críveis: sessões espalhadas por 2024–2026 com horários variados, conclusões em vários meses, pausas com motivos diferentes, alguns abandonos declarados, jogos em várias plataformas e gêneros.

## Testes

- Testes dourados (acima) são **pré-requisito** das telas.
- pgTAP: RPCs (A×B, anônimo, amigo simulado quando aplicável, parâmetros inválidos, intervalo máximo), `v_journey_events` com security_invoker (inventário).
- Vitest: filtros em search params, formatação de datas parciais, componentes de gráfico (resumo textual/tabela), crônica, mapa de atividade, resumo do ano.
- Playwright: abrir Estatísticas → filtrar por plataforma → números mudam; Resumo do ano carrega; perfil público não mostra estatísticas quando "Só eu".
- **Prints** (desktop e mobile): Estatísticas (panorama, tempo, conclusões, gêneros e plataformas, backlog e pausas), mapa de atividade, Resumo do ano, Início com crônica.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

Escreva `docs/relatorios/FASE-6.md` (com prints e as medições de desempenho), marque a Fase 6 no roadmap, PR e merge. Depois **pare**.
