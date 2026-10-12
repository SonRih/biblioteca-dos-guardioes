# Relatório — Fase 2: Conta

> Concluída em 2026-10-13. Escopo: `docs/PROMPT-FASE-2.md`. Contrato: docs 03, 05, 06 e 12; ADRs 018, 019, 021–026, 030, 036–039. Tudo no Supabase **local**; nada foi feito no projeto em nuvem.

## Entregas

| Etapa | PR | Commit na `main` | CI |
|---|---|---|---|
| 2A — fundação do frontend e autenticação | [#5](https://github.com/SonRih/biblioteca-dos-guardioes/pull/5) | `d74973a` | verde (segredos, app, banco) |
| 2B — onboarding, perfil e configurações | [#6](https://github.com/SonRih/biblioteca-dos-guardioes/pull/6) | `5792ef1` | verde (segredos, app, banco) |
| 2C — dados e LGPD | [#7](https://github.com/SonRih/biblioteca-dos-guardioes/pull/7) | `0a92d4f` | verde (segredos, app, banco, integração) |

## Telas

| Rota | Tela | Acesso |
|---|---|---|
| `/entrar` | Entrar (e-mail/senha; Google quando configurado) | pública; logado segue ao destino |
| `/cadastrar` | Criar conta (username, nome, e-mail, senha) → "Confira seu e-mail" | pública |
| `/recuperar-senha` | Pedir link de nova senha (mesma resposta exista ou não a conta) | pública |
| `/redefinir-senha` | Nova senha, a partir do link do e-mail | sessão de recuperação |
| `/auth/callback` | Retorno da confirmação de e-mail e do Google | pública |
| `/boas-vindas` | Onboarding em 2 passos (identidade e fuso; visibilidades) | logado, antes do app |
| `/` e áreas do doc 03 | Shell com navegação; áreas ainda são placeholders (ADR-033) | logado e com onboarding |
| `/perfil` | Cartão (avatar ou iniciais), nome, username, bio, foto | logado |
| `/configuracoes` | Privacidade, fuso, senha, sessão, lixeira, seus dados, excluir conta | logado |
| `/conta-excluida` | Despedida (encerra a sessão local) | pública |

**Prints:** não foram gerados. O disco C: da máquina de desenvolvimento ficou com 0,17 GB livres e o download do Chromium do Playwright falhou (`ENOSPC`). Ver Pendências.

## Fluxos

- **Cadastro:** `username`/`display_name` vão na metadata. O banco aceita se forem válidos, livres e não reservados; senão, usa placeholder e o onboarding corrige (ADR-037). A conta exige confirmação de e-mail (links PKCE para `/auth/callback`; templates em PT-BR).
- **Sessão:** persistida pelo supabase-js (PKCE, refresh rotativo). Ao trocar de usuário, o cache do TanStack Query é limpo. O guard de rota é só UX; a segurança é a RLS.
- **Recuperação de senha:** link de 1 h → `/redefinir-senha`. A troca de senha nas configurações pede um código por e-mail quando o login não é recente (`secure_password_change`).
- **Onboarding:** username com checagem de disponibilidade (inclui reservados), nome, fuso detectado do navegador e visibilidades com **Amigos pré-selecionado** para biblioteca, jogos, conclusões e medalhas. Nada é gravado até "Confirmar e entrar" (`complete_onboarding`, atômico).
- **Perfil:** foto com recorte quadrado centralizado (canvas → WebP/JPEG 512 px, até 2 MB), troca e remoção; bio até 500 caracteres; avatar de iniciais por padrão.
- **Lixeira:** lotes dos últimos 30 dias, dias restantes, restaurar.
- **Exportação:** zip com JSON + CSV (inclui conta e lista de arquivos do Storage), link de 10 min; o arquivo é apagado em 24 h.
- **Exclusão de conta:** digitar o username + senha (ou login há ≤ 10 min em contas Google); a Edge Function segue a ordem da ADR-019.
- **Expurgo diário:** `pg_cron` → `pg_net` → `purge-trash` (segredo no Vault), apagando arquivos pela Storage API antes das linhas.

## Banco (3 migrations)

| Migration | Conteúdo |
|---|---|
| `20261013090000_onboarding_usernames.sql` | `private.reserved_usernames` + prefixos de impersonação; trigger em `profiles`; cadastro trata reservado como placeholder; RPCs `is_username_available` (definer) e `complete_onboarding` (invoker) |
| `20261013120000_lgpd.sql` | `data_requests`; `private.personal_data_registry`; RPCs `export_user_data`, `prepare_account_deletion`, `list_expired_trash_objects`, `purge_expired_trash`, `list_expired_exports`, `clear_export_paths` (só service role); `list_trash` (invoker); bucket `exports`; `pg_cron`/`pg_net` + `private.invoke_purge_trash` |

**Tabelas:** 24 em `public` (23 da Fase 1 + `data_requests`) e 2 novas em `private`. Políticas: 52 em `public` (nova: `data_requests_select_own`); Storage inalterado (7), mais o bucket `exports` sem políticas para clientes.

## Edge Functions

| Função | Autenticação | Faz |
|---|---|---|
| `export-data` | JWT (usuário só do token) | zip JSON + CSV, link assinado de 10 min, 1 a cada 5 min |
| `delete-account` | JWT + username + senha/login recente | anonimiza → Storage → `deleteUser` → `data_requests` |
| `purge-trash` | `x-purge-secret` (sem JWT) | arquivos e linhas vencidos (30 dias), exportações vencidas (24 h) |

## Frontend

- **Camadas (ADR-026/036):**
  - portas `AuthPort`, `AccountPort` e `DataPort` no domínio;
  - adaptadores Supabase em `infrastructure`, que mapeiam erros para códigos sem vazar mensagens do provedor;
  - casos de uso com Zod em `application`;
  - composição em `src/app/composition.ts`, que recusa chave secreta/service role no frontend;
  - dependências entregues por provider, inclusive `media.cropAvatar`.
- **Design system (doc 12):** tokens preto/grafite/âmbar com contraste AA, títulos com serifa, foco visível, `prefers-reduced-motion`. Componentes: Button, Input, Field/TextField, Select, Textarea, Card, Toast, Spinner, Skeleton, EmptyState, FormError e VisibilityPicker.
- **React Router v7** (data router; mantido em vez da v8, nota na ADR-023), **TanStack Query** e **Zod**.

## Testes

| Suíte | Quantidade | Resultado |
|---|---|---|
| pgTAP | **482** em 15 arquivos (novos: `070_onboarding_usernames` 28, `080_lgpd` 32; `002_grants` e `020_conta` ajustados) | todos passando, local e no CI |
| Vitest (unitários e UI) | **83** em 12 arquivos | todos passando, local e no CI |
| Integração das Edge Functions | **12** (job novo no CI, Supabase local completo) | todos passando, local e no CI |
| Playwright | — | **não feito** (opcional; sem espaço em disco) |

**Cobertura:**
- **pgTAP:** A×B, anônimo, grants (retrato), usernames reservados, onboarding atômico, `data_requests`, cobertura do registro de dados pessoais, exportação só com dados do dono, anonimização, cascata, expurgo e cron.
- **Vitest:** guard de rota, formulários (validação, erro do servidor, carregamento), onboarding, perfil, configurações, lixeira, exportação, exclusão com e sem senha; CSV sem fórmulas; claim `amr`; CORS.
- **Integração:** A pede os dados de B e recebe só os seus; B não exclui A; senha errada; exclusão completa; expurgo com segredo.

**Validações manuais contra o Supabase local:**
- senha fraca recusada; login bloqueado até confirmar;
- e-mail no Mailpit com link `/auth/callback?code=…`;
- cadastro com "admin" vira placeholder;
- erros 23505/23514 reais mapeados;
- upload de avatar recusado na pasta alheia (403), em SVG (415) e acima de 2 MB (413);
- cadeia Vault → `pg_net` → `purge-trash` (200).

## Decisões

- **ADR-039 (nova):** registro de dados pessoais no banco como fonte única do export; Edge Functions; expurgo com `pg_cron` + Vault; testes sem Deno local.
- **ADR-023 (nota):** React Router v7 mantido.
- **Doc 04:**
  - usernames reservados e RPCs de onboarding;
  - pré-seleção do onboarding inclui **jogos** (a biblioteca "Amigos" ficaria vazia sem eles);
  - `data_requests` e registro de dados pessoais.
- **Doc 05:** tabela de configuração do Auth; seção Dados e LGPD com o passo a passo para agendar o expurgo em staging/produção.
- **Doc 02:** convenções do frontend.
- **Arquitetura e ambiente:**
  - `supabase/.env.example` com padrões sem segredo (o `config.toml` lê `env()`); o CI copia o exemplo;
  - o segredo do expurgo é gerado por execução no CI e falha fechada sem configuração;
  - tipos do banco também em `supabase/functions/_shared/` (deploy só leva `supabase/functions`); o CI confere as duas cópias.
- **Bugs reais encontrados pelos testes:**
  - o `<legend>` fora do `<fieldset>` deixava o grupo de visibilidade sem nome acessível; virou `radiogroup` com `aria-labelledby`;
  - na exclusão de conta, o `signOut` vencia a navegação (transition do React Router) e levava ao login; a despedida passou a encerrar a sessão.

## Pendências

**Ações manuais do dono:**
- **Liberar espaço em disco** na máquina de desenvolvimento (C: com 0,17 GB livres). Sem isso, não dá para instalar o Chromium do Playwright, e outras operações (Docker, builds) podem falhar.
- **Credenciais do Google** para testar o login social: OAuth Client com redirect `http://127.0.0.1:54321/auth/v1/callback`, em `supabase/.env.local`, e `VITE_AUTH_GOOGLE_ENABLED=true` no `.env.local`.
- **Rotação de segredos** do projeto em nuvem (pendente desde a Fase 0).

**Para as próximas fases:**
- **Playwright** (cadastro → onboarding → perfil) e prints das telas principais, assim que houver espaço; o job de integração do CI já sobe o stack e só precisa do Mailpit e do navegador.
- **Tipos gerados exigem `server_seq`, `visibility` e `storage_path` em INSERT** (colunas preenchidas por trigger). Rever na Fase 4, antes dos inserts do cliente (ex.: `default` nas colunas, mantendo o trigger como autoridade).
- **Templates PT-BR** para os demais e-mails do Auth (troca de e-mail, reautenticação, magic link) e **SMTP real** em staging/produção (o `email_sent` só vale com SMTP).
- **Agendar o expurgo** em staging/produção (passo a passo no doc 05).
- **CSP e headers** (`vercel.json`), previstos no doc 05, entram com o deploy da landing (Fase 3).
- **Conferência de senha na exclusão** usa o rate limit do Auth a partir do IP da função; avaliar limite próprio se o uso crescer.
- **Passo 3 da ADR-019** (credenciais de integração) entra na fase de Integrações.
