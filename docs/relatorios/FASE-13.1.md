# Relatório da Fase 13.1 — Visibilidade da biblioteca importada (hotfix)

Data: 2026-12-17. Duas etapas, cada uma com PR, CI verde e merge squash: #89 (13.1A) e este PR (13.1B, com este relatório e o roadmap).

## O problema
O dono e o irmão ficaram amigos e não viam a biblioteca um do outro: 141 jogos (137 da Steam) para o dono, só 3 visíveis ao amigo. Três causas:
1. as importações criavam jogos e conclusões como `PRIVATE` fixo, ignorando o padrão escolhido no onboarding (a adição manual respeitava);
2. "Ver como os outros veem" abria o perfil com o próprio dono logado, e a RLS do dono mostra tudo;
3. o perfil de um amigo mostrava a biblioteca vazia sem explicar por quê.

## O que entrou

### 13.1A — importação respeita o padrão (#89, ADR-068)
- **Steam, Playnite, planilha de zerados, aceitação de sugestões, onboarding e "Entrar todos"** passam a usar `private.default_visibility` (jogos e conclusões), como a adição manual. Quem manteve o padrão "Só eu" continua privado.
- **Correção do que já foi importado, só com consentimento.** Nenhuma migration altera visibilidade. Aviso na Biblioteca: "137 jogos importados estão como **Só eu**, mas o seu padrão é **Amigos**" com **Aplicar o padrão a esses 137** e **Manter como está**. O aviso vale até a escolha. Candidato = importado (`origin = IMPORT`), **nunca editado** (`row_version = 1`) e mais restrito que o alvo; o alvo é o padrão do dono **limitado pela seção "biblioteca" do perfil** (nunca ampliado além do teto). A RPC é idempotente e age só sobre quem chama; as conclusões importadas e não editadas entram na mesma escolha.
- **Visibilidade em lote** na Biblioteca: "Selecionar jogos", "Selecionar todos os N do filtro", confirmação com a quantidade, RPC `set_games_visibility` (só os do dono, até 500 por chamada; a leitura continua pela cadeia mais restritiva).

### 13.1B — pré-visualização honesta e perfil claro (este PR)
- **"Ver como: Visitante (sem conta) · Amigo"** (seletor no Perfil e no painel "Seu perfil público") abre o perfil como esse leitor o veria, com **faixa fixa** no topo ("Pré-visualização: é assim que um amigo vê seu perfil") e troca de leitor.
- **Feito no servidor.** `public_profile_state` e `profile_preview_data` aplicam a regra de leitura por nível (qualquer pessoa, amigo, dono). A simulação só existe para o dono olhando o próprio perfil e só aceita níveis **menores** que o dele: **só restringe**. "Visitante" segue sendo leitura real sem sessão; só o amigo é simulado.
- **Estados claros** em Biblioteca, Zerados e Wishlist (e Estatísticas/Medalhas): "A biblioteca de Fulano é privada" (seção fechada), "Fulano ainda não compartilhou jogos com amigos" (aberta, tudo restrito), vazio de verdade. A contagem é a dos jogos **visíveis ao leitor** e "Ver tudo" aparece sempre que houver mais que a prévia (limite de leitura subiu de 500 para 2000). Nunca se revela o total do dono nem contagem de seção fechada.
- Coleções não aparecem no perfil público hoje; ficam registradas para quando aparecerem.

## Migrations (para o `db push`, nesta ordem)
| Migration | O que faz |
|---|---|
| `20261114090000_visibilidade_importacao.sql` | Importações com a visibilidade padrão; `import_visibility_overview`, `apply_import_visibility_default`, `dismiss_import_visibility_prompt`, `set_games_visibility`; coluna `user_settings.import_visibility_prompt_dismissed_at`. **Não altera nenhum item existente.** |
| `20261115090000_perfil_previa.sql` | `public_profile_state` (liberada também para anônimo), `profile_preview_data` e as funções de nível de leitor. Grants explícitos, inclusive `service_role`. |

Se faltar alguma anterior (`20261110090000` a `20261113090000`), o mesmo `pnpm exec supabase db push` aplica tudo.

## Edge Functions e variáveis
Nenhuma Edge Function nova e nenhuma variável nova. (Continua pendente o deploy de `steam-sync`, da Fase 13D.)

## O que o dono precisa fazer
1. `pnpm exec supabase db push`.
2. Abrir a Biblioteca: o aviso "N jogos importados estão como Só eu…" aparece. Decida: **Aplicar o padrão** (seus amigos passam a ver) ou **Manter como está**.
3. No Perfil, usar "Ver como: Amigo" para conferir o que o irmão vê, e pedir a ele que confirme.
4. Se a biblioteca ainda parecer vazia para ele, conferir em Configurações → Privacidade que a seção **Biblioteca** está em "Amigos" (ela limita tudo).

## Prints (`docs/relatorios/img/`, desktop e mobile)
`f131-aviso-importados`, `f131-previa-amigo`, `f131-previa-visitante`, `f131-biblioteca-privada` (seção fechada) e `f131-biblioteca-restrita` (aberta, tudo restrito).

## Testes executados
- **pgTAP:** `317_visibilidade_importacao` (33: importação com padrão Amigos → amigo vê, não amigo e anônimo não; padrão PRIVATE continua privado; candidatos auditáveis; idempotência; teto da seção biblioteca; lote só do dono) e `318_perfil_previa` (26: o estado e as listas simulados batem com a leitura real de um amigo e de um anônimo; ninguém além do dono simula; não existe nível maior; estados fechada/restrita/vazia). Suíte completa passando (55 arquivos).
- **Vitest:** 684 passando (aviso, "Manter como está", teto explicado, lote com confirmação, estados e faixa da pré-visualização). ESLint, tsc e Prettier limpos.
- **Playwright (`visibilidade`):** dois amigos; A importa a Steam simulada com "Amigos" e B vê; legado "Só eu" corrigido pelo aviso e B passa a ver; "Ver como: Amigo" mostra a A exatamente o que B vê; visitante sem conta só vê o público e bate com a pré-visualização. Localmente rodei o fluxo sem a etapa da Steam (o runtime local das Edge Functions está parado) e passou em desktop e mobile; a etapa da Steam roda no CI.

## Decisões e limites
- **Privado por padrão continua valendo:** nada fica visível em lote sem escolha do dono.
- "Nunca editado" = `row_version = 1`: qualquer edição (status, favorito, plataforma…) tira o item do aviso, por segurança. Esses itens podem ser ajustados pela seleção em lote.
- O alvo respeita a seção **Biblioteca** do perfil: com ela em "Só eu", o aviso nem aparece (não há o que ampliar).
- `public_profile_state` revela, a quem pode abrir a seção, apenas se existem itens que ele não vê (um booleano), como pedido.
