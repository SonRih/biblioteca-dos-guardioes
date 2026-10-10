# ADR-020 — UUID v7 gerado no cliente

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D10 (+ R6)
- **Relacionadas:** ADR-029

## Contexto

O sistema terá criação local de entidades, funcionamento offline e fila de sincronização. IDs precisam ser gerados sem coordenação, sem colisão e com bom desempenho de índice no PostgreSQL.

## Decisão

1. **UUID v7** em todas as tabelas: gerado no cliente para dados do usuário e no servidor para catálogo e registros de sistema.
2. O servidor valida formato e versão do UUID recebido.
3. `created_at` é sempre do servidor; o horário do cliente vai em `client_created_at` (informativo) e nunca é usado para autorização ou ordem de concorrência.
4. **Geração no servidor:** verificar a versão do Postgres ao criar o projeto local; usar `uuidv7()` nativo se disponível (PostgreSQL 18+), senão uma função própria versionada em migration.
5. O ID não é segredo nem controle de acesso: RLS `WITH CHECK (user_id = auth.uid())`.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| UUID v4 | aleatório; fragmenta índices B-tree |
| ULID | não é o tipo `uuid` nativo |
| bigserial | impossível gerar offline; enumerável |
| Snowflake | exige coordenação de worker |

## Consequências

- O UUID v7 revela o instante de criação, aceitável neste domínio.
- O ID funciona como chave de idempotência em reenvios.

## Notas

- **2026-10-09 — Postgres 17 e função própria (item 4 resolvido).** Por enquanto, **todos os ambientes usam PostgreSQL 17** (local `major_version = 17` em `supabase/config.toml`, CI e staging; produção nasce na mesma versão). O PG 17 não tem `uuidv7()` nativo nem a extensão `pg_uuidv7` disponível no Supabase local, então **a Fase 1 cria uma função própria de UUID v7, versionada em migration** e coberta por pgTAP (versão 7, variante RFC 9562 e ordenação temporal). A mesma migration provê a validação de versão do item 2. Migrar para `uuidv7()` nativo exige subir todos os ambientes para PG 18+ e uma nova ADR.
