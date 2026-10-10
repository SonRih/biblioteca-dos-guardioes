# ADR-036 — Raiz de composição única em `src/app`

- **Status:** APROVADA
- **Data:** 2026-10-09
- **Decisão de origem:** fechamento da Fase 0
- **Relacionadas:** ADR-026

## Contexto

A ADR-026 proíbe a UI (`src/app`, `src/features`) de importar `infrastructure`. Mas alguém precisa instanciar os adaptadores (Supabase, Dexie, IGDB…) e ligá-los às portas que os casos de uso consomem. Sem um ponto definido, a tendência é abrir exceções pontuais no lint ou deixar componentes criarem adaptadores, o que espalha infraestrutura pela UI.

## Decisão

1. **Um único arquivo, `src/app/composition.ts`, é a raiz de composição** e a única exceção autorizada a importar `src/infrastructure`.
2. Ele só **instancia adaptadores e os liga às portas** (`domain/ports`), exportando as dependências já montadas. Não contém regra de negócio, componentes nem lógica de tela.
3. A composição pertence à camada `app`: só `app` a importa (ex.: `main.tsx` a entrega aos providers). `features` recebe dependências por providers/hooks, nunca importando a composição.
4. A exceção vale apenas para `infrastructure`. SDKs de dados (`@supabase/*`, `dexie`) continuam restritos a `infrastructure`: a composição usa as fábricas que a infraestrutura exporta.
5. O lint de fronteiras aplica a regra pelo **caminho exato** (`boundaries/files`, categoria `composition`). Outro arquivo em `src/app`, inclusive outro `composition.ts` em subpasta, continua bloqueado.
6. O arquivo só é criado quando houver o primeiro adaptador a ligar (ADR-033).

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Liberar `app` inteiro para importar `infrastructure` | qualquer tela poderia usar o SDK diretamente |
| Composição dentro de `infrastructure` | `infrastructure` passaria a conhecer a árvore da aplicação e os providers |
| Container de injeção de dependências | cerimônia excessiva para o tamanho do projeto |
| Exceções por arquivo conforme a necessidade | lista crescente e sem critério; cada uma vira precedente |

## Consequências

- Trocar a implementação de uma porta (ex.: repositório "local + fila" na fase Offline, ADR-029) muda só a composição.
- Testes de componentes injetam fakes pelos mesmos providers, sem tocar em `infrastructure`.
- Mover ou renomear o arquivo exige atualizar `COMPOSITION_FILE` em `eslint.config.js` e esta ADR.
- Prova de fechamento da Fase 0 (arquivos temporários, depois removidos): `src/app/composition.ts` importando `infrastructure` passou; `src/app/not-composition.ts`, `src/app/sub/composition.ts` e `src/features/probe/probe.ts` (importando a composição) falharam; a composição importando `@supabase/supabase-js` também falhou.
