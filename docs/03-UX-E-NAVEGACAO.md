# 03 — UX e Navegação

## Áreas

**Menu principal** (Fase 15, ADR-086; antes Fase 11A), numa linha só, com ícone, nesta ordem: **Início**, **Biblioteca**, **Zerados**, **Estatísticas**, **Salão dos Heróis**. A página atual fica destacada em âmbar. No celular, o menu desce para uma segunda linha que rola na horizontal.

**Menu "Mais"** (nada foi removido; sempre um menu, em qualquer largura): Wishlist, Coleções, Amigos (com o contador de pendências), Feed (com o contador de novidades), Perfil (a página do seu perfil, com banner, nível, vitrine e Zerados recentes; editar fica em Configurações → Perfil), Novidades (o changelog do app, agrupado por dia, com filtro por tipo e um ponto âmbar enquanto houver atualização não vista neste aparelho) e Configurações. O contador total aparece no "Mais" e ao lado do avatar.

Outras telas: **Jogo** (página do jogo), **Resumo do ano**.

- **Zerados** (antes "Hall da Fama"): rota `/zerados`; `/hall-da-fama` redireciona, preservando a busca.
- **Coleções** são listas manuais ("uma franquia ou jogos para jogar com a squad"). Agrupar franquias automaticamente pelo IGDB é ideia futura, fora da Fase 11.

## Landing e páginas públicas (Fase 3)

- `/` mostra a **landing** para visitantes e o **Início** para quem está logado (o guard da área logada injeta a landing só na raiz; as demais rotas privadas levam ao login).
- Mensagem (docs 00 e 17): biblioteca e análise da jornada em primeiro plano; progresso pessoal (medalhas, títulos) em segundo; amigos como complemento. Funciona 100% manual. O que ainda não existe aparece como **"em breve"**, com um aviso "em construção".
- Seções: o que é (3 pilares, na ordem do foco), como funciona (3 passos), destaques, chamada final. Marca: emblema SVG próprio (escudo + livro aberto) e wordmark; favicon; `theme-color`; meta description e Open Graph.
- Rodapé com **Termos de uso** e **Política de privacidade** (rascunhos, ADR-019).
- 404 e erro genérico (sem detalhes técnicos) com a mesma identidade.

## Perfil público (Fase 3B)

- **Rota:** `/u/:username`, pública, com ou sem sessão. Mostra só o que a RLS devolve para quem olha (ADR-018):
  - cartão (avatar ou iniciais, nome, @) para quem tem conta, e para anônimos só se o perfil for `PUBLIC`;
  - bio quando `can_view` permite.
- **Privado:** o perfil privado mostra "Este perfil é privado" junto do cartão permitido. Para anônimos, inexistente e privado dão a mesma resposta ("Perfil não disponível").
- **Seções futuras:** biblioteca, estatísticas e medalhas aparecem como espaço reservado discreto ("Nada para mostrar aqui ainda").
- **No perfil do usuário:** painel "Seu perfil público" explica quem vê o quê (a partir das próprias configurações). Leva a `/u/:username` e à **pré-visualização** `/u/:username?como=visitante`, que consulta com um cliente Supabase **sem sessão**: é a RLS de um anônimo de verdade, não uma simulação no cliente.

## Personagens e cartas (25/12/2026)

