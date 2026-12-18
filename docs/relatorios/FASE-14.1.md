# Relatório da Fase 14.1 — Planilha de zerados sem retrabalho e vínculo com o IGDB

Data: 2026-12-17. Duas etapas: 14.1A (#100, CI verde, merge squash) e 14.1B (este PR, com o relatório e o roadmap). Decisão registrada na **ADR-070**.

## O que entrou

### 14.1A — planilha de zerados completa (#100)
- **Colunas novas:** Tempo (ex.: `12h30`, `45min`), Tipo (principal, 100%, extra…) e "Com quem" (vários nomes separados por `;`, `,` ou `+`). Há texto didático na tela e o botão **Baixar planilha de exemplo**.
- **Marcar como Concluído:** jogos que já estavam na biblioteca passam a Concluído **com a confirmação do dono** (caixa marcada por padrão; jogos Abandonados ou Em pausa recebem aviso). Nada muda sem confirmar.
- **Notas com meio ponto** (1 a 10, passo 0,5): `user_games.rating` e `game_completions.rating` viraram `numeric(3,1)`. A nota da planilha só vai para o jogo se ele ainda estiver **sem nota**.
- **"Já registrada — completar dados":** reimportar a mesma planilha não duplica; só **preenche o que está vazio** (tempo, nota, tipo, plataforma, observação, parceiros).
- **IGDB na prévia:** cada linha sem par é procurada automaticamente; botão "Buscar <título> no IGDB" e "Criar como jogo manual" por último.
- **Resumo no formato pedido:** "Pronto: 14 conclusões: 9 jogos novos, 5 que já estavam na biblioteca agora estão Concluído, 12 com nota, 14 com tempo, 4 com parceiros."

Prints: `img/f141-previa-*.png`, `img/f141-resumo-*.png`, `img/f141-completar-*.png` (desktop e mobile).

### 14.1B — Vincular ao catálogo com IGDB (este PR)
- Em **Vincular ao catálogo** (página do jogo manual) a busca passou a usar o mesmo motor de "Adicionar jogo": **Na sua biblioteca, Catálogo e Do IGDB**, com edições e extras. O campo **abre preenchido com o título** e já mostra resultados.
- **Escolher um resultado do IGDB** abre a confirmação lado a lado (capa, gêneros, ano), importa o jogo para o catálogo e funde com a fusão existente (reversível, sem perder sessões, conclusões, notas, capturas).
- **Busca ampla:** ignora acento, pontuação e ™/®/©, e tenta até 4 variações explícitas, uma por vez, só quando a anterior não acha nada. Exemplo: "Marvel's Spider-Man: Miles Morales" acha "Spider-Man Miles Morales".
- **Aviso na Biblioteca:** "N jogos cadastrados à mão podem ter capa e dados oficiais" + **Procurar no IGDB**, que abre o painel da 12.1 e já procura. Cada vínculo continua pedindo "É este".

Prints: `img/f141-vincular-*.png` (campo preenchido e resultados do catálogo) e `img/f141-aviso-biblioteca-*.png`. **O print dos resultados "Do IGDB" não foi gerado:** ele depende das Edge Functions, que não rodam localmente; o e2e que cobre esse fluxo roda no CI.

## Migrations (para o `db push`)
`20261118090000_import_zerados_completo.sql` (nota com meio ponto e `import_completions` v3). As pendentes das fases anteriores (`20261110090000` a `20261117090000`) entram no mesmo comando, se ainda não aplicadas. Não há migration na 14.1B.

## Para o dono fazer
1. `pnpm exec supabase db push`.
2. Reimportar o **mesmo `jogos-zerados.csv`** para corrigir as 14 conclusões:
   1. Acrescente ao CSV as colunas **Tempo**, **Tipo** e **Com quem** (ou use a planilha de exemplo da tela como guia).
   2. Configurações → Importar e conectar → Planilha de zerados → envie o arquivo → "Ver a prévia".
   3. Confira que as linhas existentes aparecem como **"Já registrada — completar dados"** e mantenha **"Marcar como Concluído"** marcado nos jogos que você quer concluídos.
   4. Escolha o par do IGDB onde houver e importe. O resumo deve dizer algo como "14 conclusões: 9 jogos novos, 5 … agora estão Concluído, … com tempo, … com parceiros". Nada é duplicado.
3. Na Biblioteca, use o aviso dos jogos cadastrados à mão para ligá-los ao IGDB.

Variáveis de ambiente: nenhuma. Secrets, quando houver, sempre com `supabase secrets set NOME=valor`, nunca `--env-file`. Edge Functions: nenhuma nova.

## Testes
- 14.1A: pgTAP completo (60 arquivos, 1619 testes), Vitest, tsc, ESLint, Prettier e e2e `importar-zerados-completo`/`importar-zerados`; CI verde no #100.
- 14.1B: Vitest 767 passando (busca ampla, vínculo pelo IGDB, aviso da Biblioteca); tsc, ESLint e Prettier limpos; e2e local `biblioteca` (vínculo com o catálogo, desktop e mobile). O e2e novo `catalogo` ("vincular pelo IGDB traz a capa e mantém a conclusão") depende do IGDB simulado e roda só no CI.

## Não validado / riscos
- Nada foi testado contra o IGDB real; o fluxo do IGDB só foi exercitado com o simulado no CI.
- A busca ampla faz até 4 chamadas ao IGDB quando nada é achado; fica dentro da cota da função de busca.
- Importações antigas não ganham tempo, tipo ou parceiros sozinhas: só ao reimportar a planilha.
