# 05 — Autenticação e Segurança

> ADRs: 008, 018, 019, 024, 030.

## Autenticação

- Supabase Auth: e-mail/senha e Google (escopos `openid email profile`).
- Sessão: JWT de curta duração + refresh token rotativo; "sair de todos os dispositivos".
- Recuperação de senha com allowlist de Redirect URLs por ambiente.
- Ao criar a conta, um trigger cria `profiles`, `profile_bios` e `user_settings` (tudo `PRIVATE`). `username`/`display_name` vêm da metadata do formulário de cadastro quando válidos; senão, placeholder. Nada vem do e-mail nem do nome do Google (ADR-037).
- Autenticação responde "quem é você?". Perfil responde "quem você é na Biblioteca dos Guardiões?".

## Papéis e autorização

| Papel | Definição | Pode | Não pode |
|---|---|---|---|
| Visitante (`anon`) | sem sessão | landing; perfis e itens `PUBLIC`; catálogo | escrever; ver `FRIENDS`/`PRIVATE` |
| Usuário autenticado | qualquer conta | ler catálogo; criar os próprios dados; ver cartões mínimos de perfil e itens `PUBLIC` | escrever no catálogo; ler dados de não-amigos além do público |
| Amigo | amizade `ACCEPTED`, sem bloqueio | além do público, itens `FRIENDS`; marcar em conclusões | ver `PRIVATE` ou notas privadas |
| Proprietário | `user_id = auth.uid()` | tudo sobre os próprios dados (exclusão lógica), visibilidade, export, exclusão de conta | conceder XP/medalha/recompensa a si; alterar colunas de sistema |
| Curador | `user_roles.role = CURATOR` (dono do produto, no início) | catálogo, regras de XP e medalhas, via RPC auditada | ler dados privados de usuários |
| Admin | `user_roles.role = ADMIN` | moderação, auditada | ler dados privados por padrão |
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
| Upload malicioso | XSS, abuso | JPEG/PNG/WebP; tamanho máximo; caminho `{user_id}/…`; nome gerado; sem SVG | Storage policies + Edge | testes de política |
| XSS em textos e URLs | sequestro de sessão | **texto puro** no MVP; escape do React; URLs só `https`; CSP | front + headers | Vitest com payloads |
| CSP fraca | amplia XSS | `script-src 'self'`; `img-src` com domínios permitidos; `connect-src` Supabase | `vercel.json` | verificação em preview |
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

## Perfil público

Somente campos explicitamente públicos são expostos, por views com allowlist de colunas.

## Admin

Permissões administrativas são explícitas e auditadas. Admin não implica acesso irrestrito a dados privados.
