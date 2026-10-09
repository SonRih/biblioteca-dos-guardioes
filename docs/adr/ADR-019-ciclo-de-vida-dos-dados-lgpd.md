# ADR-019 — Ciclo de vida dos dados e LGPD

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D9 (+ R4)
- **Relacionadas:** ADR-014, ADR-029, ADR-030

## Contexto

Mesmo sendo inicialmente pessoal, o sistema é multiusuário e precisa permitir exclusão, anonimização e exportação sem decisões que as tornem impossíveis depois.

## Decisão

1. **Lixeira de 30 dias:** exclusões do usuário são lógicas (`deleted_at`) e podem ser desfeitas por 30 dias; depois um job faz o **expurgo físico** (linhas e objetos do Storage).
2. Exclusão lógica de um agregado (ex.: `user_game`) propaga `deleted_at` aos filhos na mesma transação, com `deleted_batch_id` para que o desfazer restaure exatamente o que foi apagado junto.
3. **Exclusão de conta:** job no servidor com reautenticação, nesta ordem:
   1. converter participações do usuário em conclusões alheias para `REMOVED`;
   2. apagar objetos do Storage em `{user_id}/`;
   3. revogar e apagar credenciais de integração;
   4. apagar o usuário em `auth.users` → cascata para `profiles` e todos os dados pessoais.
4. **Exportação:** JSON + CSV, gerados no servidor, disponíveis por link assinado de curta duração.
5. `ON DELETE` de cada FK está documentado no doc 04.
6. `data_requests` registra pedidos de exportação e exclusão (sem conteúdo pessoal), como prova de atendimento.
7. Logs sem tokens, e-mails ou conteúdo de notas.
8. Backups retêm dados até sua expiração; isso deve constar na política de privacidade.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Só exclusão física | sem desfazer; quebra a sincronização (sem tombstones) |
| Exclusão lógica permanente | retenção sem base legal |

## Consequências

- Toda tabela nova com dado pessoal declara: dono, `ON DELETE`, inclusão no export e regra de expurgo.
- Um teste compara as tabelas existentes com a lista coberta por export e exclusão.