- **Criador de Guardiões** (ADR-096): rotas `/personagem` (link "Meu personagem", no topo do Salão) e `/companheiros/:id/personagem` ("Personalizar <nome>"). Tela cheia: personagem no pedestal, partes à esquerda e opções à direita, já no corpo da pessoa; no celular, o personagem fica no alto e as opções rolam embaixo. Desfazer, refazer, sorteio, rosto de perto e miniaturas. Nada é salvo antes de "Salvar"; sair com mudanças pergunta antes. O **Guardião** é o primeiro modelo e o personagem de quem ainda não montou o seu. O personagem do centro é 3D e a câmera chega perto da parte que está sendo mexida; dá para voltar ao corpo inteiro. A roupa se divide em tronco, calça, calçado e luvas, e cada peça mostra as zonas de cor que tem, com paleta e cor livre (ADR-122). Os quatro personagens inteiros avisam que não se misturam.
- **Meus visuais** (ADR-096): aba do criador só no personagem do próprio jogador. Até oito, com nome; tocar troca, "Atualizar" grava o visual atual por cima e "Apagar" confirma.
- **Pedestal** (ADR-096): no Salão e na página do companheiro, o herói fica em pé sobre a pedra, com o aro aceso na cor dele. Quem usa foto continua sem pedestal.
- **Amizade no Salão** (26/12): o pedestal muda com o nível de parceria (pedra, bronze, aço, mármore, cristal). A página do companheiro mostra o **Caminho da amizade**, com as cinco salas, o que já foi alcançado e o que falta. O herói em destaque leva as capas dos últimos cinco jogos zerados juntos.
- **A sala da dupla** (ADR-126): cada nível é um lugar (garagem, sala de jogos, quartel, fliperama e Grande Salão), com os mascotes dos dois no chão. Aparece no destaque do Salão e no alto da página de cada herói. "Ver a sala inteira", no Salão, e "Ver as salas por dentro", no Caminho da amizade, abrem a visita em tela cheia: a sala grande, as cinco para tocar, "Usar esta sala" nas que já são da dupla e quanto falta nas outras. No celular, o dedo leva a sala para os lados.
- **Pose e título** (ADR-099): na página do companheiro, a pose no pedestal (de pé ou comemorando, a partir de 8 jogos juntos) e o título conquistado que aparece embaixo do nome. No Caminho da amizade, cada sala já alcançada tem "Usar esta sala".
- **Festas e skins no Início** (ADR-101): a festa aparece uma semana antes de começar, com arte, missões e avanço, até o baú ser aberto. "Para conquistar" traz a missão de agora em cada trilha, com a etapa mais adiantada; a trilha livre convida a escolher (ADR-125). Os dois levam ao cartão certo no Guarda-roupa (`/guarda-roupa#<id>`). O calendário completo fica no Laboratório.
- **Enfeites de festa** (ADR-103): Natal de 1º/12 a 6/1, com neve nos cartões do Início (`.festa-neve`), festão, pinheiro e Papai Noel; nas outras festas, só o varal do alto. Nada recebe toque. Desliga em Preferências.
- **Retrospectiva** (26/12): `?cena=<id>` abre direto numa cena (o resumo do ano usa `cartao`); no índice de capítulos, "Ver só os números" leva a `/estatisticas/ano/:ano`.
- **Mascotes** (ADR-123): no guarda-roupa, cada um tem um cartão com nível, quanto falta e as quatro fases (filhote, crescido, jovem e adulto), com o que cada uma abre. "Levar comigo" troca o mascote; "Traje e cores" abre o criador na aba dele (`/personagem?parte=mascote`). No criador, tocar numa fase mostra o mascote nela sem mudar o que vai ser salvo; traje e montaria que o nível ainda não abriu aparecem com o nível que falta.
- **Efeitos e pedestais** (ADR-097, ADR-125): cada um tem a sua aba no guarda-roupa (usar, resgatar ou a missão) e no criador, onde dá para experimentar os que faltam. O que vem de presente só aparece depois de ganho. Trocar de modelo ou sortear não tira efeito nem mascote.
- **Laboratório** (ADR-098): rota `/laboratorio`, só para a conta de testes, com faixa fixa no topo de todas as telas. Encher com dados de exemplo, escolher nível, liberar prêmios, ver eventos de outra data e recomeçar do zero. Para as outras contas, a página não existe.
- **Registrar** (26/12): rota `/registrar`, no menu "Mais" do celular e nos atalhos do app instalado. Jogos em andamento primeiro, busca, e sessão, momento, foto ou conclusão nas mesmas janelas da página do jogo.
- **Meu cartão** (26/12): rota `/cartao`, a partir de Minhas cartas. Formato (post, stories, quadrado), cenário, personagem, números e até quatro jogos. A imagem é desenhada no aparelho e só sai dele quando a pessoa baixa ou compartilha.
- **Landing** (26/12): logo após a abertura, três respostas: o que é, por que é diferente e o que a pessoa ganha. Depois, biblioteca, Guardiões, parceria, retrospectiva e como começar. Mostra menos funções, de propósito.
- **Biblioteca** (26/12): "Jogando agora" no alto quando não há filtro; três visualizações (grade, capas pequenas e lista); zerado mostra o ano e a nota (só o ano, porque a data pode ter sido declarada sem dia); em lote, status (menos Concluído, que pede data e nota), favorito, lista e visibilidade. No toque, segurar uma capa começa a seleção e o cartão inteiro marca.
- **Minhas cartas** (ADR-093 e ADR-102): rota `/cartas`, no menu "Mais", em Zerados e no fim da Retrospectiva. Tocar numa carta abre a carta grande, que vira para o verso; ao lado, o motivo da raridade, o que faz a moldura subir e "Mostrar no perfil". Conjuntos por franquia e gênero ficam abaixo do álbum. Carta nova chega em envelope: aviso no Início, em `/cartas` e ao salvar a conclusão; abre em `/cartas/abrir`, em tela cheia.
- **Guarda-roupa** (ADR-094, ADR-125): rota `/guarda-roupa`, no menu "Mais" e no Salão. No alto, os presentes fechados e **Suas missões**: a de agora em cada trilha, com as etapas, "Resgatar" quando cumprida e "Trocar de missão". Depois a festa aberta e as abas (`?aba=`): Skins, Mascotes, Efeitos, Pedestais, e Sala e cartões, com filtro de "Minhas" e por raridade. O cartão de cada item diz o que a missão pede e escolhe por ali; `#id` leva direto a um cartão, na aba dele. Conquistar abre a apresentação em tela cheia, com a entrada da raridade, para qualquer tipo de item. Quando a missão fica pronta, um aviso aparece em qualquer tela. **Coleções** (ADR-106): prateleiras de três skins, em ordem; a lendária de peças mostra os três estágios. **Ver em cena** (ADR-104, ADR-124) abre em 3D, gira com o dedo e tem os movimentos em botões, com "Entrada" para repetir. **O que muda em cada raridade** (ADR-124) fica recolhido, com um personagem de cada.
- **Presente** (ADR-095, ADR-125): rota `/presente/:edicao`, em tela cheia; `/presente` leva ao que ainda está fechado. O Início convida para cada um que a pessoa não abriu; o guarda-roupa guarda o atalho para rever até o fim das datas. O personagem da pessoa fica ao lado da caixa, em frente à cena. Ao abrir, a luz é puxada para dentro, a tampa voa e os itens saem um a um, cada um numa luz da cor da raridade: cartão, título, moldura, banner e sala se mostram sozinhos; efeito, pedestal, mascote e skin aparecem no personagem, em 3D, somando. No fim, "Usar tudo agora" e, se houver, o próximo presente. O baú da Retrospectiva usa as mesmas telas, numa praia na noite da Virada.
- **Edição única e festas:** no guarda-roupa, a skin que veio de presente ou evento abre a aba Skins; efeito, mascote e pedestal ficam nas abas deles, e decoração e cartão em Sala e cartões. O cartão também fica em Minhas cartas.
- **Efeitos e som** (ADR-095): em Configurações → Preferências e na tela do presente. Efeitos começam ligados; som, desligado. Vale por aparelho.

