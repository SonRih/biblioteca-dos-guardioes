# 05 — Autenticação e Segurança

> ADRs: 008, 018, 019, 024, 030.

## Autenticação

- Supabase Auth: e-mail/senha e Google (escopos `openid email profile`).
- Sessão: JWT de curta duração + refresh token rotativo; "sair de todos os dispositivos".
- Recuperação de senha com allowlist de Redirect URLs por ambiente.
- Ao criar a conta, um trigger cria `profiles`, `profile_bios` e `user_settings` (tudo `PRIVATE`). `username`/`display_name` vêm da metadata do formulário de cadastro quando válidos; senão, placeholder. Nada vem do e-mail nem do nome do Google (ADR-037).
- Autenticação responde "quem é você?". Perfil responde "quem você é na Biblioteca dos Guardiões?".

### Configuração do Auth (`supabase/config.toml`, Fase 2)

| Item | Valor | Motivo |
|---|---|---|
| Senha | mínimo 8, `letters_digits`; o formulário também limita a 72 (bcrypt) | complexidade razoável sem fricção excessiva |
| Confirmação de e-mail | ligada | conta só entra depois de provar o e-mail |
| Troca de senha | `secure_password_change = true`; o app exige a **senha atual** (confere pelo login e envia `current_password`); no painel do Supabase, ligar **Authentication → Email → "Require current password when updating"** | a senha atual é conferida no servidor, não só no formulário; conta só com Google cria a senha com código por e-mail (reautenticação) |
| Sair | confirmação com "este aparelho" ou "todos os aparelhos" (`signOut` escopo `local`/`global`) | encerrar o acesso em todos os lugares é uma escolha explícita |
| Reenvio de e-mail | `max_frequency = 60s` | limita spam de confirmação/recuperação |
| Rate limits | padrões do Supabase (`sign_in_sign_ups` 30/5 min por IP, `token_refresh` 150/5 min, `token_verifications` 30/5 min; `email_sent` vale com SMTP próprio) | revisados e mantidos; staging/produção ajustam com SMTP real |
| Redirect URLs | só `http://127.0.0.1:3000/**` e `http://localhost:3000/**` no local; cada ambiente tem a sua allowlist | destino fora da lista cai no `site_url` (sem redirect aberto) |
| Fluxo | PKCE no cliente | o `code` só vale no navegador que iniciou o fluxo |
| Google | `[auth.external.google]` lido de `env()`; padrões sem segredo em `supabase/.env.example`; credenciais em `supabase/.env.local` (ignorado) | nenhuma credencial no repositório |
| E-mails | templates PT-BR em `supabase/templates/` (confirmação e recuperação) | interface em PT-BR |

Usernames reservados (equipe, sistema, rotas e prefixos como `admin_`/`suporte1`) são barrados no banco por trigger e validados no formulário pela RPC `is_username_available` (doc 04 §5), sem lista duplicada no frontend.

Respostas sem enumeração: login inválido mostra "E-mail ou senha incorretos"; cadastro e recuperação respondem igual exista ou não a conta.

## Papéis e autorização

| Papel | Definição | Pode | Não pode |
|---|---|---|---|
| Visitante (`anon`) | sem sessão | landing; perfis e itens `PUBLIC`; catálogo | escrever; ver `FRIENDS`/`PRIVATE` |
| Usuário autenticado | qualquer conta | ler catálogo; criar os próprios dados; ver cartões mínimos de perfil e itens `PUBLIC` | escrever no catálogo; ler dados de não-amigos além do público |
| Amigo | amizade `ACCEPTED`, sem bloqueio | além do público, itens `FRIENDS`; marcar em conclusões | ver `PRIVATE` ou notas privadas |
| Proprietário | `user_id = auth.uid()` | tudo sobre os próprios dados (exclusão lógica), visibilidade, export, exclusão de conta | conceder XP/medalha/recompensa a si; alterar colunas de sistema |
| Curador | `user_roles.role = CURATOR` (dono do produto, no início) | catálogo, regras de XP e medalhas, via RPC auditada | ler dados privados de usuários |
| Admin | `user_roles.role = ADMIN` | moderação, auditada | ler dados privados por padrão |
| Conta de testes | `user_roles.role = TESTER`, dado pelo dono no deploy (ADR-098) | encher, simular e apagar **só a própria conta**, pelas RPCs `lab_*` | ler ou mudar dado de outra pessoa; escrever no catálogo |
| Service role | Edge Functions, jobs, CI | integrações, catálogo sob demanda, export, exclusão de conta | existir no cliente |

