# 19 — Deploy (staging e produção)

> **Estado em 24/12/2026:** produção no ar. O site publica sozinho na Vercel a cada merge na `main`; migrations e Edge Functions sobem pelo workflow "Deploy Supabase (manual)", com aprovação do dono no ambiente `producao` (ADR-081). Os passos abaixo servem para montar um ambiente novo.
> Ambientes: local (Docker + Supabase CLI), **staging** (projeto Supabase existente + preview da Vercel) e **produção** (projeto Supabase próprio + domínio da Vercel). Todos em PostgreSQL 17 (ADR-020).

## 0. Antes de tudo (bloqueios do dono)

- [ ] **Rotacionar** a secret key do Supabase e o Client Secret do Google do projeto existente (pendente desde a Fase 0; doc 05).
- [ ] **Revisão jurídica** dos rascunhos `/termos` e `/privacidade` e definição do canal de contato (antes de abrir para outras pessoas).
- [ ] **SMTP próprio** (o SMTP padrão do Supabase serve só para testes e tem limite muito baixo).

## 0.1 Conferência local (antes de qualquer passo em nuvem)

Rode `pnpm deploy:check`. É um script **só de leitura**: não chama a nuvem, não usa credenciais e nunca imprime valores de `.env.local`. Ele confere:

- migrations em ordem (nome, carimbos únicos e crescentes);
- nenhum segredo ou chave de serviço em `src/`, `.env.example` e `vercel.json`;
- `vercel.json` e CSP (cabeçalhos de segurança e rewrite da SPA);
- `verify_jwt` desligado **somente** na `purge-trash` e todas as Edge Functions citadas neste doc;
- buckets `avatars`, `captures`, `exports` e o job `purge-trash-daily` nas migrations;
- `seed:demo` com a guarda de Supabase local;
- grants explícitos de `service_role` nas migrations (ADR-038, emenda 9.2);
- build de produção.

Só siga se terminar com "Tudo certo".

### O que as Fases 7 a 9 acrescentaram ao deploy

Nada novo em nuvem além das migrations (`supabase db push` já as aplica em ordem): Hall e estante (7), compras/custos e catálogo (8), amizades, participantes e feed (9, 9.1). **Sem novas Edge Functions, buckets, secrets ou agendamentos.** O social usa só tabelas, RLS e RPCs. Naquele momento as Edge Functions eram seis: `export-data`, `delete-account`, `purge-trash`, `catalog-search`, `catalog-import` e `connections-health`. Conferir após o `db push`: `select count(*) from public.friendships;` e `public.activities` existem (vazias).

### O staging começa vazio

Nenhum dado de demonstração vai para a nuvem. `pnpm seed:demo` **recusa** qualquer Supabase que não seja o local (`127.0.0.1`/`localhost`) e nunca deve ser adaptado para staging. Depois do deploy, o dono cadastra a própria conta pelo app (e-mail ou Google), passa pelo onboarding e monta a biblioteca (manual, busca no catálogo ou IGDB). Para testar amizade e feed é preciso uma segunda conta real.

## 1. Supabase (staging e, depois, produção)

Para cada ambiente, com o Supabase CLI do projeto (`pnpm exec supabase …`):

