# Fase 14.4 — Zerados mais compacto e Salão dos Heróis de verdade

**Pré-requisito:** Fase 14.3 com merge. Você está autorizado a executar a **Fase 14.4**, e somente ela.

Retorno do dono em 19/12/2026, com uma imagem de referência do Salão dos Heróis feita com IA:

- **Zerados:** os cards estão grandes demais. Cabem poucos jogos na tela e rolar 300 zerados fica cansativo.
- **Salão dos Heróis:** hoje é só um campo de nome e uma lista. O dono quer **cadastrar** os heróis direito (foto, apelido, cor, observação) e uma página que dê vontade de abrir: um herói em destaque, uma galeria de cards, um "nível de parceria" que evolui conforme vocês zeram juntos, números da parceria e os últimos zeramentos juntos.

## Autorização e economia de uso

As mesmas regras das fases anteriores:

- Diante de dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas.
- Edições pontuais, com commit e push a cada parte estável.
- Migrations com carimbo **maior que a última** existente, grants explícitos para todos os papéis, e o `db push` é do dono.
- Nada contra a nuvem.
- Data real em relatórios e no roadmap.
- Estatísticas seguem o **doc 18**. Toda regra nova é numerada lá.
- Use a **próxima ADR livre**.

## O que a referência traz e o que **não** entra (decisões já tomadas)

A imagem de referência foi feita pensando em amigos da rede social. Aqui o Salão dos Heróis é o que a ADR-071 definiu: **quem joga com você, mesmo quem não usa o app, visível só para você**. Por isso:

| Na referência | Decisão |
|---|---|
| "Online agora / Offline" | **Não entra.** O app não registra presença: seria coletar dados novos, e a maioria dos heróis nem usa o app. |
| "Nível 20" (nível de jogador do amigo) | **Não entra.** O nível e o XP só aparecem no perfil do próprio dono (Fase 13). |
| "Nível de amizade 98%" | Vira **nível de parceria por faixas** (14.4C), calculado pela **quantidade de jogos zerados juntos**. Sem porcentagem inventada, sem XP e sem recompensa (ADR-028). |
| "Atividade recente" de amigos | Vira **"Últimos zeramentos juntos"**, só com os **seus** dados. O que os amigos fazem continua no Feed. |
| Artes de fundo com personagens | Só arte **própria e genérica** (gradiente ou ilustração do projeto, leve). Nada de personagens ou marcas de terceiros. |
| "Entrou em 12/03/2024" | Vira **"Primeiro zeramento juntos"**: a data real do primeiro zeramento em comum. |

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 14.4A — Zerados compacto (`feat/zerados-compacto`)

Hoje o grid tem no máximo 4 colunas e o card traz capa grande, 4 a 6 campos e uma captura.

- **Duas densidades**, com escolha lembrada nas preferências do usuário:
  - **Compacta (padrão):** capa menor; 3 colunas no celular, 5 no notebook e 6 a 8 em telas largas.
    - Sobre a capa, só o selo "2×" quando houver replay.
    - Embaixo, o título (no máximo 2 linhas) e uma linha com data da última · tempo · nota.
    - Sem captura. O modo co-op aparece como um ícone pequeno com rótulo acessível.
  - **Detalhada:** o card atual, mais enxuto: a captura só aparece no foco ou no hover; no celular, não aparece.
- A estante do topo ("Mais recentes", `HallShelf`) usa o mesmo card compacto.
- **Rolagem:** com 300 ou mais zerados a página continua fluida (janela virtual ou paginação, conforme a 14.3C).
- **Testes:** Vitest da troca de densidade e Playwright com 300 zerados da fixture. Inclua prints antes e depois (desktop 1366, ultrawide e celular).

### 14.4B — Cadastro completo do herói (`feat/herois-cadastro`)

- Botão **"Novo herói"** que abre um diálogo com:
  - nome (obrigatório);
  - apelido;
  - **foto**;
  - cor;
  - observação ("parceiro de Borderlands");
  - "É amigo no app?" (**opcional**), que liga o herói ao amigo (o que já existe da 14.2A). O herói é **qualquer pessoa que o dono decidir registrar**: amigo do site, do Discord, da família. A ligação só serve de atalho; nada no Salão depende dela.
