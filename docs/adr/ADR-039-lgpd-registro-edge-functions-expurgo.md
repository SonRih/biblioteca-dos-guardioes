# ADR-039 — LGPD: registro de dados pessoais, Edge Functions e agendamento do expurgo

- **Status:** APROVADA
- **Data:** 2026-10-13
- **Decisão de origem:** Fase 2, Etapa 2C (decisões técnicas dentro do escopo autorizado)
- **Relacionadas:** ADR-019, ADR-021, ADR-030, ADR-038

## Contexto

A ADR-019 exige exportação (JSON + CSV, link assinado), exclusão de conta numa ordem definida, lixeira de 30 dias com expurgo físico (inclusive arquivos) e "um teste que compara as tabelas existentes com a lista coberta por export e exclusão". Faltava decidir:
- onde fica essa lista;
- como as Edge Functions são testadas sem Deno instalado;
- como o expurgo é agendado nos ambientes.

## Decisão

1. **Registro único de dados pessoais no banco:** `private.personal_data_registry` (`table_name`, `owner_column`, `in_export`, `deletion`).
   - A exportação (`public.export_user_data`, só service role) percorre o registro.
   - Um pgTAP falha se existir tabela em `public` com `user_id`/`owner_user_id` ou FK para `profiles`/`auth.users` fora do registro, ou entrada apontando para tabela/coluna inexistente.
   - Toda tabela pessoal nova entra no registro no mesmo PR.
2. **Edge Functions** (`export-data`, `delete-account`, `purge-trash`):
   - o usuário vem **só do token** (`auth.getUser`), nunca do corpo;
   - a service role vive só nelas;
   - erros saem como códigos estáveis (`{ error: 'reauthentication_required' }`), sem detalhes.
3. **Exportação:** zip com `dados.json`, um CSV por tabela, `conta.csv`, `arquivos_storage.csv` e `LEIA-ME.txt`.
   - CSV com BOM e neutralização de fórmulas (CSV injection).
   - Fica no bucket privado `exports`, sem políticas para clientes; o download é por link assinado de 10 minutos.
   - O arquivo é apagado em 24 horas pelo expurgo.
   - Limite: uma exportação a cada 5 minutos por usuário.
4. **Exclusão de conta:**
   - confirmação digitando o username;
   - reautenticação por senha ou, em contas sem senha (Google), login nos últimos 10 minutos (claim `amr`);
   - ordem da ADR-019: `prepare_account_deletion` (participações → `REMOVED`), objetos do Storage pela API, `auth.admin.deleteUser` (cascata);
   - registro em `data_requests` (sem FK).
5. **Expurgo:** `purge-trash` apaga primeiro os arquivos vencidos pela Storage API e só então as linhas (`purge_expired_trash`). Se a remoção dos arquivos falhar, as linhas ficam para a execução seguinte. Também apaga exportações vencidas.
6. **Agendamento:** `pg_cron` (diário, 03:15 UTC) chama `private.invoke_purge_trash()`, que lê `purge_trash_url` e `purge_trash_secret` do **Vault** e faz POST via `pg_net`.
   - Sem os segredos no Vault, o job não faz nada (é o caso do local e do CI).
   - A função não usa JWT (`verify_jwt = false`); exige o cabeçalho `x-purge-secret`, comparado em tempo constante, e falha fechada sem segredo configurado (mínimo de 32 caracteres).
7. **Testes das funções sem Deno local:**
   - módulos puros em `_shared/` testados pelo Vitest;
   - tipos checados pelo `tsc` do projeto (`tsconfig.functions.json` + `deno-shims.d.ts`, que mapeia os imports `npm:` para os mesmos pacotes do `node_modules`);
   - testes de integração (`pnpm test:integration`) contra o Supabase local completo, num job próprio do CI.
8. Os tipos do banco são gerados também em `supabase/functions/_shared/database.types.ts`, porque o deploy empacota só `supabase/functions`. O CI confere as duas cópias.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Lista de tabelas no código da Edge Function | duas fontes de verdade; o teste de cobertura não alcançaria o banco |
| Expurgo por SQL em `storage.objects` | proibido (o Storage bloqueia DELETE direto e o arquivo físico ficaria órfão) |
| Agendamento externo (GitHub Actions/cron do provedor) | mais um lugar com segredo; `pg_cron` + Vault mantém tudo no projeto |
| Instalar Deno no CI e testar com `deno test` | outra ação de terceiros e outro runtime; a integração por HTTP testa o comportamento real |

## Consequências

- **Staging/produção**, uma vez por ambiente:
  - definir `PURGE_TRASH_SECRET` e `APP_ORIGINS` nos secrets das funções;
  - criar os segredos no Vault: `select vault.create_secret('<URL>/functions/v1/purge-trash', 'purge_trash_url'); select vault.create_secret('<mesmo segredo>', 'purge_trash_secret');`
  - conferir o job em `cron.job` e as respostas em `net._http_response`.
- A conferência de senha na exclusão passa pelo Auth (e pelo rate limit dele) a partir do IP da função; se o uso crescer, avaliar limite próprio.
- Credenciais de integração (passo 3 da ADR-019) entram na fase de Integrações.