1. `supabase login` e `supabase link --project-ref <ref>`.
2. **Migrations:** `supabase db push`. Aplica `supabase/migrations` em ordem: tabelas, RLS, RPCs, buckets (`captures`, `avatars`, `exports`), `pg_cron`/`pg_net` e o job `purge-trash-daily`. Migrations são imutáveis; correções viram migration nova.
3. **Edge Functions:** `supabase functions deploy` (sem nomes, sobe as nove: `export-data`, `delete-account`, `purge-trash`, `catalog-search`, `catalog-import`, `connections-health`, `import-link`, `steam-sync` e `prices-refresh`). A `purge-trash` vai **sem verificação de JWT**, como em `config.toml`; confira no painel que `verify_jwt` está desligado só nela.
4. **Secrets das funções:**
   ```bash
   supabase secrets set PURGE_TRASH_SECRET=$(openssl rand -hex 32) \
     APP_ORIGINS=https://<domínio-do-app>[,https://<preview>.vercel.app]
   ```
   `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` já vêm do próprio Supabase.

   > **Atenção — nunca use `--env-file` em `secrets set`, e confira o `supabase/.env` local.** Sempre informe `NOME=valor` explicitamente, como acima. O CLI também lê o `supabase/.env` **local** (valores de desenvolvimento e do CI) e, no staging, isso já sobrescreveu `APP_ORIGINS` e `PURGE_TRASH_SECRET` com valores locais. Depois de qualquer `secrets set`, rode `supabase secrets list` e confirme que `APP_ORIGINS` e `PURGE_TRASH_SECRET` continuam os do ambiente (o `PURGE_TRASH_SECRET` precisa ser igual ao `purge_trash_secret` do Vault).

   **IGDB (Fase 4.5, ADR-041):** com o app da Twitch do ambiente (dev.twitch.tv/console),
   ```bash
   supabase secrets set IGDB_CLIENT_ID=<client id> IGDB_CLIENT_SECRET=<client secret>
   ```
   Sem eles, a busca no IGDB fica indisponível e o app segue com catálogo + manual. **Nunca** defina `IGDB_API_URL`/`IGDB_TOKEN_URL` fora do CI/desenvolvimento (apontam para o IGDB simulado). O token de app é criado e renovado sozinho no Vault (`integration_app_token_igdb`).
   **Preços (Fase 14, ADR-069):** a chave gratuita do IsThereAnyDeal vem de isthereanydeal.com (criar conta e registrar o app em "Apps"). Depois:
   ```bash
   supabase secrets set ITAD_API_KEY=<chave do ITAD>
   supabase functions deploy prices-refresh
   ```
   Informe **só** `ITAD_API_KEY=...` (nome explícito; nunca `--env-file`) e confira `supabase secrets list`. Sem a chave, `prices-refresh` ainda atualiza os preços da Steam; o ITAD (melhor preço entre lojas e menor histórico) fica de fora. `STEAM_STORE_URL`, `ITAD_API_URL` e `PRICES_STEAM_INTERVAL_MS` são **só do CI/desenvolvimento** (apontam para o simulado): não os defina na nuvem. Reimplante também `steam-sync` (nível e idade da conta, tipo do produto).
5. **Agendamento do expurgo** (doc 05, ADR-039), no SQL Editor:
   ```sql
   select vault.create_secret('https://<ref>.supabase.co/functions/v1/purge-trash', 'purge_trash_url');
   select vault.create_secret('<o mesmo PURGE_TRASH_SECRET>', 'purge_trash_secret');
   select * from cron.job where jobname = 'purge-trash-daily';   -- deve existir
   ```
   No dia seguinte, confira `net._http_response` (status 200).
6. **Auth** (Painel → Authentication, ou `supabase config push` revisando o diff antes):
   - **Site URL:** a URL do app no ambiente.
   - **Redirect URLs:** só as do ambiente, por exemplo `https://<domínio>/**` (e, em staging, `https://<projeto>-*.vercel.app/**` se usar previews). Nunca `localhost` em produção.
   - Senha com mínimo de 8 e "letters + digits"; confirmação de e-mail **ligada**; troca de senha segura **ligada** (como no `config.toml`, doc 05).
   - **Authentication → Providers → Email → "Require current password when updating": LIGAR** (Fase 13A). O app já pede a senha atual e a confere no login, mas essa opção faz o servidor exigir `current_password` também na atualização; é a barreira que não depende do frontend.
   - **Templates de e-mail:** copiar `supabase/templates/confirmation.html` e `recovery.html`, com os assuntos do `config.toml`.
   - **SMTP:** host, porta, usuário e senha do provedor; remetente do domínio do app (SPF/DKIM configurados). Revisar o rate limit de e-mails depois de ligar o SMTP.
   - **Google:** Authentication → Providers → Google com o Client ID/Secret rotacionados. No Google Cloud, Authorized redirect URI `https://<ref>.supabase.co/auth/v1/callback` e tela de consentimento com o nome "Biblioteca dos Guardiões".
7. **Backups:** confirmar o plano de backup/PITR do projeto. Backups retêm dados até expirarem (ADR-019, política de privacidade).