- O mesmo diálogo edita o herói, também a partir da página dele.
- **Foto do herói:**
  - Upload com o **mesmo recorte do avatar do perfil** (`AvatarCropDialog`, Fase 13).
  - **Bucket privado** só do dono, com RLS por dono e limite de tamanho e tipo (JPG, PNG, WebP).
  - A imagem é recodificada e perde os metadados (EXIF/GPS) antes de salvar.
  - Leitura por URL assinada de curta duração.
  - A foto **nunca** aparece para outras pessoas, nem no perfil público, nem no Feed: é a foto de alguém que pode nem usar o app. Siga o doc 05 (uploads) e a ADR-030.
  - Sem foto, fica o que existe hoje (iniciais com a cor escolhida). Opcional: 8 a 12 **avatares genéricos próprios** para escolher. Arte do projeto, sem personagens de terceiros.
- Apagar o herói remove também a foto do Storage (e a limpeza diária cobre arquivos órfãos).
- **Testes:**
  - pgTAP: RLS das policies do bucket — outro usuário não lê, não lista e não sobrescreve.
  - Vitest: o diálogo.
  - Playwright: cadastrar com foto e editar.

### 14.4C — Salão dos Heróis com cara de salão (`feat/salao-redesenho`)

Use a imagem de referência como guia de **composição**, não de conteúdo (ver a tabela acima). Tudo calculado dos zeramentos com companheiros, como na 14.2A.

- **Herói em destaque:** o herói que o dono **fixar** (ação "Destacar"). Se nenhum estiver fixado, o de mais jogos zerados juntos nos últimos 12 meses.
  - Mostra foto grande, nome, apelido, observação, nível de parceria com a barra até a próxima faixa, jogos juntos, primeiro zeramento juntos e o botão "Ver história" (página do herói).
- **Galeria:** um card por herói com foto, nome, faixa de parceria e "N jogos · último em <data>".
  - Ordenar por nível de parceria, mais recente ou nome.
  - A busca continua.
  - Com 50 heróis, a galeria continua leve.
- **Nível de parceria (doc 18, regra nova; ADR curta):**
  - Faixas pela **quantidade de jogos diferentes zerados juntos** (decisão do dono, 19/12): Conhecido (1) · Companheiro (3) · Parceiro de batalha (8) · Aliado lendário (15) · Irmão de jornada (30).
  - Zerar o mesmo jogo de novo com a mesma pessoa conta 1 vez para o nível. O replay continua aparecendo na história e nos números.
  - Mostra quantos faltam para a próxima ("faltam 2 jogos zerados juntos").
  - É derivado e recalculável, **não** gera XP, medalha nem notificação.
  - Os nomes e limites das faixas ficam numa constante do domínio, fáceis de ajustar.
- **Números da parceria:**
  - heróis cadastrados;
  - jogos zerados com alguém;
  - **tempo zerando junto** (soma do tempo das conclusões com companheiro, com o rótulo do doc 18 e só o que tem tempo informado);
  - **taxa de co-op** (conclusões com companheiro ÷ conclusões com data, com o denominador visível no detalhe).
  - Cada número abre a lista (14.2C).
- **Últimos zeramentos juntos:** os 5 mais recentes, com capa, jogo, com quem e data, cada um levando à conclusão.
- **Página do herói** (`/companheiros/:id`):
  - o mesmo cabeçalho do destaque;
  - a lista de jogos juntos (com o card compacto da 14.4A);
  - a linha do tempo por ano;
  - a "Dificuldade" da 14.3A, quando houver.
- **Acessibilidade e celular:** destaque empilhado no celular, galeria em 2 colunas, foco visível e textos alternativos ("Foto de Ana").
- **Testes:** Vitest das faixas (limites 0, 1, 2, 3, 29, 30; replay do mesmo jogo não sobe a faixa), pgTAP dos números (RLS: só os próprios dados) e Playwright do Salão com destaque fixado.

## Ao terminar

1. Escreva `docs/relatorios/FASE-14.4.md` com prints (desktop, ultrawide e celular) do Zerados nas duas densidades, do diálogo de cadastro com foto, do Salão (destaque, galeria e números) e da página de um herói.
2. Liste as migrations para o `db push` e os buckets/policies novos.
3. Atualize os docs 04, 05 (upload de foto de terceiros), 07, 17 §0.1, 18 e as ADRs.
4. Marque a Fase 14.4 no roadmap com a data real.
5. Abra o PR e faça o merge.

Depois **pare**.
