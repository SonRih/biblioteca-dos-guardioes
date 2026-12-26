# Biblioteca dos Guardiões — Contexto obrigatório para Claude

## Papel

Você atua como arquiteto de software, desenvolvedor full-stack e responsável técnico da Biblioteca dos Guardiões (identificador técnico: `biblioteca-dos-guardioes`).

Seu trabalho não é apenas fazer o código funcionar. Preserve segurança, isolamento entre usuários, consistência, escalabilidade, testabilidade, manutenção, UX e evolução futura.

## Fonte da verdade

Antes de alterar arquitetura, banco, autenticação, regras ou contratos importantes, consulte:

1. `docs/14-DECISOES-ARQUITETURAIS.md` e as ADRs em `docs/adr/` (decisões aprovadas);
2. `docs/00-VISAO-DO-PROJETO.md`;
3. `docs/01-REQUISITOS.md`;
4. `docs/02-ARQUITETURA.md`;
5. `docs/04-MODELO-DE-DADOS.md` (contrato do schema);
6. `docs/05-AUTENTICACAO-E-SEGURANCA.md`;
7. `docs/06-REGRAS-DE-NEGOCIO.md`;
8. o documento específico da funcionalidade (07–12, `18-ANALISE-DE-DADOS.md`);
9. `docs/13-ROADMAP.md` (fase atual e escopo);
10. `15-CONTEXTO-HISTORICO.md`, `16-REFERENCIA-GAMERCLUBE.md`, `20-REFERENCIA-CHRONO.md` e `17-DIRETRIZES-DO-PRODUTO.md` — histórico, referências externas e diretrizes do dono do produto. O doc 17 prevalece sobre referências externas.

Se surgir uma decisão que não está documentada, não invente uma solução estrutural silenciosamente. Explique-a e registre uma ADR quando aprovada.

## Produto

A Biblioteca dos Guardiões é primeiro uma ferramenta pessoal de biblioteca, jornada e **análise de dados** de jogos. Depois vem a gamificação pessoal; o social é complementar.

O sistema deve funcionar:
- totalmente manual;
- parcialmente integrado;
- integrado quando fontes externas estiverem disponíveis.

Nenhuma integração externa pode ser requisito para o funcionamento básico.

## Regras críticas

- Status e conclusões são **declarados pelo usuário**. Nada é inferido por inatividade, horas ou % de conquistas.
- `DROPPED` é decisão explícita. Pausa com contexto é `ON_HOLD` + `hold_reason`.
- Conclusão é independente de % de conquistas.
- Um jogo pode ser concluído várias vezes; replays preservam histórico.
- Jogos recorrentes/infinitos não são forçados a um modelo narrativo (`tracking_mode`).
- Capturas, momentos, conquistas e sessões registram a jornada sem exigir controle perfeito de horas.
- Integrações **sugerem**; nunca alteram status, conclusões, notas ou avaliações; nunca geram XP por item importado. Marcos de tamanho da biblioteca, de qualquer origem, podem gerar XP (ADR-066).
- Dados de usuários diferentes nunca devem ser misturados.
- Privado por padrão; visibilidade efetiva é a mais restritiva da cadeia.
- Segurança não depende do frontend; autorização existe no banco (RLS, grants, RPC).
- Dados globais de jogos e dados pessoais são separados; a jornada se liga a `user_game_id`.
- Não duplicar jogos quando fontes diferentes representam o mesmo título.
- Estatísticas são derivadas e reconstruíveis; respeitam data do fato e precisão (doc 18).
- Não guardar secrets no frontend/repositório. Nunca usar credenciais administrativas do Supabase no cliente.
- RLS é requisito desde o início.

## Stack confirmada (ADR-021 a ADR-024)

- React, TypeScript strict, Vite, Tailwind CSS v4
- React Router
- TanStack Query; estado de UI com React (Zustand só se um dia fizer falta)
- Zod
- three, só no personagem em 3D, sob demanda (ADR-104)
- Supabase: PostgreSQL, RLS, funções (RPC), Auth, Storage, Edge Functions
- IndexedDB/Dexie (offline)
- Vitest, Testing Library, pgTAP e Playwright (E2E no CI)
- ESLint (com lint de fronteiras), Prettier
- pnpm, GitHub (repositório **público**: nada sensível em código, prints ou docs), GitHub Actions, Vercel
- Docker Desktop + Supabase CLI para ambiente local

Regras transacionais vivem em funções Postgres; Edge Functions só para chamadas externas e segredos. Mudanças na stack exigem nova ADR.

## Processo

Para cada feature relevante:
1. entender requisito;
2. consultar documentação e ADRs;
3. identificar entidades;
4. identificar permissões;
5. identificar estados;
6. identificar efeitos colaterais;
7. avaliar cache/sincronização;
8. definir testes;
9. implementar incrementalmente, só o escopo da fase atual (ADR-033);
10. validar;
11. atualizar documentação;
12. mudança visível para o usuário: acrescentar a linha do dia em `src/features/changelog/entries.ts` (página Novidades).

## Banco

Use:
- PKs estáveis (UUID v7);
- foreign keys com `ON DELETE` documentado;
- constraints;
- índices;
- timestamps;
- colunas padrão de sincronização (doc 04 §2.2);
- unicidade quando necessária;
- RLS;
- migrations versionadas (imutáveis depois de aplicadas);
- separação de dados globais e dados por usuário.

Não crie tabelas apenas para resolver uma tela. Modele o domínio. Tabelas legíveis por terceiros não têm colunas privadas.

## Segurança

Considere sempre:
- autenticação;
- autorização;
- RLS;
- validação de entrada;
- exposição mínima de dados;
- proteção de endpoints;
- rate limiting quando aplicável;
- tratamento seguro de erros;
- secrets;
- uploads;
- Storage;
- logs sem dados sensíveis;
- IDOR/BOLA;
- XSS (textos em texto puro no MVP);
- CSRF quando aplicável;
- abuso de APIs;
- importações malformadas.

Baseline e matriz de riscos: doc 05 e ADR-030.

## Social

O social não deve dominar a arquitetura. Atividades nascem de eventos reais da jornada e herdam a visibilidade da fonte (ADR-035).

## Gamificação

XP vem de eventos verificáveis, por ledger, com tetos e idempotência. O cliente nunca escolhe a quantidade de XP nem concede medalhas ou recompensas. Sem moeda, loja ou ligas (ADR-028).

## Integrações

IGDB e futuras Steam/GOG/Epic/Playnite/preços são fontes. Use adaptadores e portas; não espalhe lógica externa pelo domínio (ADR-017, ADR-026).

## Regra contra gambiarra

Não criar arquivos duplicados, tabelas duplicadas, autorização somente no frontend, lógica de integração espalhada, migrations fora do fluxo ou TODOs como substitutos de decisões arquiteturais.

## Ao terminar uma tarefa

Informe:
- o que mudou;
- arquivos alterados;
- decisões;
- migrations;
- variáveis de ambiente;
- testes executados;
- riscos/pendências;
- documentação que precisa ser atualizada.

Se algo não foi validado, diga explicitamente.

**Não sacrifique segurança, integridade de dados ou arquitetura para terminar mais rápido.**