## Início / Grande Salão

Leve, no estilo crônica, **sem excesso de gráficos**:
- jogo principal ("missão atual") em destaque e jogos secundários;
- frases sobre a jornada ("Em 2026 você concluiu 12 jogos, 3 em co-op");
- capas em destaque; últimos zerados; marcos recentes;
- pausados aguardando algo ("Borderlands 2 — aguardando o grupo");
- no máximo um elemento gráfico compacto (ex.: mapa de atividade do ano).

Não repetir aqui a área Estatísticas.

## Estatísticas

Rota própria com **análise rica e explícita** (ADR-031):
- gráficos;
- filtros por período, plataforma, gênero e status;
- comparativos entre períodos;
- rankings pessoais (top jogos por tempo, gêneros mais jogados);
- distribuições, linha do tempo, marcos, mapa de atividade e resumo anual.

Densidade de informação é bem-vinda. O que se evita é a **estética** de dashboard corporativo (ver "Direção visual"). Toda visão indica quando itens ficaram de fora por falta de data ("+4 conclusões sem data").

## Página do jogo (abas)

| Aba | Conteúdo |
|---|---|
| Visão geral | identidade, capa/banner, status (com motivo da pausa), modo, progresso, playtime com detalhamento por fonte, plataformas, avaliação |
| Jornada | sessões, momentos, histórico de status |
| Conclusões | linha do tempo de conclusões e replays, participantes, duração, nota |
| Capturas | galeria das capturas enviadas |
| Conquistas | conquistas do jogo (independentes de conclusão) |
| Notas | review e notas privadas (marcadas como privadas) |
| Atividade | atividades relacionadas (fase Social) |

