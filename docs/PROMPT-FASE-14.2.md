# Fase 14.2 — Companheiros, notas consolidadas e passado que conta

**Pré-requisito:** Fase 14.1 com merge. Você está autorizado a executar a **Fase 14.2**, e somente ela.

Retorno do dono ao usar o app com os dados reais dele (17/12/2026). O princípio é o do doc 17 §0: **o app é dele, para usar todo dia**. O que ele já viveu antes do app precisa aparecer tão bem quanto o que ele registra a partir de agora.

## Autorização e economia de uso

As mesmas regras das fases anteriores:

- Diante de dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas.
- Edições pontuais, com commit e push a cada parte estável.
- Migrations com carimbo **maior que a última** existente, grants explícitos, e o `db push` é do dono.
- Nada contra a nuvem.
- Data real em relatórios e no roadmap.
- Estatísticas seguem o **doc 18**: data do fato, precisão, nada inventado. Toda regra nova é numerada lá.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 14.2A — Salão dos Heróis: companheiros de jornada (`feat/salao-dos-herois`)

Hoje o formulário de conclusão só oferece **amigos do site** ou um nome solto. O dono joga com pessoas que **não usam o app** (ex.: SonecaDC, SamuraiK, Gih). Ele quer **cadastrar os companheiros uma vez** e escolhê-los sempre.

**Domínio** (ADR curta; doc 04):

- `companions`: os companheiros **do usuário**, com nome, apelido opcional, nota curta e cor/ícone opcionais.
  - Opcionalmente **ligado a um amigo do site**, se ele tiver conta.
  - Privado do dono, com RLS e unicidade por usuário + nome normalizado.
- Participantes por nome (`GUEST`) já existentes **viram companheiros** por migration idempotente, que junta nomes iguais (sem diferenciar maiúsculas e acentos) do mesmo usuário.
  - O participante de uma conclusão passa a referenciar o companheiro.
  - O texto "da época" é mantido no histórico.
- Regras de terceiros (ADR-014, 9B) continuam:
  - um companheiro ligado a um amigo do site segue o fluxo de marcação com aceite;
  - um companheiro só por nome nunca aparece para terceiros além do nome que o dono escolheu mostrar, conforme a visibilidade da conclusão.

**UI:**

- Página **"Salão dos Heróis"**, dentro de "Mais" e de Amigos:
  - lista de companheiros;
  - quantos jogos zerou com cada um e quais (clicáveis);
  - adicionar, editar, juntar dois e ligar a um amigo do site.
- **Formulário de conclusão:** seletor de companheiros com busca e "+ novo companheiro" ali mesmo. Amigos do site aparecem no mesmo seletor, marcados como "no app".
- **Importação da planilha (14.1):** a coluna "Com quem" casa com os companheiros pelo nome. Nomes novos viram companheiros, mostrados na prévia.
- **Modo:** se a linha tem companheiros e o **modo está vazio ou "solo"**, a prévia sugere **co-op** (online por padrão, com troca rápida para local). Isso evita casos como o do Brick by Brick, que entrou como solo.
- **Estatísticas:** "Com quem mais zerou" passa a usar companheiros, e cada nome é clicável.

### 14.2B — Nota consolidada do jogo (`feat/nota-consolidada`)

Exemplo do dono: Brick by Brick com 2 conclusões, nota 7 e depois 5. A visão geral mostra "Sem nota".

**"Sua avaliação" na visão geral:**

- Quando o dono **não deu** nota ao jogo, mostra a **média das notas das conclusões** ("6 · média de 2 conclusões").
  - Com meio ponto, conforme a 14.1.
  - Com o atalho "Usar como minha nota".
- Quando o dono deu nota ao jogo, ela vale, e a média aparece pequena ao lado.

**Regra:** nada é gravado sozinho. A média é **derivada**; registre no doc 18.

**Uso nos outros lugares:**

- Nos cards da Biblioteca, em Zerados e na tabela "Valeu a pena?", use a mesma regra (nota do jogo, senão média das conclusões).
- A estatística "nota média" usa a mesma regra, sem contar duas vezes.

### 14.2C — O passado conta: conclusões importadas nas estatísticas e na atividade (`feat/estatisticas-passado`)

Problema: as conclusões importadas têm **data** (dia, mês ou ano) e **tempo para zerar**. Mesmo assim, o mapa "Atividade em 2026" e as visões por mês só mostram o que foi registrado no app. Exemplo: em janeiro de 2026 o dono zerou Just Cause 3 (26/01) e Alan Wake (31/01), e nada aparece.

**Mapa de atividade:**

- Toda **conclusão com data de dia** conta como registro naquele dia, de qualquer origem, inclusive importada.
- Conclusões com precisão de mês ou ano ficam em "Fora do mapa" com contagem, como já acontece.
- O tooltip do dia lista o que aconteceu: "Zerou Alan Wake".

**Visão por mês e por período** (Estatísticas e Início):

- **Troque "dias ativos" por "jogos zerados no mês"** como métrica principal. O dono acha mais realista e útil. "Dias ativos" pode continuar como secundária.
- **"Tempo das conclusões do mês":** a soma do **tempo para zerar** das conclusões daquele mês, rotulada **"tempo para zerar dos jogos concluídos no mês"**.
  - Não é tempo jogado naquele mês e **não** é distribuído por dia (doc 18).
  - Fica em linha separada do "tempo registrado" (sessões e intervalos da Steam).
- Gráficos mensais: zerados por mês com barras, e o tempo das conclusões por mês em série separada.

**Página do jogo:** "Sem tempo de jogo declarado · 5 h nas conclusões" confunde. Mostre o resumo assim:

> Tempo real 0 h · Steam — · Para zerar: 6 h 20 (1ª) · 5 h (2ª)

**Todo número com a lista por trás** (backlog de 17/12): em Estatísticas, o número de zerados, co-op, por plataforma, por status etc. abre a **lista dos jogos**, cada um clicável.

### 14.2D — Primeira importação grande sem trabalho manual (`feat/revisao-em-lote`)

O dono testou com 14 linhas e já achou trabalhoso conferir uma a uma. Com centenas de jogos fica inviável.

**Tela "Revisar o que entrou"** depois de qualquer importação (Steam, Playnite, planilha):

- Uma **tabela editável em lote**: seleção múltipla e edição de status, modo, nota, plataforma, companheiros, tempo e visibilidade para todos os selecionados de uma vez, com desfazer.
- **Filtros prontos:** "sem nota", "sem tempo", "co-op sem companheiros", "manuais sem capa", "status Na fila com conclusão".
- **Correções sugeridas automaticamente**, aplicadas só quando o dono confirmar. Exemplos:
  - "3 jogos têm companheiros, mas estão como solo — mudar para co-op?";
  - "5 jogos têm conclusão, mas estão Na fila — marcar Concluído?".

**Testes:**

- pgTAP das RPCs de lote: só os jogos do dono, limites e idempotência.
- Vitest da tabela.
- Playwright: importação → revisar → corrigir 10 jogos em 3 cliques.

## Ao terminar

1. Escreva `docs/relatorios/FASE-14.2.md`, com prints (desktop e mobile) de:
   - Salão dos Heróis;
   - seletor de companheiros;
   - nota consolidada;
   - mapa com janeiro preenchido;
   - mês com zerados e tempo das conclusões;
   - número → lista;
   - revisão em lote.
2. Liste as migrations para o `db push`.
3. Atualize os docs 04, 06, 07, 18 e as ADRs.
4. Marque a Fase 14.2 no roadmap com a data real.
5. Abra o PR e faça o merge.

Depois **pare**.