### Recuperação: o que fazer se algo se perder

| O que se perdeu | De onde volta | Como |
|---|---|---|
| Site com defeito | Vercel | Deployments → o último bom → Instant Rollback |
| Estrutura do banco | `supabase/migrations` | projeto novo + `deploy-supabase.yml`: recria tabelas, RLS e funções |
| Dados do banco | backup do Supabase | Painel → Database → Backups. Só volta o que o plano guarda: confirme ali a frequência e o prazo |
| Fotos e capturas | **não entram no backup do banco** | cópia dos buckets `captures`, `avatars` e `companion-photos` |
| Dados de uma pessoa | exportação dela | Configurações → Seus dados: zip com JSON e CSV |

- **Migration errada não se desfaz editando:** suba uma nova que corrija. Antes de uma que apague ou reescreva dados, confira se há backup do dia.
- **Ensaio:** uma vez por semestre, restaurar o backup em outro projeto e abrir o app com ele. Backup nunca testado não conta.

## 2. Vercel

1. Importar o repositório GitHub. Framework: **Vite**. O `vercel.json` define build (`pnpm build`), saída (`dist`), rewrites da SPA e cabeçalhos de segurança.
2. **Variáveis de ambiente** (Settings → Environment Variables), por ambiente:

   | Variável | Preview (staging) | Production |
   |---|---|---|
   | `VITE_SUPABASE_URL` | `https://<ref-staging>.supabase.co` | `https://<ref-prod>.supabase.co` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | publishable key do staging | publishable key de produção |
   | `VITE_AUTH_GOOGLE_ENABLED` | `true` quando o Google estiver configurado | idem |

   **Nunca** a secret key ou a service role na Vercel. A composição do app recusa essas chaves (ADR-030).
3. **Domínio:** apontar o domínio próprio para a Vercel. O HSTS do `vercel.json` usa `includeSubDomains; preload`; só peça inclusão na lista de preload depois de confirmar que todos os subdomínios servem HTTPS.
4. **Previews por PR:** usam as variáveis de Preview (staging), nunca segredos de produção.

### CSP

- **Cabeçalho (`vercel.json`):** base estrita igual em todos os ambientes:
  - `default-src 'self'`, `script-src 'self'`, `style-src 'self'`, `object-src 'none'`;
  - `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, `upgrade-insecure-requests`;
  - conexões só em `*.supabase.co`; imagens de qualquer `https:` (capas por URL externa, ADR-040).
- **Meta no build:** o Vite injeta no `index.html` uma segunda CSP com a URL **exata** do Supabase do ambiente (`VITE_SUPABASE_URL`). O navegador aplica as duas, então vale a mais restrita: só o projeto daquele ambiente.
- **Ao adicionar uma origem** de script ou conexão (capas, inclusive as do IGDB, já cabem em `img-src https:`, ADR-040), atualize as duas: o `vercel.json` e `buildCsp` em `vite.config.ts`. O teste `tests/site/vercel-json.test.ts` acusa diretivas fora do esperado.
- **Ao publicar,** confira os cabeçalhos com `curl -I https://<domínio>` e o console do navegador (nenhum bloqueio de CSP).

## 3. Ordem sugerida do primeiro deploy

0. `pnpm deploy:check` verde.
1. Staging: passos 1.1–1.7 no projeto existente (depois da rotação de segredos).
2. Vercel com as variáveis de Preview → abrir um preview e testar cadastro, e-mail, onboarding, perfil público, exportação e exclusão de conta.
3. Produção: projeto Supabase novo, repetir 1.1–1.7; variáveis de Production; domínio.
4. Checklist de abertura: termos/privacidade revisados, SMTP, Google, expurgo agendado, backups, e um teste de exclusão de conta de ponta a ponta no ambiente.

## 4. CI e ambientes

- O CI (GitHub Actions) testa só o Supabase **local**: pgTAP, Edge Functions e E2E com Playwright contra o build com CSP. Ele não tem nenhum segredo de nuvem.
- Migrations e funções sobem pelo workflow manual `deploy-supabase.yml` (ADR-081): segredos só no ambiente `producao`, com aprovação do dono a cada execução.
