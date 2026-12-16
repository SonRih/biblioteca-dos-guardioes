# ADR-038 — Schema `private` para funções internas e grants explícitos

- **Status:** APROVADA
- **Data:** 2026-10-12
- **Decisão de origem:** Fase 1, Etapa 1A (convenção respondida pelo dono do produto)
- **Relacionadas:** ADR-018, ADR-021, ADR-030

## Contexto

No Supabase, toda função do schema `public` vira endpoint `/rpc` da API, e toda tabela nova em `public` recebe por padrão grants amplos para `anon` e `authenticated`. Funções auxiliares (triggers, UUID v7, validadores, `can_view`, `has_role`) não são casos de uso e não devem ser chamáveis pela API. A ADR-030 exige grants por coluna para impedir mass assignment.

## Decisão

1. **Schema `private`**, fora de `api.schemas`, para funções internas: triggers, `uuid_generate_v7`, `uuid_is_v7`, validadores (`is_valid_partial_date`, `is_valid_timezone`, `normalize_title`), `can_view`, `are_friends`, `has_role`, `profile_visibility`, e a sequência `sync_seq`.
2. Em `public` ficam tabelas, enums e apenas as **RPCs de domínio** (`set_status`, `complete_game`, `merge_game`…), cada uma com grant explícito.
3. `anon`, `authenticated` e `service_role` têm `USAGE` em `private`, porque políticas, `DEFAULT`, `CHECK` e colunas geradas executam com o papel de quem consulta. `EXECUTE` é concedido função a função; tabelas e sequências de `private` não têm grants para clientes.
4. **Nenhuma função executável por `PUBLIC`.** Como `alter default privileges ... in schema` não remove o padrão global do Postgres, toda migration que cria funções em `private` termina com `revoke execute on all functions in schema private from public`.
5. **Grants explícitos:** toda tabela de `public` começa com `revoke all ... from anon, authenticated`; depois recebe só os privilégios necessários, **por coluna** quando há escrita.
6. Testes de inventário falham o CI se houver função `SECURITY DEFINER` sem `search_path` vazio, função executável por `PUBLIC`, função de `public` executável por `anon` fora da allowlist ou sequência acessível a clientes. Um teste de retrato compara os grants de tabela e de coluna de `anon`/`authenticated` com a lista esperada: toda tabela nova entra nele no mesmo PR.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Tudo em `public` com `REVOKE`/`GRANT` por função | helpers continuam visíveis como endpoints para quem tiver `EXECUTE` (ex.: `can_view` com `viewer` arbitrário) |
| `auto_expose_new_tables = false` no `config.toml` | vale só para o ambiente local; migrations precisam ser iguais em todos os ambientes |

## Consequências

- Políticas referenciam funções qualificadas (`private.can_view(...)`).
- Um esquecimento de grant aparece como falha do teste de retrato, não como exposição silenciosa.

## Emenda 9.2 (2026-12-15): nenhuma permissão depende de padrão do ambiente

No primeiro staging (projeto novo com "Grant API access to new tables automatically" desligado), `service_role` só tinha TRIGGER, REFERENCES e TRUNCATE nas tabelas de `public`, e as Edge Functions falharam (`catalog-search`: "falha ao ler as dimensões"). Localmente passava porque o Docker concede esses privilégios por padrão, e nenhuma migration os concedia.

Decisão: a migration `20261103090000_grants_service_role.sql` concede **explicitamente** a `service_role` SELECT, INSERT, UPDATE e DELETE em todas as tabelas de `public` (USAGE e SELECT nas sequências) e EXECUTE nas RPCs de `public` que as Edge Functions chamam; `alter default privileges for role postgres in schema public` cobre tabelas e sequências futuras. Auth e Storage são serviços com papéis próprios e não dependem desses grants; as Edge Functions só acessam tabelas de `public`. Os grants de `anon` e `authenticated` não mudam.

Regra: todo grant de que o app precisa vem de migration, para qualquer papel. O pgTAP `003_service_role_grants.test.sql` lê `relacl`, `proacl` e `pg_default_acl` (não o padrão do ambiente) e falha se alguma tabela de `public` ficar sem os quatro privilégios explícitos. O `pnpm deploy:check` confere que a migration existe e cobre as tabelas.

