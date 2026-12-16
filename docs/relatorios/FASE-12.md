# Relatório da Fase 12 — Importação e integrações

Data: 2026-12-16. Cinco etapas, cada uma com PR, CI verde e merge squash: #68 (12A), #69 (12B), #70 (12C), #71 (12D) e #72 (12E). Este relatório e o roadmap vão no PR seguinte.

## O que entrou

### 12A — Prateleira maior na landing (#68)
A prateleira de caixas de jogos do topo da landing ficou maior, em duas fileiras, com profundidade, reflexo e luz âmbar. Antes e depois em `docs/relatorios/img/130-landing-antes-*` e `131-landing-depois-*`.

### 12B — Fundação das integrações (#69, ADR-061)
- **Banco:** `integration_accounts`, `integration_credentials` (sem acesso do cliente), `external_library_entries`, `import_runs`, `import_suggestions` e `playtime_snapshots.integration_account_id`; RLS por dono e grants explícitos (inclusive `service_role`); tudo no registro de dados pessoais (LGPD). Seis lojas de PC novas (Ubisoft Connect, EA app, Battle.net, itch.io, Amazon Games, Humble).
- **Regras no servidor:** matching por referência exata, e título + ano só como sugestão; o mesmo jogo em duas lojas é **um** jogo com duas plataformas; jogos importados nascem privados, com `origin = IMPORT`, sem XP; status inicial escolhido pelo dono (nunca "Concluído"); "concluído" e favorito da fonte viram sugestões; reimportar não duplica; desconectar mantém os dados.
- **Tela "Importar e conectar"** (Configurações + atalho na Biblioteca): resumo ("312 jogos · 260 já ligados ao catálogo · 30 sugestões · 22 sem par"), revisão por abas, escolher o status, sugestões e **desfazer a última importação**.
- **Selos de loja** nos cartões da Biblioteca e **tempo por fonte e por loja** na página do jogo (o Playnite agrega e fica fora do total quando existe fonte específica).

### 12C — Importação do Playnite (#70, ADR-062)
Exportação pelo **script do próprio Playnite** (Interactive SDK PowerShell, API oficial; não lemos arquivos internos). Arquivo lido no navegador, validado com Zod (8 MB, 20 000 linhas, lotes de 200), linhas inválidas listadas e arquivo descartado. Cada loja vira uma plataforma.

### 12D — Planilha de zerados em CSV (#71, ADR-063)
Mapeamento de colunas, datas completas, mês/ano ou só o ano (a precisão é preservada), prévia linha a linha (na biblioteca / sugestão / não encontrado / já registrada) e confirmação. Conclusões com `origin = IMPORT`, sem XP; jogo novo entra como Concluído declarado na tela; reimportar não duplica; dá para desfazer.

### 12E — Steam (#72, ADR-064)
Edge Function `steam-sync`: conecta por SteamID64, link ou nome (sem senha), lê `GetOwnedGames`, liga ao catálogo por appid via IGDB `external_games`, grava o tempo como fonte `STEAM`, com cota por usuário, uma nova tentativa com espera curta, erros claros (perfil privado, não encontrado, instável, limite) e **saúde da conexão** (Steam disponível / sem credencial / instável). Política de privacidade atualizada.

## Migrations (em ordem)
| Migration | O que faz |
|---|---|
| `20261104090000_sync_offline.sql` | Fase 10 (se ainda não aplicada) |
| `20261105090000_sessao_pausa.sql` | Fase 11B (se ainda não aplicada) |
| `20261106090000_integracoes.sql` | 12B |
| `20261107090000_import_zerados.sql` | 12D |
| `20261108090000_steam_sync.sql` | 12E |

## Variáveis de ambiente / segredos
- `STEAM_WEB_API_KEY` — **só nos secrets das Edge Functions**; nunca no repositório ou no app. Não foi criada por mim.
- `STEAM_API_URL` — só CI/E2E (Steam simulada). Em produção fica vazia.

## O que o dono precisa fazer
Em linguagem simples, nesta ordem:

