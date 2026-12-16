# Relatório da Fase 12.1 — Importação que liga os jogos de verdade

Data: 2026-12-16. Duas etapas, cada uma com PR, CI verde e merge squash: #75 (12.1A) e #76 (12.1B). Este relatório e o roadmap vão no PR seguinte.

## O problema
O matching da Fase 12 só ligava ao catálogo jogos já importados do IGDB. Numa biblioteca real (centenas de jogos) com catálogo quase vazio, quase tudo caía em "sem par", e a saída era criar jogos manuais sem capa, gênero ou ano.

## O que entrou

### 12.1A — Procurar no IGDB os jogos sem par (#75, ADR-065)
- **Botão "Procurar no IGDB os N jogos sem par"** na revisão, com progresso ("15 de 30…"), "Pausar" e retomada. Emenda das ADR-061 e ADR-064; a distinção com a ADR-041 está registrada: "sem importar o IGDB em massa" vale para a busca, e aqui o dono pede explicitamente os jogos **da biblioteca dele**.
- **Com appid da Steam ou id do GOG:** o IGDB `external_games` resolve o jogo, ele é importado ao catálogo pelo mesmo caminho do `catalog-import` (capa, gêneros, plataformas, ano, relações; idempotente) e ligado por referência exata → **Já ligados**.
- **Sem id de loja** (Epic, Ubisoft, EA, manuais): busca por título normalizado, com ano e PC como desempate. O melhor resultado vira **sugestão lado a lado** (título, ano e capa do IGDB × o que você tem). O jogo só entra no catálogo quando você aceita.
- **Aceite:** "É este" / "Não é" / "Buscar outro", um a um; ou **"Aceitar as sugestões de alta confiança"** (título normalizado idêntico **e** ano igual), mostrando a contagem antes de confirmar.
- **Sem par** continua com "Buscar no IGDB" à mão e "Criar como jogo manual".
- **Planilha de zerados:** linhas "não encontradas" ganham "Procurar no IGDB"; escolher importa o jogo e a linha entra como Concluído declarado por você.
- **Jogos já criados à mão:** painel "Jogos criados à mão" sugere o vínculo; "É este" usa a fusão existente (`merge_game`, reversível, sem duplicar).
- **Robustez:** Edge Function `import-link`, lotes de 15 e sequenciais (o IGDB aceita ~4 requisições/s), 100 chamadas por usuário a cada 10 min, estado no banco (`igdb_checked_at`): página fechada ou IGDB fora do ar só interrompem, e o que já foi ligado fica salvo. Mensagens calmas.
- Nada altera status, conclusões, notas ou XP.

### 12.1B — Textos desatualizados (#76)
Landing ("O que já funciona" agora cita o Playnite com GOG/Epic e outras lojas, a Steam e a planilha de zerados), estado vazio de Conquistas ("Integrações chegam depois") e comentários antigos da wishlist e da aba Conquistas. Varredura em landing, termos, privacidade, Configurações e Saúde das conexões: o resto já estava correto desde a 12E.

## Migration (para o `db push`)
| Migration | O que faz |
|---|---|
| `20261109090000_import_igdb.sql` | Colunas `igdb_checked_at`/`igdb_candidate`; RPCs `import_link_record`, `import_high_confidence`, `import_igdb_reject`, `import_manual_games`; `import_summary`/`import_review`/`match_pending_entries` atualizadas; cota `link`. Grants explícitos, inclusive `service_role`. |

Ordem completa pendente na nuvem (se ainda não aplicadas): `20261104090000`, `20261105090000`, `20261106090000`, `20261107090000`, `20261108090000`, `20261109090000`. Um `supabase db push` aplica todas.

## Edge Functions para deploy
- **Nova: `import-link`** → `pnpm exec supabase functions deploy import-link`
- Já pendentes da Fase 12: `steam-sync` e `connections-health`.
- Usa os secrets que já existem (`IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET`). **Nenhuma variável nova.**

## O que o dono precisa fazer
1. `pnpm exec supabase db push`.
2. `pnpm exec supabase functions deploy import-link` (e as da Fase 12, se ainda não).
3. Confirmar que o IGDB está configurado em Configurações → Saúde das conexões ("Funcionando").
4. Importar o arquivo do Playnite ou sincronizar a Steam, abrir a revisão e clicar em **"Procurar no IGDB os N jogos sem par"**. Dá para pausar e continuar depois. Uma biblioteca com centenas de jogos leva alguns minutos (a função respeita o limite do IGDB).
5. Aceitar as sugestões de alta confiança, revisar as demais e importar com o status que quiser.

## Prints (`docs/relatorios/img/`, desktop e mobile)
- `150-igdb-antes` — resumo com todos os jogos em "sem par" (30 jogos, 0 ligados).
- `151-igdb-depois` — resumo "30 jogos · 15 já ligados ao catálogo · 10 sugestões · 5 sem par".
- `152-igdb-lado-a-lado` — sugestões lado a lado com alta confiança.

Observação: nos prints as capas do IGDB aparecem como a capa gerada, porque o IGDB é simulado e a imagem fictícia não existe no servidor real de imagens. Os dados são fictícios (`src/features/testing/fixtures/playnite-igdb-ficticio.json`).

## Testes
- **pgTAP:** `313_import_igdb` (sugestão não cria jogo, vínculo exato por referência da service role, reimportar mantém a sugestão, retomada, alta confiança, "não é", capa só do domínio do IGDB, isolamento entre usuários, anon sem acesso).
- **Vitest:** escolha do candidato, caso de uso do lote (exato por appid e GOG, título + ano, falha no meio do lote, retomada, aceite em lote), e a tela (progresso, IGDB fora do ar, lado a lado, aceite em lote com contagem, busca à mão, jogos manuais, planilha).
- **Integração (rodei localmente e no CI):** `import-link` com IGDB simulado: appid → catálogo com capa, título + ano → sugestão, retomada após falha, idempotência (sem jogos repetidos), cota (101ª chamada recusada), isolamento entre usuários.
- **Playwright (rodei localmente, desktop e mobile, e no CI):** arquivo fictício do Playnite → Procurar no IGDB → 15 ligados → alta confiança → "É este"/"Não é" → importar → Biblioteca com selos de loja.

## Decisões e limites
- **Epic:** o id do Playnite para a Epic não tem formato compatível com o do IGDB, então a Epic vai por título + ano (sugestão), não por vínculo exato. Não validado com o IGDB real.
- **Capa da fonte:** o Playnite e a Steam não trazem capa no que lemos; o lado "sua biblioteca" mostra a capa gerada do título.
- **Não validado contra o IGDB real:** as consultas `external_games` (fontes 1 e 5) e a busca por título seguem a documentação pública; só foram exercitadas no IGDB simulado.
- Uma execução local do E2E no mobile falhou uma vez com "Sem conexão agora" no meio do lote (enquanto eu editava arquivos e o runtime local das funções recarregava); repetida, passou, e passou nos dois projetos no CI. A tela se comporta como projetado: o que foi ligado fica salvo e é só continuar.
- O `pnpm db:test` completo local continua com falhas por dados antigos do meu banco; os arquivos 002, 310 a 313 passam, e o pgTAP do CI (banco limpo) passou.
