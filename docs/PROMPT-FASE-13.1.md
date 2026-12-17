# Fase 13.1 — Visibilidade da biblioteca importada (correção urgente)

A Fase 13 foi aprovada. Este é um **hotfix**, e vem antes da Fase 14.

O dono e o irmão criaram contas, ficaram amigos e **não conseguem ver a biblioteca um do outro**:
- o dono tem 141 jogos (137 importados da Steam);
- quem é amigo vê só os **3** jogos que ele adicionou à mão;
- o irmão tem 13 jogos, e o dono não vê nenhum.

## Causas encontradas na revisão

1. **As importações ignoram a visibilidade padrão do usuário.**
   - `20261106090000_integracoes.sql` (≈ linha 798) cria `user_games` com `visibility = 'PRIVATE'` fixo.
   - `20261107090000_import_zerados.sql` (≈ linha 265) faz o mesmo nos jogos e nas conclusões.
   - A adição manual usa `private.default_visibility(user, 'game')`, que respeita a escolha do onboarding ("Amigos" pré-selecionado para a biblioteca). Por isso só os jogos manuais aparecem.
2. **"Ver como os outros veem" engana.** O botão só abre `/u/:username` **com o próprio dono logado**. A RLS do dono mostra tudo (141 jogos), não o que um visitante ou um amigo vê.
3. **Perfil de amigo sem explicação.** O perfil do irmão mostra a biblioteca vazia, sem dizer se ela é privada, se os jogos são privados ou se não há jogos.

## Autorização e economia de uso

São as mesmas regras das fases anteriores:
- dúvida técnica → opção mais segura e alinhada às ADRs, registrada; siga **sem** o diálogo de perguntas;
- edições pontuais, com commit e push a cada parte estável;
- **migrations:** carimbo **maior que** `20261113090000`, grants explícitos, `db push` do dono;
- nada contra a nuvem;
- data real em relatórios e roadmap.

**Privacidade:** "privado por padrão" continua valendo. **Nunca torne visível em lote algo que o dono não escolheu.**

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 13.1A — Importação respeita o padrão e correção com consentimento (`fix/visibilidade-importacao`)

**Importações respeitam o padrão.** Toda criação de `user_games`, conclusões e outros itens por importação (Steam, Playnite, planilha de zerados, onboarding "Traga sua biblioteca" e "Entrar todos") usa `private.default_visibility(user, tipo)`, como a adição manual.

**Teste pgTAP:**
- quem tem `default_game_visibility = FRIENDS` importa, e o amigo vê os jogos importados;
- o não amigo e o anônimo não veem;
- quem tem o padrão PRIVATE continua privado.

**Corrigir o que já foi importado, com consentimento** (sem migration que mude visibilidade sozinha):
- **Detecção:** jogos `origin = IMPORT` com visibilidade mais restrita que o padrão atual do usuário e que **o usuário nunca editou** (critério auditável, ex.: `row_version` inicial).
- **Aviso na Biblioteca:** "137 jogos importados estão como **Só eu**, mas o seu padrão é **Amigos**. [Aplicar o padrão a esses 137] [Manter como está]".
- **Aplicação:** RPC idempotente que só aplica a esses jogos e respeita o teto da cadeia (a visibilidade da biblioteca no perfil continua limitando).
- O aviso aparece até o dono escolher.

**Visibilidade em lote na Biblioteca:**
- selecionar vários jogos (ou "todos do filtro") e mudar a visibilidade;
- confirmação mostrando a quantidade;
- RPC no servidor;
- só o próprio dono;
- respeita a regra da mais restritiva.

### 13.1B — Pré-visualização honesta e perfil de amigo claro (`fix/preview-perfil`)

**"Ver como os outros veem" de verdade:**
- um seletor **"Ver como: Visitante (sem conta) · Amigo"** abre o perfil **filtrado como esse leitor veria**;
- feito no servidor: as RPCs/visões do perfil público aceitam um nível de leitor simulado, **só quando quem chama é o dono**, e **só podem restringir**, nunca ampliar;
- faixa fixa no topo: "Pré-visualização: é assim que um amigo vê seu perfil";
- **pgTAP:** a simulação pelo dono bate com a leitura real de um amigo e de um anônimo; ninguém além do dono pode simular; a simulação nunca mostra mais do que a leitura real.

**Perfil de amigo e público, com estados claros:**
- "A biblioteca de Fulano é privada" quando a seção da biblioteca está fechada para o leitor;
- "Fulano ainda não compartilhou jogos com amigos" quando a seção está aberta, mas todos os jogos estão restritos;
- vazio de verdade quando não há jogos;
- a contagem exibida é a dos jogos **visíveis para o leitor**, nunca o total do dono;
- **"Ver tudo"** aparece sempre que houver mais jogos visíveis do que os da prévia, inclusive para amigos.

**Varredura das outras seções do perfil**, com a mesma lógica de estado e contagem: Zerados, coleções, wishlist, estatísticas públicas, medalhas e vitrine.

**Playwright, com dois usuários amigos:**
- A importa a Steam simulada com o padrão "Amigos" → B vê os jogos;
- A tinha jogos importados como "Só eu" → aplica o padrão pelo aviso → B passa a ver;
- A usa "Ver como: Amigo" e vê exatamente o que B vê;
- um visitante sem conta vê só o que é público.

## Ao terminar

1. Escreva `docs/relatorios/FASE-13.1.md`, com prints do aviso, do seletor de pré-visualização e do perfil de amigo nos três estados, e as migrations para o `db push`.
2. Marque a Fase 13.1 no roadmap com a data real.
3. Abra o PR e faça o merge.

Depois **pare**.
