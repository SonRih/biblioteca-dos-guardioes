# Relatório da Fase 14.2 — Companheiros, nota consolidada, passado que conta e revisão em lote

Data: 2026-12-18. Quatro etapas, cada uma com PR, CI verde e merge squash: 14.2A (#102), 14.2B (#103), 14.2C e 14.2D (com este relatório e o roadmap). Decisões: **ADR-071** a **ADR-074**.

## O que entrou

### 14.2A — Salão dos Heróis (ADR-071)
- **Companheiros** cadastrados uma vez (nome, apelido, cor, ícone, nota) e escolhidos num **seletor** ao registrar a conclusão: busca, "+ Novo companheiro" e amigos do app marcados "no app" (esses seguem o convite com aceite). Nome igual (sem diferenciar maiúsculas e acentos) reaproveita o cadastro.
- **Salão dos Heróis** (`/companheiros`, no menu "Mais"): lista com conclusões e jogos de cada um; página do companheiro com os jogos zerados juntos, editar, ligar a amigo, **juntar** duplicados (o histórico mantém o nome da época) e apagar só quem não tem conclusões.
- **"Com quem você mais zerou"** agrupa por companheiro e cada nome abre a página dele.
- **Importação:** "Com quem" casa com os companheiros; nomes novos aparecem na prévia ("Vão virar companheiros…"); com companheiros e sem modo, a prévia sugere **co-op online** (editável); reimportar completa o modo só de conclusão importada ainda solo.
- Os `GUEST` que já existiam viraram companheiros por backfill idempotente.

Prints: `img/f142-seletor-*.png`, `img/f142-salao-*.png`.

### 14.2B — Nota consolidada (ADR-072)
- Sem nota do dono, a página do jogo mostra "**6** · média de 2 conclusões" e o botão **"Usar 6 como minha nota"** (grava a média a meio ponto); com nota do dono, a média aparece pequena ao lado. **Nada é gravado sozinho.**
- Mesma regra na Biblioteca (card e ordenação por nota), Zerados/Salão da Fama, tabela "Valeu a pena?" e "nota média por jogo" (cada jogo uma vez; nunca soma a nota do jogo com a das conclusões).

Print: `img/f142-nota-consolidada-*.png`.

### 14.2C — O passado conta (ADR-073)
- **Mapa de atividade:** conclusão com data de **dia exato** conta como registro daquele dia, de qualquer origem, inclusive importada, **sem** precisar de "incluir importados". Mês e ano continuam em "Fora do mapa", com contagem. O tooltip do dia diz "Zerou Alan Wake".
- **Por mês e por ano:** a métrica principal passou a ser **jogos zerados**; "dias ativos" ficou como frequência. A tabela mensal traz jogos zerados, **tempo para zerar**, dias ativos e tempo registrado, em colunas separadas.
- **"Tempo para zerar dos jogos concluídos no mês"**: soma do tempo das conclusões do mês, em gráfico e linha separados do tempo registrado. Não é tempo jogado e **não é distribuído por dia**.
- **Página do jogo:** "Tempo real 0 h · Steam — · Para zerar: 6 h 20 (1ª) · 5 h (2ª)".
- **Todo número abre a lista dos jogos** (conclusões, jogos diferentes, primeiras vezes, replays, modo, tipo, plataforma), no mesmo período e filtros; cada jogo abre a página dele.

Prints: `img/f142-mapa-janeiro-*.png`, `img/f142-mes-zerados-*.png`, `img/f142-numero-lista-*.png`.

### 14.2D — Revisar o que entrou (ADR-074)
- **Tela `/revisar`** (links na Biblioteca e em Importar e conectar): tabela dos jogos que entraram por importação (Steam, Playnite, planilha) com status, como jogou, nota, plataforma, companheiros, tempo e visibilidade.
- **Filtros prontos com contagem:** sem nota, sem tempo, co-op sem companheiros, manuais sem capa, Na fila com conclusão, solo com companheiros.
- **Edição em lote** (até 500 por vez): status, como jogou, nota, plataforma, companheiros (somados às conclusões), tempo para zerar, visibilidade e modelo; só o que for escolhido muda. **Desfazer** no aviso logo após aplicar.
- **Correções sugeridas só com confirmação:** "10 jogos têm companheiros, mas estão como solo — mudar para co-op online?" e "N jogos têm conclusão, mas estão Na fila — marcar Concluído?".
- Regras do servidor: só jogos do dono, idempotente, "Concluído" exige conclusão, tempo só em jogo com uma conclusão, pausa fica no jogo, nada gera XP.

Prints: `img/f142-revisao-*.png`, `img/f142-revisao-lote-*.png`.

## Migrations (para o `db push`)
Em ordem: `20261119090000_companheiros.sql`, `20261120090000_import_modo_companheiros.sql`, `20261121090000_nota_consolidada.sql`, `20261122090000_estatisticas_passado.sql`, `20261123090000_revisao_em_lote.sql`. As pendentes das fases anteriores (`20261110090000` a `20261118090000`) entram no mesmo comando, se ainda não aplicadas.

## Para o dono fazer
1. `pnpm exec supabase db push`.
2. Conferir o **Salão dos Heróis**: os nomes que você já tinha digitado viraram companheiros; junte as grafias repetidas.
3. Reimportar o `jogos-zerados.csv`: com companheiros e sem modo, a prévia sugere co-op online.
4. Abrir **Estatísticas → Atividade** com o ano de 2026: janeiro com Just Cause 3 (26/01) e Alan Wake (31/01).
5. Abrir **Revisar o que entrou** e usar os filtros e as correções sugeridas.

Variáveis de ambiente: nenhuma. Secrets, quando houver, sempre com `supabase secrets set NOME=valor`, nunca `--env-file`. Edge Functions: nenhuma nova.

## Testes
- pgTAP completo (65 arquivos, 1708 testes): novos 323 (companheiros), 324 (importação), 325 (nota consolidada), 326 (passado nas estatísticas) e 327 (revisão em lote).
- Vitest (794 testes), ESLint, tsc e Prettier limpos.
- Playwright: `companheiros`, `nota-consolidada`, `estatisticas-passado` e `revisao-em-lote` em desktop e mobile; `social` ajustado ao seletor.
- A busca do IGDB e a Steam real seguem só no CI com simuladores (Edge Functions não rodam localmente).

## Riscos e decisões
- Companheiros e a revisão são **online-only** (como o Salão da Fama sem cache): sem rede, o app diz isso, não finge.
- Renomear um companheiro muda o nome nas estatísticas; o texto de cada conclusão no histórico fica como foi digitado.
- O mapa de quem importou muda: dias antigos passam a aparecer e a "maior sequência" pode crescer.
- Em jogo com mais de uma conclusão, o tempo em lote **não** é adivinhado: volta como "sem o tempo" no aviso.
- Companheiros criados por uma edição em lote que depois é desfeita permanecem no Salão; o dono pode apagá-los lá.
