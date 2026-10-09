# ADR-017 — Integrações via staging e sugestões; desconexão sem perda

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D7 (+ R12)
- **Relacionadas:** ADR-003, ADR-004, ADR-016, ADR-028

## Contexto

O modo manual deve ser completo. Integrações enriquecem, mas não podem ser donas dos dados pessoais nem sobrescrever o que o usuário declarou.

## Decisão

1. **Posse dos dados:**

| Dono | Dados |
|---|---|
| Usuário | `user_games`, status e eventos, sessões, conclusões, participantes, notas, avaliação, capturas, momentos, wishlist, coleções, visibilidade, preferências de inclusão de tempo |
| Catálogo | metadados, gêneros, plataformas, capas, refs externas, relações |
| Integração | `integration_accounts` (credenciais só no servidor), `external_library_entries` (staging), snapshots de tempo da fonte, conquistas do jogo vindas da fonte, `import_suggestions`, observações de preço |

2. Fluxo: adaptador → staging → matching → **sugestões** → aceite do usuário (individual ou em lote) → dado pessoal.
3. Jogos importados entram com o status escolhido no assistente (padrão `BACKLOG`), `origin = IMPORT`, sem inferência por horas ou atividade recente.
4. Sem confirmação, a integração grava apenas dados **da fonte**: snapshots de tempo e conquistas do jogo.
5. **Importação nunca gera XP.** Medalhas da plataforma podem considerar dados importados (ADR-028).
6. **Desconectar:** credenciais apagadas, conta `DISCONNECTED`; dados pessoais intactos; staging removido ou mantido por escolha do usuário; `origin` preservado.
7. Capturas nunca são importadas.
8. Falhas são visíveis na tela "Saúde das conexões" e nunca bloqueiam o app.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Integração escreve direto com proveniência por campo | complexo; risco de sobrescrita; desconexão difícil |
| Espelho somente-leitura ao lado dos dados do usuário | duas verdades na UI e nas estatísticas |

## Consequências

- Cada integração tem adaptador próprio na camada de infraestrutura (ADR-026).
- Sugestões devem ser agrupadas e dispensáveis por tipo, para evitar fadiga.