Papéis vivem em `user_roles` (escrita só por service role), **nunca** em `user_metadata`.

Regra de leitura canônica:

```text
user_id = auth.uid()  OR  can_view(user_id, effective_visibility, auth.uid())
```

## Padrões de RLS

- RLS habilitada em **toda** tabela do schema público.
- `USING` e `WITH CHECK` com `user_id = auth.uid()` em escrita.
- Funções auxiliares `can_view`, `are_friends`, `has_role`: `SECURITY DEFINER`, `SET search_path = ''`, `REVOKE ALL FROM PUBLIC`, no schema `private`, fora da API (ADR-038).
- Grants explícitos: toda tabela começa sem privilégios para `anon`/`authenticated` e recebe só o necessário, por coluna onde há escrita (ADR-038).
- Toda view com `security_invoker = true`. Materialized views nunca expostas.
- Tabelas legíveis por terceiros não têm colunas privadas (notas privadas em tabela própria).
- Colunas sensíveis (`status`, `user_id`, `created_at`, `row_version`, `server_seq`, `origin`) sem grant de UPDATE ao cliente; alteradas por RPC/trigger.
- Tabelas de gamificação e credenciais: sem grants de escrita (ou de leitura, no caso de credenciais) ao cliente.

## Testes obrigatórios

- pgTAP A×B por tabela: A não consegue SELECT/UPDATE/DELETE dos dados privados de B, nem INSERT com `user_id` de B.
- Amigo vê `FRIENDS`, não vê `PRIVATE`; anônimo só vê `PUBLIC`.
- Testes de inventário: tabela sem RLS ou view sem `security_invoker` falha o CI.
- Funções `SECURITY DEFINER` chamadas como B e como anônimo.
- Repetir a mesma fonte não duplica XP; INSERT direto em tabelas de gamificação falha.

## Matriz de riscos

| Risco | Impacto | Mitigação | Onde | Como testar |
|---|---|---|---|---|
| IDOR/BOLA | vazamento/adulteração entre usuários | RLS em USING e WITH CHECK; nunca confiar em `user_id` enviado | migrations | pgTAP A×B |
| Tabela sem RLS | exposição total | RLS por padrão + inventário | migrations + CI | pgTAP de inventário |
| View que ignora RLS | vazamento silencioso | `security_invoker`; MV não exposta | migrations | inventário + teste como B |
| `SECURITY DEFINER` mal escrita | escalada | `search_path` vazio, checa `auth.uid()`, `REVOKE` | funções | pgTAP como B/anon |
| Mass assignment | fraude, inconsistência | grants por coluna; escrita sensível por RPC | grants | pgTAP: UPDATE direto falha |
| XP/medalha forjados | gamificação corrompida | só funções do servidor; idempotência; tetos | fase 8 | pgTAP |
| Service role no cliente | comprometimento total | só em Edge/CI; frontend só com URL + publishable key | Vercel/CI | secret scanning (gitleaks no CI, ADR-025); busca no bundle |
| Tokens de integração vazados | sequestro de contas externas | Vault; `integration_credentials` sem grants; nunca em logs | Edge + banco | pgTAP: cliente não lê |
| Upload malicioso | XSS, abuso | JPEG/PNG/WebP; tamanho máximo; caminho `{user_id}/…`; nome gerado; sem SVG; miniatura WebP ≤ 512 kB em caminho derivado (ADR-042) | Storage policies + Edge | testes de política (060, 170) |
| Metadados de imagem | localização embutida (EXIF) exposta com a captura | toda captura é recodificada pelo canvas no cliente, o que descarta EXIF do original e da miniatura (ADR-042) | cliente | pendência: remoção no servidor quando houver processamento de mídia |
| XSS em textos e URLs | sequestro de sessão | **texto puro** no MVP; escape do React; URLs só `https`; CSP | front + headers | Vitest com payloads |
| CSP fraca | amplia XSS | `script-src 'self'`; `img-src` com domínios permitidos; `connect-src` Supabase; cabeçalho estrito em `vercel.json` + meta no build com a URL exata do Supabase do ambiente (doc 19) | `vercel.json` + `vite.config.ts` | `tests/site/vercel-json.test.ts`; E2E Playwright contra o build com CSP; verificação em preview |
| CSRF | baixo (JWT em header) | manter SPA com Bearer; reavaliar se adotar cookies/SSR | arquitetura | revisão |
| Enumeração de perfis | privacidade | cartão mínimo só para autenticados; erros genéricos; sem e-mail em `profiles` | views | pgTAP anon |
| Abuso (spam, consultas pesadas) | DoS, fraude | rate limit do Auth; throttles em RPCs/Edge; `statement_timeout`; intervalo máximo nas estatísticas | banco/Edge | testes de limite |
| Importação malformada | corrupção, DoS | Zod no servidor; limites de tamanho/linhas; staging | Edge | fixtures malformadas |
| Redirect aberto na recuperação | account takeover | allowlist de Redirect URLs | config Auth | checklist por ambiente |
| Papel forjado | escalada | papéis em `user_roles` | banco | teste com `user_metadata.role` |
| Admin com acesso irrestrito | privacidade | curador ≠ leitor de dados privados; auditoria | banco | pgTAP |
| Exclusão de conta incompleta | LGPD | job ordenado (doc 06) | Edge | teste de ponta a ponta em staging |
| Logs com dados sensíveis | LGPD | sem tokens, e-mails ou notas; redação | Edge/front | revisão |