"Concluir" abre um formulário (não um toggle) que aceita conclusão mínima: só a data, ou "não lembro". "Pausar" pergunta o motivo.

## Biblioteca

- Filtros por status, motivo de pausa, plataforma, gênero, modo, favoritos, coleções.
- Status de domínio separado das listas humanas (coleções como "No radar", "Dando uma pausa").
- Busca no catálogo com "Não encontrei — cadastrar manualmente" e cartão "Possível correspondência" para fusão.

## Onboarding

1. Nome de usuário, nome de exibição, fuso horário.
2. Visibilidade padrão: biblioteca, conclusões e medalhas com **"Amigos" pré-selecionado**; momentos e capturas privados; é preciso confirmar. Sem confirmação, tudo fica privado.
3. (Fase Social) tipos de atividade que geram feed, com os padrões do doc 10.
4. **Traga sua biblioteca** (Fase 13E, opcional, "Pular por agora"): link do perfil da Steam → "Encontramos N jogos. Entrar todos como 'Na fila'?" (a conta já está pronta; este passo vem depois da confirmação). Só o duvidoso espera revisão, avisado na Biblioteca ("N jogos esperando sua revisão"). Leva à página "Como importar sua biblioteca" (`/ajuda/importar`).

Pré-visualização "ver como amigo / como público" disponível nas configurações.

## Configurações

**Em seções** (Fase 13A), cada uma com a própria rota `/configuracoes/<seção>`: lateral no desktop, lista que abre cada seção no celular.

| Seção | Conteúdo |
|---|---|
| **Conta** (`conta`) | e-mail, trocar senha (pede a **senha atual**; conta só com Google vê "Criar uma senha", confirmada por código no e-mail), sair (com confirmação: este aparelho / todos os aparelhos) |
| **Perfil** (`perfil`) | foto (com janela de recorte: zoom, arrastar, prévia redonda), nome, @, bio, título, moldura, banner e vitrine |
| **Privacidade** (`privacidade`) | visibilidades e o painel "Seu perfil público" |
| **Preferências** (`preferencias`) | fuso horário e lembrete de sessão |
| **Feed** (`feed`) | tipos de atividade |
| **Importar e conectar** (`importar`) | importação (Steam, Playnite, planilha) e saúde das conexões |
| **Sincronização** (`sincronizacao`) | fila e conflitos deste aparelho |
| **Dados** (`dados`) | lixeira (30 dias), exportar dados, excluir conta |

O menu **Perfil** abre a **página do perfil como ela é vista** (o dono vê tudo, com selos "quem vê" por parte); "Editar perfil" leva a Configurações → Perfil e "Ver como os outros veem" ao perfil público.

## Direção visual

Biblioteca/coleção pessoal, não painel administrativo.

Preferências:
- preto, grafite, cinzas e âmbar;
- pouco neon;
- capas e artes em destaque;
- sensação acolhedora e linguagem pessoal ("você jogou", "seus gêneros");
- personalidade.

Evitar (estética, não densidade):
- aparência de dashboard corporativo ou administrativo;
- azul como cor dominante;
- cards de KPI genéricos (número grande + rótulo seco, sem contexto pessoal);
- gráficos decorativos sem pergunta clara;
- gamificação visual exagerada.

Gráficos são permitidos e esperados na área Estatísticas, seguindo o doc 12.

## Prévia ao passar o mouse (Fase 14.6F, 22/12/2026)

- Nos cards de jogo da Biblioteca (grade), do Zerados e dos "Últimos zerados" do Início, parar o mouse sobre o card (300 ms) abre ao lado um painel com banner ou captura em destaque, ano e gêneros, status, plataformas, tempo de jogo, datas de zeramento, tempo para zerar, modo, tipo e nota. Abre para o lado com espaço.
- Só com mouse (`hover: hover` e `pointer: fine`). No celular nada muda: tocar abre a página do jogo. O painel não recebe foco nem cliques e repete o que está na página do jogo, então leitores de tela não perdem nada.
- "Últimos zerados" no Início usa o card compacto do Zerados, com até 6 jogos por linha.
