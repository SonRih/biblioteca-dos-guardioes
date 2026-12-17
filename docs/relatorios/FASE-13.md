# Relatório da Fase 13 — Experiência de uso

Data: 2026-12-17. Seis etapas, cada uma com PR, CI verde e merge squash: #81 (13A), #83 (13B), #84 (13C), #85 (13D), #86 (13E) e este PR (13F).

## O que entrou

| Etapa | PR | Resumo |
|---|---|---|
| 13A | #81 | Configurações em seções (`/configuracoes/<seção>`); Perfil com cabeçalho único e **banner por nível**; janela de **recorte da foto**; **senha atual** para trocar a senha; **sair com confirmação** (este aparelho / todos). |
| 13B | #83 | **Plataformas por console** (PS1…PS5, Xbox, Nintendo…), **plataformas próprias** do usuário (ADR-067) e estatística por console, com "Agrupar por família". |
| 13C | #84 | **XP por marcos de tamanho da biblioteca** (10, 25, 50, 100, 200, 350, 500, 750, 1000 jogos; ADR-066), retroativo e idempotente. Importar não dá XP por item. |
| 13D | #85 | **Tempo das lojas** nas estatísticas ("Total por jogo"), tempo da Steam e "última vez jogado" na página do jogo, duração sugerida na conclusão, **sincronizar a Steam ao abrir** (opt-in, 1x/dia), jogos clicáveis nos rankings. |
| 13E | #86 | **Importação guiada**: assistente de 5 passos, passo opcional "Traga sua biblioteca" no onboarding (Steam em um clique → "Entrar todos como 'Na fila'?"), aviso "N jogos esperando sua revisão" na Biblioteca, página `/ajuda/importar` com capturas do app e "?" contextual. |
| 13F | este | Varredura de UX, relatório, roadmap. |

## Migrations (para o `db push`, nesta ordem)
| Migration | Etapa |
|---|---|
| `20261110090000_banner_enum.sql` | 13A |
| `20261110100000_banners.sql` | 13A |
| `20261111090000_plataformas_personalizadas.sql` | 13B |
| `20261111100000_stats_plataforma_detalhe.sql` | 13B |
| `20261112090000_xp_marcos_biblioteca.sql` | 13C (concede XP retroativo dos marcos a quem já tem biblioteca grande) |
| `20261113090000_tempo_fontes.sql` | 13D |

Se ainda faltar alguma anterior (`20261104090000` a `20261109090000`), o mesmo `pnpm exec supabase db push` aplica tudo. A 13E **não tem migration**.

## Edge Functions para deploy
- `pnpm exec supabase functions deploy steam-sync` (13D: lê as "últimas 2 semanas" da Steam).
- Pendentes das fases anteriores, se ainda não: `import-link`, `connections-health`.
- **Segredos:** nenhum novo. Para definir qualquer um, use sempre o nome explícito: `pnpm exec supabase secrets set NOME=valor`. **Nunca** use `--env-file`: o CLI também lê `supabase/.env` local e já sobrescreveu `APP_ORIGINS` e `PURGE_TRASH_SECRET` na staging (aviso no doc 19).

## O que o dono precisa fazer
1. `pnpm exec supabase db push` e o deploy de `steam-sync` (e das pendentes).
2. No painel do Supabase: Authentication → Sign In / Providers → Email → **"Require current password when updating": LIGAR** (a 13A pede a senha atual na tela; o painel faz o servidor exigir também).
3. Conferir em Configurações → Importar e conectar → Saúde das conexões que Steam e IGDB estão "Funcionando".
4. Testar como conta nova: onboarding → "Traga sua biblioteca" → link do seu perfil da Steam (detalhes de jogos públicos) → "Entrar todos como 'Na fila'".

## Prints (`docs/relatorios/img/`, desktop e mobile)
Varredura `f13-*`: `n01…n09` como usuário novo (Início, Biblioteca vazia, Adicionar, Importar com o assistente, guia "Como importar", Configurações, Perfil, Estatísticas vazias) e `o01…o04` como quem já usa (Início, Biblioteca, Estatísticas, Perfil). As capturas da página de ajuda estão em `public/ajuda/` (regeneráveis com `E2E_AJUDA=1`).

## Varredura de UX (13F)
- **Corrigido:** o estado vazio da Biblioteca só oferecia "Adicionar jogo"; agora também leva a importar (Steam, Playnite ou planilha).
- **Sem problema bloqueante** nas demais telas, em desktop e mobile. O script do Playnite rola na horizontal no celular (esperado).
- **Registrado no backlog (grande):** colunas laterais para telas largas (já no backlog do dono); capturas do guia só em desktop (no celular encolhem).

## Testes executados
- **Vitest:** 673 passando (inclui assistente, onboarding passo 4, aviso na Biblioteca, página de ajuda, "?", marcos de XP, tempo por jogo). ESLint, tsc e Prettier limpos.
- **pgTAP:** 53 arquivos, 1430 testes passando na 13D (inclui `314`, `315`, `316`); CI verde em todas as etapas.
- **Playwright (CI verde):** `plataformas`, `steam`, importações (Playnite, zerados, IGDB), `conta` e `social` (agora com o passo 4) e o novo `onboarding-biblioteca` (conta nova → Steam simulada em um clique → biblioteca preenchida). Localmente rodei só as capturas de ajuda e a varredura; o runtime local de Edge Functions estava parado, então os fluxos que dependem do IGDB/Steam rodaram só no CI.

## Decisões
- XP de biblioteca é só por **marcos de tamanho** (ADR-066); `grant_xp` aceita quantidade apenas para `LIBRARY_MILESTONE`, nunca vinda do cliente.
- Plataformas próprias pertencem ao usuário e são privadas (ADR-067).
- Sincronizar a Steam ao abrir é **opt-in**, no máximo 1x por dia; a Steam continua só sugerindo (ADR-064, emenda).
- O passo "Traga sua biblioteca" vem **depois** de confirmar a conta (a conta já está pronta; pular não perde nada). "Entrar todos" aceita antes as sugestões de alta confiança; o duvidoso fica na revisão.

## Riscos e limites
- **Não validado contra a Steam e o IGDB reais:** tudo foi exercitado com os simuladores. O primeiro uso real deve ser acompanhado.
- `stats_completions.by_platform` e `first_per_platform` seguem por família (não por console).
- O marco de XP retroativo (13C) concede XP na hora do `db push` a quem já tem biblioteca grande; níveis podem subir de uma vez.
- Capturas do guia refletem a interface atual; se a tela Importar mudar, regenerar.

## Documentação atualizada
Docs 03 (onboarding passo 4), 04, 08 (importação guiada), 11, 14, 18; ADR-066 e ADR-067; emendas das ADR-028, ADR-050 e ADR-064; CLAUDE.md (regra de XP); doc 19 (aviso do `--env-file`); roadmap.