## Segredos

- Frontend: apenas `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Secret key do Supabase, Client Secret do Google, senha do banco e chaves de APIs externas: somente Edge Functions/CI/Vault; nunca no repositório, no frontend ou em conversas com IA.
- `.env.local` no `.gitignore`; `.env.example` sem valores.
- **Antes da Fase 1:** o dono do produto rotaciona a secret key do Supabase e o Client Secret do Google.

## Dados e LGPD (Fase 2C, ADR-039)

| Fluxo | Onde | Proteções |
|---|---|---|
| Exportação | Edge Function `export-data` | usuário só do token; zip no bucket privado `exports`; link assinado de 10 min; arquivo apagado em 24 h; 1 a cada 5 min; CSV sem fórmulas |
| Exclusão de conta | Edge Function `delete-account` | digitar o username; senha (ou login há ≤ 10 min, contas Google); ordem da ADR-019; `data_requests` como prova |
| Lixeira | RPCs `list_trash`/`restore_trash` | 30 dias; restauração por lote |
| Expurgo | Edge Function `purge-trash` + `pg_cron` | segredo `x-purge-secret` (Vault + secrets das funções), falha fechada; arquivos pela Storage API antes das linhas |

## Textos legais (Fase 14.3E)

`/privacidade` e `/termos` deixaram de ser rascunho: são textos simples de **projeto pessoal**, em linguagem clara, baseados no que o app realmente faz.

- **Responsável:** Richard Souza. **Contato:** bibliotecadosguardioes@gmail.com (pedidos sobre dados, dúvidas e problemas).
- **Idade mínima:** 16 anos.
- **Dados tratados e para quê:** conta, configurações, jornada (inclusive nota, dificuldade e tempo para zerar das conclusões), companheiros por nome (privados do dono), social e registros técnicos (login; cota anti-abuso por até 1 dia). Usados só para o serviço funcionar.
- **Integrações só a pedido:** Steam (lista de jogos, tempo, última vez jogada, nível e idade da conta; nunca a senha), IGDB (só o nome procurado), preços públicos (só o identificador do jogo), Playnite e planilhas lidos no navegador.
- **No navegador:** sessão, cópia dos dados para uso offline e alterações pendentes. Sem anúncios, cookies de publicidade ou rastreamento.
- **Direitos:** exportar (Configurações → Seus dados; arquivo apagado em 24 h), corrigir, lixeira de 30 dias e excluir a conta (ver acima).
- **Nada é vendido nem compartilhado para publicidade.** Provedores: Supabase e Vercel; Google só no login com Google.
- Revisão jurídica só se o app abrir ao público. A configuração do Google (publicar o app OAuth) é do dono, depois desta etapa.

## Catálogo com IGDB (Fase 4.5, ADR-041)

| Fluxo | Onde | Proteções |
|---|---|---|
| Busca no IGDB | Edge Function `catalog-search` (JWT) | usuário só do token; corpo ≤ 16 kB validado com Zod; 40 buscas/min por usuário (`consume_catalog_quota`); termo saneado antes da consulta Apicalypse; resposta do IGDB validada com Zod; erros como códigos estáveis; fonte fora do ar → 200 `unavailable` |
| Credenciais e token | secrets das funções + Vault | `IGDB_CLIENT_ID`/`IGDB_CLIENT_SECRET` só no servidor; token de app no Vault (`integration_app_token_igdb`); segredo no corpo do pedido à Twitch; nada disso em log, erro ou resposta |
| Dados internos | `private.catalog_search_cache`, `private.catalog_rate_events`, `private.integration_health` | sem grants a clientes; funções só da service role; cota guarda usuário + instante por no máximo 1 dia (log anti-abuso, fora da exportação, CASCADE com a conta) |
| Importação | Edge Function `catalog-import` (JWT) | usuário só do token; 20 importações/min; id externo validado; reaproveita o que já está no catálogo (funciona com o IGDB fora do ar); escrita atômica e idempotente em `catalog_import_game` (só service role); nunca mexe na biblioteca |
| Ligar a biblioteca importada ao IGDB | Edge Function `import-link` (JWT) | usuário só do token; corpo ≤ 16 kB validado com Zod; lotes de 15, sequenciais; 100 chamadas/10 min por usuário; leituras e escritas do dono com o JWT dele (RLS); a service role só importa para o catálogo e liga referências de loja (numéricas) a jogos de catálogo; candidato do IGDB só guarda id numérico, título, ano e capa do domínio de imagens do IGDB; nada altera status, notas ou XP (pgTAP `313_import_igdb`, integração `import-link`) |
| Saúde das conexões | Edge Function `connections-health` (JWT) | devolve só `available`/`unconfigured`/`unstable`; não chama a fonte |
| Catálogo | `games` (owner nulo), `game_external_refs` | cliente não escreve (RLS/grants; pgTAP `130_catalogo_igdb`, `140_catalogo_importar`; integração `catalog-import`) |

**Agendar o expurgo em staging/produção** (uma vez por ambiente):
1. `supabase secrets set PURGE_TRASH_SECRET=<openssl rand -hex 32> APP_ORIGINS=<origens do app>`;
2. no SQL: `select vault.create_secret('https://<projeto>.supabase.co/functions/v1/purge-trash', 'purge_trash_url'); select vault.create_secret('<mesmo segredo>', 'purge_trash_secret');`
3. conferir `select * from cron.job where jobname = 'purge-trash-daily';` e, no dia seguinte, `net._http_response`.

## Foto do herói (Fase 14.4B, ADR-079)

- Foto de **terceiros** (quem joga com o dono, muitas vezes sem conta no app): bucket privado `companion-photos` (2 MB, JPEG/PNG/WebP), leitura, envio e remoção **só na pasta do próprio dono**. Nem amigos leem; nunca aparece no perfil público, no Feed nem na exportação de terceiros.
- A imagem é **recortada e recodificada no navegador** antes de subir (mesmo recorte do avatar): metadados EXIF/GPS não chegam ao servidor.
- Leitura por URL assinada de 1 hora. Nome novo a cada troca; `set_companion_photo` só aceita arquivo já enviado e na pasta do dono, e devolve a anterior para o app apagar.
- Órfãs (herói apagado ou juntado, troca interrompida) com mais de 1 dia saem no expurgo diário; a exclusão da conta apaga o bucket do usuário.

## Perfil público

Somente campos explicitamente públicos são expostos, por views com allowlist de colunas.

## Admin

Permissões administrativas são explícitas e auditadas. Admin não implica acesso irrestrito a dados privados.