1. **Aplicar as migrations na nuvem.** No terminal do projeto, com o projeto ligado ao Supabase da nuvem, rode `pnpm exec supabase db push`. Ele aplica as que faltam, na ordem da tabela acima.
2. **Criar a chave da Steam.** Entre em <https://steamcommunity.com/dev/apikey> com a sua conta Steam, informe o domínio do site (o endereço onde o app roda) e aceite os termos. Copie a chave e **não a mostre a ninguém**. Os termos da Steam pedem que a chave seja pessoal e confidencial.
3. **Guardar a chave no servidor.** Rode `pnpm exec supabase secrets set STEAM_WEB_API_KEY=<sua chave>` (no ambiente de staging e depois no de produção). Para testar no seu computador, coloque a mesma linha em `supabase/.env.local` (arquivo que nunca vai para o Git).
4. **Publicar as funções novas.** Rode `pnpm exec supabase functions deploy steam-sync` e também `pnpm exec supabase functions deploy connections-health` (ela agora mostra a Steam). Como o IGDB também é usado para ligar os jogos, confira que `IGDB_CLIENT_ID` e `IGDB_CLIENT_SECRET` já estão nos secrets.
5. **Deixar os jogos da Steam visíveis.** Na Steam: Perfil → Editar perfil → Configurações de privacidade → **Detalhes de jogos: Público**. Depois de sincronizar, pode voltar para privado.
6. **Conectar.** No app: Configurações → Importar e conectar → Steam: cole o link do seu perfil e clique em "Conectar e ler a biblioteca". Revise, escolha o status e importe.
7. **Exportar do Playnite.** No Playnite (modo Desktop): menu principal → Extensões → **Interactive SDK PowerShell**; cole o script que aparece na tela "Importar e conectar → Playnite" e dê Enter; o arquivo `playnite-biblioteca.json` aparece na Área de Trabalho. No app, escolha esse arquivo, envie, revise e importe. **Se o script apontar algum erro, me avise: ele não pôde ser testado num Playnite real.**
8. **Planilha de zerados.** Exporte a planilha como CSV (ou cole as linhas), confira as colunas, veja a prévia e importe.

## Prints (`docs/relatorios/img/`, desktop e mobile)
- `130-landing-antes` e `131-landing-depois` — 12A.
- `140-importar-fontes` — tela inicial (Steam e Playnite).
- `141-importar-resumo-revisao` — resumo e revisão do arquivo do Playnite.
- `142-importar-sem-par` — jogos sem par.
- `143-biblioteca-selos-de-loja` — Biblioteca com selos de loja.
- `144-jogo-tempo-por-fonte` — jogo com tempo por fonte e por loja.
- `145-importar-zerados-previa` — prévia da planilha.
- **Steam conectada:** não há print. A Steam simulada só existe no CI; o print mostra o cartão de conexão (`140`). O fluxo conectar → sincronizar → tempo da Steam no jogo é coberto pelo E2E `e2e/steam.spec.ts` no CI.

Os arquivos de exemplo são fictícios (`src/features/testing/fixtures/`), nunca a sua biblioteca.

## Testes
- **pgTAP:** `310_integracoes` (RLS/grants para dono, outro usuário, anon, service role; credenciais sem acesso; idempotência; mesmo jogo em duas lojas; sem XP; desconectar mantém dados; desfazer), `311_import_zerados`, `312_steam_refs`, e os snapshots `002`/`030` atualizados.
- **Vitest:** parser do Playnite (linhas malformadas, limites, lojas desconhecidas), parser de CSV e datas parciais, tela de importação (resumo, status, sugestões, desfazer, Steam), cliente e caso de uso da Steam sem rede.
- **Integração (CI):** `steam-sync` com Steam e IGDB simulados (JWT, cota, perfil privado, instável, idempotência, isolamento entre usuários, sem XP).
- **Playwright (CI):** Playnite → revisão → aceite → selos + "Tenho esse jogo?"; CSV de zerados → Zerados atualizado → reimportar → desfazer; Steam simulada → conectar → sincronizar → tempo da Steam no jogo.

## Decisões
ADR-061 (fundação), ADR-062 (Playnite por script oficial), ADR-063 (CSV de zerados) e ADR-064 (Steam). Termos da Steam Web API lidos e resumidos no doc 08: limite de 100 000 chamadas por dia por chave, chave pessoal e confidencial, dados só a pedido do usuário e para uso dele, política de privacidade informando o que se guarda, sem sugerir afiliação com a Valve. A página dos termos diz "última atualização julho de 2010": vale reconferir no formulário da chave.

## Riscos e pendências
- **Não validado contra serviços reais:** o script do Playnite (sem Playnite instalado) e as chamadas da Steam (sem chave). Ambos seguem a documentação pública e são cobertos por fixtures e por servidores simulados.
- **Matching da Steam depende do catálogo:** só liga ao catálogo jogos que já foram importados do IGDB; o resto fica "sugestão" ou "sem par" (dá para criar como jogo manual). Importar do IGDB em lote ficou de fora de propósito (não criamos catálogo em massa).
- **Sincronização diária automática da Steam:** adiada; hoje é "Sincronizar agora".
- **Desfazer conclusões** protege o que o dono mexeu depois; nesse caso mostra o motivo.
- **`pnpm db:test` local** continua com falhas por dados antigos do banco local; o pgTAP do CI (banco limpo) passou em todos os PRs.
- Tempo por loja do Playnite: o total do Playnite é a soma das lojas dele; se o dono também sincronizar a Steam, o Playnite sai do total automaticamente (regra da ADR-016).
