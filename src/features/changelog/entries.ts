/**
 * Novidades do app (pedido do dono, 23/12/2026): o que mudou, agrupado por dia, em linguagem de
 * quem usa. Conteúdo estático do repositório — cada mudança visível acrescenta uma linha aqui no
 * mesmo PR. Mais recente primeiro.
 */
export type ChangeKind = 'novo' | 'melhoria' | 'correcao';

export interface ChangelogEntry {
  /** Dia em que entrou no ar (YYYY-MM-DD). */
  date: string;
  /** Resumo do dia, numa frase curta. */
  title: string;
  changes: { kind: ChangeKind; text: string }[];
}

export const CHANGE_KIND_LABELS: Record<ChangeKind, string> = {
  novo: 'Novo',
  melhoria: 'Melhoria',
  correcao: 'Correção',
};

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2026-12-31',
    title: 'Personagens e salas refeitos, mascotes que crescem e missões que você escolhe',
    changes: [
      {
        kind: 'novo',
        text: 'A sala do Salão agora é um lugar diferente a cada nível de parceria: garagem, sala de jogos, quartel, fliperama e o Grande Salão, com a biblioteca de jogos do chão ao teto.',
      },
      {
        kind: 'novo',
        text: 'Ver a sala inteira: no Salão ou na página do herói, abra em tela cheia, visite as cinco e escolha qual usar entre as que já são de vocês.',
      },
      {
        kind: 'melhoria',
        text: 'A página de cada herói abre com a sala de vocês dois, e em monitor largo o quadro do Salão fica maior.',
      },
      {
        kind: 'novo',
        text: 'Os mascotes moram na sala: o seu e o do seu herói ficam no chão, do tamanho que têm hoje, ou voando atrás do sofá.',
      },
      {
        kind: 'correcao',
        text: 'Asas e enfeites que voam ficavam no chão quando o personagem sentava, montava ou comemorava. Agora acompanham o corpo, e as asas abertas aparecem inteiras.',
      },
      {
        kind: 'novo',
        text: 'Agora você escolhe a missão: uma skin, um mascote e um efeito ou pedestal por vez, as três juntas. Só conta o que você registrar com ela escolhida, e trocar não apaga o que já foi feito.',
      },
      {
        kind: 'novo',
        text: 'Recomeço: skins, mascotes, efeitos e os presentes de 2026 voltaram a zero, com missões novas e bem diferentes entre si. Jogos, zerados, horas, nível, XP e medalhas continuam como estavam.',
      },
      {
        kind: 'novo',
        text: 'Presente de boas-vindas para todo mundo, com uma skin lendária e o primeiro mascote. Está no Início.',
      },
      {
        kind: 'novo',
        text: 'O presente de Natal e o baú do ano podem ser abertos de novo até 31 de janeiro, com rena, pedestal, skin e fogos que não existiam.',
      },
      {
        kind: 'novo',
        text: 'Catorze pedestais para ganhar, do tronco encantado à boca do vulcão. Valem com qualquer roupa.',
      },
      {
        kind: 'melhoria',
        text: 'Abrir um presente ficou outra coisa: a luz entra na caixa, a tampa voa e cada item aparece no seu personagem, em 3D.',
      },
      {
        kind: 'melhoria',
        text: 'Guarda-roupa com abas, filtro por raridade e as missões de agora no alto.',
      },
      {
        kind: 'correcao',
        text: 'As luzes das entradas (o facho, o chão rachado e a explosão da lendária) não apareciam no palco 3D, e a queda da épica apagava o cabelo. Corrigido.',
      },
      {
        kind: 'novo',
        text: 'Todas as skins foram refeitas no estilo do Guardião da Alvorada, em 3D. O boneco antigo saiu do app.',
      },
      {
        kind: 'novo',
        text: 'Monte por partes: tronco, calça, calçado e luvas podem vir de roupas diferentes. Rosto, cabelo, barba, chapéu, costas e o que vai em cada mão também são livres.',
      },
      {
        kind: 'novo',
        text: 'Uma cor para cada pedaço da peça: cordão, mangas, forro, metal… Escolha na paleta ou use qualquer cor.',
      },
      {
        kind: 'novo',
        text: 'Era Perdida, a coleção pré-histórica: Neandertal, Filha da Mata e Caçadora de Tiranos. E o Jarl da Nevasca, viking lendário. As missões estão no Guarda-roupa.',
      },
      {
        kind: 'melhoria',
        text: 'Em Meu personagem, o boneco do centro já é 3D e a câmera chega perto da parte que você está mexendo.',
      },
      {
        kind: 'novo',
        text: 'Mascotes refeitos: agora têm pelo, pena ou escama, andam em volta de você, sentam, olham e se espreguiçam. São 22, com doze novos.',
      },
      {
        kind: 'novo',
        text: 'Cada mascote tem o próprio nível, de 1 a 30, e cresce com o XP que você ganha com ele ao lado. Começa filhote e fica adulto.',
      },
      {
        kind: 'novo',
        text: 'Montaria: do nível 20 em diante, onze deles levam você nas costas, do lobo ao cavalo alado. Dá para galopar, empinar e voar. A armadura chega no nível 30.',
      },
      {
        kind: 'novo',
        text: 'O Vira-lata Caramelo já pode ser seu: basta um jogo zerado. Está no Guarda-roupa.',
      },
      {
        kind: 'melhoria',
        text: 'No Guarda-roupa, cada mascote mostra as quatro fases dele e o que cada uma abre. Em Meu personagem, escolha traje e a cor de cada parte.',
      },
      {
        kind: 'novo',
        text: 'Efeitos refeitos do zero: o fogo e a energia nascem do contorno do personagem, a água dá a volta nele e os raios estalam em 3D. Engrenagens virou Relógio do Tempo, e marca a hora certa.',
      },
      {
        kind: 'novo',
        text: 'Cada épica, lendária e skin de festa tem um efeito só dela: tentáculos do abismo, eclipse, chuva de meteoros, tambores do trovão…',
      },
      {
        kind: 'novo',
        text: 'Entradas em 3D, uma para cada raridade: a rara chega num facho de luz, a épica cai do céu e racha o chão, e a lendária sai do escuro com entrada de cinema. Toque em “Ver em cena” no Guarda-roupa.',
      },
      {
        kind: 'melhoria',
        text: 'O Guarda-roupa explica o que muda em cada raridade.',
      },
      {
        kind: 'correcao',
        text: 'As garras do Rei Faminto não atravessam mais a bota.',
      },
    ],
  },
  {
    date: '2026-12-30',
    title: 'Personagens refeitos do zero e um Guardião para começar',
    changes: [
      {
        kind: 'novo',
        text: 'Guardião da Alvorada, Punho do Relâmpago e Rei Faminto (antes, General do Vazio) têm corpo, rosto, cabelo, roupa e arma novos. Gire em 3D e toque nos golpes de cada um.',
      },
      {
        kind: 'novo',
        text: 'Rastreadora: uma skin épica nova no Guarda-roupa. Zere três jogos de tiro e registre dez sessões para ganhar.',
      },
      {
        kind: 'novo',
        text: 'Guardião: um modelo livre para todos, em Meu personagem → Modelos. Escolha o corpo e as cores de pele, olhos, cabelo e moletom.',
      },
      {
        kind: 'melhoria',
        text: 'Nesses personagens, o cabelo e a capa têm peso e acompanham o corpo, e a capa fica sempre nas costas, mesmo nos golpes mais bruscos.',
      },
      {
        kind: 'melhoria',
        text: 'Girar em 3D abre numa janela bem maior no computador.',
      },
    ],
  },
  {
    date: '2026-12-29',
    title: 'Personagens de anime, heróis, vilões e efeitos novos',
    changes: [
      {
        kind: 'novo',
        text: 'Personagens com traço mais agressivo: rosto afunilado, olhar afiado e corpo definido. Agora dá para escolher corpo masculino ou feminino, em Meu personagem → Corpo.',
      },
      {
        kind: 'novo',
        text: 'Heróis e Vilões: duas coleções com seis personagens prontos, cada um com rosto, cabelo e efeito próprios.',
      },
      {
        kind: 'novo',
        text: 'O personagem em 3D ganhou esqueleto: respira, pisca e faz saudação, vitória, combate, dança e apresentação.',
      },
      {
        kind: 'novo',
        text: 'Quatro cortes de cabelo (Selvagem, Corvo, Ventania e Navalha) e olhos Afiados e Acesos.',
      },
      {
        kind: 'novo',
        text: 'Personagens: corpo, rosto e cabelo novos, em estilo figura de anime. Todas as skins, roupas, chapéus e acessórios foram refeitos, também em 3D. O que você montou e ganhou continua igual.',
      },
      {
        kind: 'melhoria',
        text: 'Efeitos refeitos: chamas, raios, sombra, água, vento e energia agora sobem do chão e passam por trás e pela frente do personagem.',
      },
      {
        kind: 'correcao',
        text: 'O efeito, o mascote e as asas que você usa aparecem só no seu personagem. As outras skins do Guarda-roupa aparecem limpas, e a sala do Salão não fica mais coberta pelo efeito.',
      },
    ],
  },
  {
    date: '2026-12-28',
    title: 'Comunidade, coleções em etapas e franquias do seu jeito',
    changes: [
      {
        kind: 'novo',
        text: 'Guarda-roupa: cada coleção agora tem uma skin rara, uma épica e uma lendária. Resgatar uma libera a seguinte. O que você já ganhou continua seu.',
      },
      {
        kind: 'novo',
        text: 'Guarda-roupa: a skin que você já ganhou mostra no cartão as missões que a deram e o dia de cada uma.',
      },
      {
        kind: 'novo',
        text: 'Guarda-roupa: resgatar uma skin agora tem uma apresentação em tela cheia, e cada coleção revela as suas de um jeito: maré, sombra, brasa, sinal, círculo de runas ou facho de luz.',
      },
      {
        kind: 'novo',
        text: 'Personagens: respiram, e a capa e o cabelo comprido balançam. Em 3D a cabeça também se mexe. A luz em volta mostra a raridade. Para deixar tudo parado, desligue os efeitos.',
      },
      {
        kind: 'novo',
        text: 'Franquias: tire ou adicione jogos e volte ao automático quando quiser. Só muda para você.',
      },
      {
        kind: 'novo',
        text: 'Coleções: as listas aceitam jogos que você ainda não tem e mostram quantos já foram zerados.',
      },
      {
        kind: 'correcao',
        text: 'Franquias: jogo que está na sua biblioteca não aparece mais como "Não tenho".',
      },
      {
        kind: 'novo',
        text: 'Publique para os seus amigos: um texto e, se quiser, um jogo e uma imagem.',
      },
      {
        kind: 'novo',
        text: 'Capturas e Análises: as imagens e as opiniões suas e dos seus amigos, cada uma na sua aba.',
      },
      {
        kind: 'melhoria',
        text: 'A atividade vem separada por dia, com imagem grande, nota, tempo de jogo e o último comentário. Ao lado, quem está jogando o quê.',
      },
      {
        kind: 'novo',
        text: 'Salão: o herói em destaque fica em 3D e gira devagar. Arraste para virar, pare quando quiser e use "Ver no palco" para trocar de herói.',
      },
      {
        kind: 'melhoria',
        text: 'Amigos em cartões: o que cada um está jogando, a última atividade e quantos jogos vocês zeraram juntos.',
      },
      {
        kind: 'melhoria',
        text: 'Comunidade: filtre a atividade por tipo, e as capturas e análises por jogo, pessoa ou nota.',
      },
      {
        kind: 'melhoria',
        text: 'Configurações com nomes e explicações mais simples. Os enfeites de festa ficam menores fora do Início.',
      },
    ],
  },
  {
    date: '2026-12-27',
    title: 'Franquias em janela',
    changes: [
      {
        kind: 'novo',
        text: 'Franquias: "Ver jogos" abre uma janela com as capas de todos os jogos e, em cada um, banner, lançamento, plataformas, empresas e sinopse. O que você não tem aparece marcado e dá para adicionar dali.',
      },
      {
        kind: 'correcao',
        text: 'Franquias: Batman: Arkham Origins e Blackgate entram em Batman: Arkham, sem franquia separada.',
      },
    ],
  },
  {
    date: '2026-12-26',
    title: 'Criaturas, lendas e mascotes',
    changes: [
      {
        kind: 'correcao',
        text: 'Franquias: cada jogo fica na série que está no título (Batman: Arkham não cai mais em Batman), edição GOTY ou Deluxe conta como o próprio jogo, e a busca agora passa pela biblioteca inteira.',
      },
      {
        kind: 'novo',
        text: 'Quatro skins para ganhar jogando: Ferreiro do Vulcão, Aprendiz de Poções, Relojoeira de Latão e Gatuno de Gala. Valem os jogos que você já zerou.',
      },
      {
        kind: 'novo',
        text: 'No criador, para todo mundo: cinco cicatrizes e marcas novas, bandana com nó, lenços, capuz de raposa, de andarilho e de inverno, tiara da lua, louros e diadema de cristais.',
      },
      {
        kind: 'melhoria',
        text: 'O Viajante do Tempo ganhou um relógio gigante nas costas, engrenagens e areia do tempo em volta das pernas.',
      },
      {
        kind: 'novo',
        text: 'Em outubro e novembro, sua foto ganha o laço da campanha do mês. Em setembro, o Início lembra com quem conversar.',
      },
      {
        kind: 'novo',
        text: 'Skins de festa agora se apresentam como lendárias: cada uma tem entrada própria, algo que flutua em volta, efeito e pedestal. O Guardião do Natal sai de dentro de um enfeite gigante.',
      },
      {
        kind: 'novo',
        text: 'Folclore, Dia das Crianças e Halloween de 2027 estão prontos, com skin nova, banner e sala enfeitada. No Dia das Crianças tem presente.',
      },
      {
        kind: 'novo',
        text: 'Seis coleções no guarda-roupa, com 18 skins novas: Capitã das Marés, Ninja Fantasma, Mestre do Tambor, Ronin Neon, Guardiã de Jade e outras.',
      },
      {
        kind: 'novo',
        text: 'As seis lendárias novas têm entrada animada, algo que flutua em volta, pedestal próprio e três estágios, que abrem com os jogos que você zerar depois de ganhar a skin.',
      },
      {
        kind: 'novo',
        text: 'A peça de cada mão das skins novas pode ser usada com qualquer roupa. E chegaram três mascotes: Caranguejo-lanterna, Raposa de Brasa e Corvo do Eclipse.',
      },
      {
        kind: 'novo',
        text: 'Gire seu personagem em 3D e veja as costas de cada skin: "Girar em 3D" no guarda-roupa e "3D" no criador. Arraste para os lados ou use os botões.',
      },
      {
        kind: 'melhoria',
        text: 'Skin de festa agora é de uma edição só: não volta, e cada festa traz uma nova. Banner, moldura e sala continuam voltando.',
      },
      {
        kind: 'novo',
        text: 'O app se enfeita para o Natal, de 1º de dezembro ao Dia de Reis: neve nos cartões, festão com luzes, pinheiro e Papai Noel na chaminé. Nas outras festas, um varal no alto das telas. Dá para desligar em Preferências.',
      },
      {
        kind: 'novo',
        text: 'Zerou um jogo? A carta dele chega num envelope para você abrir. Se você já tinha a carta, ela evolui na sua frente.',
      },
      {
        kind: 'novo',
        text: 'Cartas com verso: toque para virar e ver sua nota, o tempo, as datas, uma captura sua e quem zerou com você.',
      },
      {
        kind: 'novo',
        text: 'Molduras que sobem até o nível 4 quando você zera de novo ou em co-op.',
      },
      {
        kind: 'novo',
        text: 'Conjuntos: feche a página de uma franquia ou de um gênero e ganhe a carta dela, de prata ou de ouro.',
      },
      {
        kind: 'novo',
        text: 'Escolha até três cartas para mostrar no seu perfil.',
      },
      {
        kind: 'novo',
        text: 'Salão completo: cada herói pode exibir um título conquistado pelo que vocês zeraram juntos, usar qualquer sala já alcançada e, a partir de 8 jogos, comemorar no pedestal com o braço erguido.',
      },
      {
        kind: 'novo',
        text: 'Festas no Início: uma semana antes de cada uma, um bloco mostra as missões e o que dá para ganhar. Carnaval, Páscoa e Festa Junina já têm skin, banner e decoração prontos.',
      },
      {
        kind: 'novo',
        text: 'Skins para conquistar, no Início: as três que estão mais perto, com o que falta em cada uma.',
      },
      {
        kind: 'novo',
        text: 'Retrospectiva com música própria, que muda a cada capítulo, fundos novos em tela cheia e um atalho para ouvir a trilha do jogo do ano.',
      },
      {
        kind: 'melhoria',
        text: 'O Cartão de Natal agora fica no álbum, junto das suas cartas, com o selo de edição única.',
      },
      {
        kind: 'correcao',
        text: 'O jogo do ano, na Retrospectiva e no resumo, passa a contar também o tempo que você levou para zerar, e não só as sessões registradas.',
      },
      {
        kind: 'correcao',
        text: 'Salão: no computador, o texto do herói em destaque voltou a ter o espaço dele.',
      },
      {
        kind: 'novo',
        text: 'Sete skins novas no guarda-roupa: Lobisomem da Alcateia, Robô de Fliperama, Ciborgue Rebelde, Conde da Meia-Noite e as lendárias Cavaleiro do Crepúsculo, Valquíria Celeste e Sentinela do Cometa.',
      },
      {
        kind: 'novo',
        text: 'Mascotes: gatinho pirata, lobinho, coruja mecânica, robozinho, morcego, mini dragão e pássaro de fogo acompanham o seu personagem. Cada um tem a sua missão.',
      },
      {
        kind: 'novo',
        text: 'Oito efeitos por missão: vento, pétalas, bolhas, engrenagens, névoa, chamas, raios e energia dourada.',
      },
      {
        kind: 'novo',
        text: 'Oito armas livres no criador: foice, tridente, alabarda, mangual, besta, canhão de braço, adaga e leque.',
      },
      {
        kind: 'novo',
        text: 'Criador de Guardiões com mais 61 opções: tranças, franja cortina, flat top, barbas de âncora e lenhador, vitiligo, tatuagem, pérolas, correntes, cronógrafo, tailleur, terno trespassado, agasalho, macacão de piloto, exoesqueleto e mais. Há filtros de Trabalho e Esporte.',
      },
      {
        kind: 'novo',
        text: 'Salão: o pedestal evolui com a amizade, de pedra a cristal; a página do companheiro mostra o caminho até o último nível; e o destaque traz as capas do que vocês zeraram juntos.',
      },
      {
        kind: 'melhoria',
        text: 'Retrospectiva: do resumo do ano dá para ir direto ao cartão, e do índice, direto aos números.',
      },
      {
        kind: 'melhoria',
        text: 'Mais leve no celular: o Criador só baixa as peças que aparecem na tela, e os efeitos diminuem sozinhos em aparelho mais lento.',
      },
      {
        kind: 'novo',
        text: 'Meu cartão, em Minhas cartas: junte personagem, números e até quatro jogos numa imagem para post, stories ou quadrado, e baixe ou compartilhe.',
      },
      {
        kind: 'novo',
        text: 'Registrar pelo celular: em Mais → Registrar, escolha o jogo e anote sessão, momento, foto ou zerado sem abrir a página dele. Também vira atalho do app instalado.',
      },
      {
        kind: 'melhoria',
        text: 'Biblioteca: "Jogando agora" no alto, capas pequenas para ver mais jogos, ano e nota nos zerados, e mudança de status e favoritos de vários jogos de uma vez. No celular, segure uma capa para começar a seleção.',
      },
    ],
  },
  {
    date: '2026-12-25',
    title: 'Perfil com a sua cara e Retrospectiva em capítulos',
    changes: [
      {
        kind: 'novo',
        text: 'Criador de Guardiões: monte o personagem em tela cheia, com olhos, sobrancelhas, bocas, cabelos, roupas, óculos, colares, mochilas, armas e muito mais, cada parte com a sua cor. Dá para desfazer, sortear e ver de perto.',
      },
      {
        kind: 'novo',
        text: 'Meus visuais: guarde até oito versões do seu personagem e troque com um toque.',
      },
      {
        kind: 'melhoria',
        text: 'No Salão dos Heróis, cada herói fica em pé sobre um pedestal com o aro aceso na cor dele. As skins ganharam selo de raridade.',
      },
      {
        kind: 'novo',
        text: 'Presente de Natal: tem uma caixa para você no Início, com sete itens de edição única. É só abrir, até 6 de janeiro.',
      },
      {
        kind: 'novo',
        text: 'Itens com vida: luzes que piscam na roupa, na moldura e no banner, neve em volta do personagem e decoração para a sala do Salão.',
      },
      {
        kind: 'novo',
        text: 'Efeitos e som, em Configurações → Preferências: ligue o som das aberturas ou desligue as animações neste aparelho.',
      },
      {
        kind: 'novo',
        text: 'Guarda-roupa: dez skins completas para o seu personagem e os dos amigos, por nível marcante, pelos gêneros que você joga, por missões lendárias e por evento.',
      },
      {
        kind: 'novo',
        text: 'Ano Novo Chinês, de 30 de janeiro a 30 de março: três missões leves no tema do Ano da Cabra. Com duas, você abre o baú e escolhe um prêmio.',
      },
      {
        kind: 'novo',
        text: 'Personagens: monte o seu e o de cada amigo, com rosto, cabelo, barba, roupa, chapéu, capa e cores. No Salão dos Heróis, quem senta no sofá são vocês dois.',
      },
      {
        kind: 'novo',
        text: 'Minhas cartas: cada jogo zerado vira uma carta, com raridade pelo que você fez com ele, e cada ano tem a sua. Fica no menu e em Zerados.',
      },
      {
        kind: 'novo',
        text: 'Dá para instalar a Biblioteca como aplicativo: no menu do navegador, escolha “Instalar” ou “Adicionar à tela inicial”.',
      },
      {
        kind: 'melhoria',
        text: 'Celular: a Retrospectiva cabe na tela deitada, os links ficaram mais fáceis de tocar e o site baixa bem menos na primeira visita.',
      },
      {
        kind: 'melhoria',
        text: 'Página do jogo repaginada: a arte e as cores do próprio jogo, os números numa faixa só, suas capturas no topo e painéis alinhados.',
      },
      {
        kind: 'novo',
        text: 'Destaque do Início: "Sortear outro" agora sorteia ao acaso entre a fila e a lista de desejos, sem repetir até passar por todos.',
      },
      {
        kind: 'melhoria',
        text: 'Os cinco banners do baú do ano ganharam cenas novas, e a arte do site passou a mostrar games (caixas, consoles e fliperamas) no lugar do que parecia livro.',
      },
      {
        kind: 'novo',
        text: 'Banners de nível refeitos: a parede de grafite, a forja, o salão da biblioteca, o planetário, a câmara do tesouro e o santuário de cristal. O Eclipse 2026 também ganhou arte nova.',
      },
      {
        kind: 'melhoria',
        text: 'Perfil: cabeçalho mais baixo, com a arte do banner à mostra. Atividade e números do ano ficam no Início e em Estatísticas.',
      },
      {
        kind: 'melhoria',
        text: 'Página de entrada do site refeita, com as artes do app e sem botão cortado no celular.',
      },
      {
        kind: 'novo',
        text: 'Retrospectiva: o presente agora vem num baú que você abre. O estilo do seu ano escolhe os prêmios, e quanto mais você jogou e registrou, maior o baú.',
      },
      {
        kind: 'novo',
        text: 'Cinco molduras e cinco banners novos, um conjunto para cada estilo de jogador.',
      },
      {
        kind: 'novo',
        text: 'Perfil: os jogos que representam você, o seu estilo de jogador, quem joga com você e os marcos da sua jornada.',
      },
      {
        kind: 'novo',
        text: 'Retrospectiva: baixe ou compartilhe cartões do seu ano em imagem.',
      },
      {
        kind: 'novo',
        text: 'Retrospectiva: cenas com os jogos que você zerou, os seus companheiros, as medalhas do ano e o seu estilo.',
      },
      {
        kind: 'melhoria',
        text: 'Retrospectiva em capítulos, com índice para rever qualquer parte e nova abertura.',
      },
      {
        kind: 'melhoria',
        text: 'Banners do perfil Brasa, Constelação, Ouro Antigo e Aurora viraram paisagens em 3D.',
      },
      {
        kind: 'correcao',
        text: 'Retrospectiva: sem registros no ano anterior, ela não faz mais comparação.',
      },
    ],
  },
  {
    date: '2026-12-24',
    title: 'Telas redesenhadas, Retrospectiva em tela cheia e heróis em 3D',
    changes: [
      {
        kind: 'novo',
        text: 'Celular: o menu virou uma barra fixa embaixo, com Início, Biblioteca, Zerados, Estatísticas e "Mais".',
      },
      {
        kind: 'melhoria',
        text: 'Biblioteca: uma busca só, que também diz se você já tem o jogo, e filtros recolhidos num botão. As capas aparecem logo.',
      },
      {
        kind: 'melhoria',
        text: 'Página do jogo refeita em painéis, com a cor da capa no topo, tempo e nota em destaque. Os campos só abrem quando você vai escrever.',
      },
      {
        kind: 'novo',
        text: 'Wishlist, Coleções, Amigos, Medalhas e Zerados ganharam artes em 3D quando ainda estão vazias, e o seu nível agora tem um emblema.',
      },
      {
        kind: 'melhoria',
        text: 'Franquias mostram as capas dos jogos; as que você ainda não tem ficam apagadas.',
      },
      {
        kind: 'melhoria',
        text: 'Estatísticas: os números do Panorama cabem numa linha só no computador e, no celular, vêm antes dos filtros.',
      },
      {
        kind: 'correcao',
        text: 'Privacidade: preço pago, faixa de preço e anotações da wishlist e das sessões agora são só seus, mesmo com o perfil público.',
      },
      {
        kind: 'melhoria',
        text: 'Importar: central de fontes, com o que está conectado, quantos jogos esperam você e o histórico. No Playnite, dá para copiar o script com um clique e arrastar o arquivo.',
      },
      {
        kind: 'novo',
        text: 'Biblioteca: salve seus filtros com um nome e adicione vários jogos a uma lista de uma vez.',
      },
      {
        kind: 'melhoria',
        text: 'Acessibilidade: links dentro de textos têm sublinhado e os leitores de tela entendem melhor o Início.',
      },
      {
        kind: 'novo',
        text: 'Salão dos Heróis: quem não tem foto ganha um herói em 3D, em pé e sem moldura.',
      },
      {
        kind: 'novo',
        text: 'Banner da amizade: a sala de jogos de vocês dois no destaque do Salão. Ela ganha coisas novas a cada nível de parceria.',
      },
      {
        kind: 'melhoria',
        text: 'Início: Continuar jogando fica ao lado da Missão atual também no Full HD e no notebook; Atividade e Ações rápidas ficaram mais baixas, com novos atalhos.',
      },
      {
        kind: 'correcao',
        text: 'Resumo do ano: as capas não ocupam mais a tela inteira; os jogos viraram uma lista com barras de horas.',
      },
      {
        kind: 'melhoria',
        text: 'Retrospectiva refeita: tela cheia, uma cor e uma cena para cada destaque, com as capas dos seus jogos, blocos por mês, créditos finais, pódio de notas e fotos das capturas.',
      },
      {
        kind: 'novo',
        text: 'Retrospectiva: gráfico das horas do dia em que você mais joga e um cartão com o ano inteiro.',
      },
      {
        kind: 'melhoria',
        text: 'O presente do ano agora é uma caixa que abre, com confete. Dá para passar as cenas tocando ou arrastando.',
      },
    ],
  },
  {
    date: '2026-12-23',
    title: 'Retrospectiva, visual novo, telas largas e Novidades',
    changes: [
      {
        kind: 'correcao',
        text: 'Celular: Feed, Franquias e Novidades não cortam mais nas laterais, a nota volta a aparecer nos Últimos zerados e o topo ocupa menos espaço.',
      },
      {
        kind: 'melhoria',
        text: 'Telas ultrawide: Continuar jogando fica ao lado da Missão atual, e o mapa de atividade ocupa a largura toda.',
      },
      {
        kind: 'melhoria',
        text: 'Botões respondem ao clique e as janelas abrem com uma transição curta.',
      },
      {
        kind: 'novo',
        text: 'Franquias: as séries dos seus jogos em ordem alfabética, com tudo o que foi lançado (IGDB), o que você tem, o que zerou e o progresso.',
      },
      {
        kind: 'novo',
        text: 'Salão dos Heróis: banner da amizade que evolui com o nível de parceria e foco no retrato do herói, com o número de jogos juntos em destaque.',
      },
      {
        kind: 'melhoria',
        text: 'Wishlist: o preço atual vem da Steam e o menor histórico do IsThereAnyDeal, sem digitar; anotar à mão fica só para jogos sem preço automático.',
      },
      {
        kind: 'correcao',
        text: 'Publisher, desenvolvedora e preço dos jogos da biblioteca passam a ser buscados sozinhos uma vez por dia (antes só ao abrir o painel Valor).',
      },
      { kind: 'melhoria', text: 'Luz do LED dos Zerados uniforme ao longo da prateleira.' },
      {
        kind: 'melhoria',
        text: 'Salão dos Heróis: o destaque é automático, para quem tem mais jogos zerados juntos (dá para fixar outro); busca e ordem ficam no endereço.',
      },
      {
        kind: 'correcao',
        text: 'Banner da Missão atual enquadrado em qualquer largura, sem cortar o nome do jogo.',
      },
      {
        kind: 'melhoria',
        text: 'Números do Início clicáveis; "Jogando agora" com as capas dos jogos em andamento e a arte da missão ao fundo.',
      },
      {
        kind: 'melhoria',
        text: 'Janelas de adicionar, importar e escolher o próximo da fila bem mais largas, com capas maiores.',
      },
      {
        kind: 'melhoria',
        text: 'Feed em grade, com a arte do jogo, insígnia da medalha ou o número do nível em destaque.',
      },
      { kind: 'melhoria', text: 'Cada página tem o próprio título na aba do navegador.' },
      {
        kind: 'melhoria',
        text: 'Margem lateral de 8% e menu do topo com todas as áreas quando há espaço; o "Mais" só aparece quando a janela estreita.',
      },
      {
        kind: 'melhoria',
        text: 'Zerados: uma prateleira inteira por fileira, luz do LED mais natural, cards do mesmo tamanho e o painel de detalhes por cima dos vizinhos.',
      },
      {
        kind: 'melhoria',
        text: 'Mapa de atividade maior com leituras ao lado (sequência atual, mês e dia favoritos) no Início e no perfil; perfil em duas colunas.',
      },
      {
        kind: 'melhoria',
        text: 'Margem lateral proporcional (4% de cada lado) em qualquer tela e tamanhos mais contidos; as grades se ajustam sozinhas à largura.',
      },
      {
        kind: 'novo',
        text: 'Início: números com mini gráficos, "Destaque do dia" (oferta ou desejo da wishlist, sugestão da fila ou seu recorde) e ações rápidas em janelas — adicionar, importar e escolher o próximo da fila com sorteador.',
      },
      {
        kind: 'melhoria',
        text: 'Zerados numa prateleira iluminada: cards de topo arredondado e fita de LED âmbar que ilumina a prateleira de baixo.',
      },
      {
        kind: 'melhoria',
        text: 'Cards da Biblioteca no estilo "capa sangrando": título, status, plataforma e botão sobre a capa, com cantos diagonais.',
      },
      {
        kind: 'melhoria',
        text: 'Vitrine do perfil com insígnias: bronze é medalha com fita, prata é emblema hexagonal e ouro é escudo com coroa. Medalhas ganham o "armário de troféus" com a contagem de cada metal.',
      },
      {
        kind: 'novo',
        text: 'Retrospectiva do ano em cartões: o marco do ano, gênero mais jogado, o jogo que mais te prendeu, a maior jornada com final, o jogo sem fim, as maiores notas, capturas e seu ritmo.',
      },
      {
        kind: 'novo',
        text: 'Presente da Retrospectiva 2026 para quem zerou pelo menos um jogo no ano: título, moldura animada e banner exclusivos, para abrir de 15/12 a 31/01. Não se repete nos próximos anos.',
      },
      { kind: 'novo', text: 'Página de Novidades, com as atualizações agrupadas por dia.' },
      {
        kind: 'melhoria',
        text: 'Telas largas (Full HD, QHD e ultrawide) aproveitam melhor o espaço: conteúdo mais largo, mais jogos por linha e letra um pouco maior nos monitores grandes.',
      },
      {
        kind: 'novo',
        text: 'Redesenho do site com as mesmas cores: fontes novas, menu no topo com ícones e o menu "Mais", e a página inicial do site repaginada.',
      },
      {
        kind: 'melhoria',
        text: 'Início: o jogo em destaque fica no alto e o fundo pega as cores da arte dele; atividade do ano e ações rápidas lado a lado, na mesma altura.',
      },
      {
        kind: 'melhoria',
        text: 'Estatísticas em formato de painel: números em cartões, gráficos com degradê, linha suave e gráfico em anel da biblioteca por status.',
      },
      {
        kind: 'correcao',
        text: 'Cabeçalho cabe numa linha e as colunas do Início ficam alinhadas.',
      },
    ],
  },
  {
    date: '2026-12-22',
    title: 'Conclusões, notas e busca mais esperta',
    changes: [
      {
        kind: 'novo',
        text: 'Nota 10+ (obra-prima) com selo e borda dourada; na planilha, a nota 11 entra como 10+.',
      },
      {
        kind: 'novo',
        text: 'Adicionar um jogo já como Concluído com o zeramento completo: data, tipo, modo, tempo, nota e dificuldade.',
      },
      {
        kind: 'melhoria',
        text: 'Registrar uma conclusão muda o jogo para Concluído; com uma conclusão só, a nota dela vira a nota do jogo, e com replays dá para usar a média.',
      },
      {
        kind: 'melhoria',
        text: 'Biblioteca em ordem alfabética, com a opção "Concluídos recentemente".',
      },
      {
        kind: 'novo',
        text: 'Trocar o jogo do catálogo quando o vínculo estiver errado (ex.: Tomb Raider de 1996 no lugar do de 2013).',
      },
      { kind: 'melhoria', text: 'Busca de jogos tolerante a erro de digitação ("Hollow knigth").' },
      {
        kind: 'melhoria',
        text: 'Passar o mouse num jogo zerado mostra um painel com mais detalhes, sem abrir a página.',
      },
      {
        kind: 'novo',
        text: 'Salão dos Heróis: cadastro com foto, destaque, galeria e nível de parceria pelos jogos zerados juntos.',
      },
      { kind: 'melhoria', text: 'Zerados em modo compacto (padrão) ou detalhado.' },
      { kind: 'melhoria', text: 'Biblioteca grande carrega mais rápido.' },
    ],
  },
  {
    date: '2026-12-19',
    title: 'Planilhas reais e anos lado a lado',
    changes: [
      {
        kind: 'novo',
        text: 'Importador de zerados aceita planilhas do jeito que você já usa, com dificuldade da conclusão.',
      },
      { kind: 'novo', text: 'Estatísticas: anos lado a lado e zerados por console.' },
      { kind: 'melhoria', text: 'Busca mais precisa: todas as palavras e homônimos separados.' },
      { kind: 'melhoria', text: 'Textos finais de privacidade e termos.' },
    ],
  },
  {
    date: '2026-12-18',
    title: 'Companheiros e revisão em lote',
    changes: [
      { kind: 'novo', text: 'Companheiros de jogo e escolha de quem jogou junto na conclusão.' },
      { kind: 'novo', text: 'Nota do jogo pela média das conclusões.' },
      {
        kind: 'novo',
        text: 'O passado conta nas estatísticas: mapa do ano, zerados por mês e tempo para zerar.',
      },
      {
        kind: 'novo',
        text: '"Revisar o que entrou": edição em lote, filtros, correções sugeridas e desfazer.',
      },
    ],
  },
  {
    date: '2026-12-17',
    title: 'Preços, plataformas e perfil',
    changes: [
      { kind: 'novo', text: 'Valor da biblioteca, "Quanto paguei?" e preços na página do jogo.' },
      { kind: 'novo', text: 'Wishlist com preço atual e menor histórico.' },
      { kind: 'novo', text: 'Console específico, plataformas próprias e estatística por console.' },
      { kind: 'novo', text: 'Importação guiada em 5 passos, com página de ajuda.' },
      { kind: 'novo', text: 'Tempo total por jogo, com o tempo da Steam na página do jogo.' },
      {
        kind: 'melhoria',
        text: 'Configurações em seções e perfil com banner e recorte da foto.',
      },
      { kind: 'correcao', text: 'Jogos importados respeitam a visibilidade padrão.' },
    ],
  },
  {
    date: '2026-12-16',
    title: 'Importação e integrações',
    changes: [
      { kind: 'novo', text: 'Sincronização com a Steam.' },
      { kind: 'novo', text: 'Importação do Playnite e da planilha de zerados em CSV.' },
      { kind: 'novo', text: 'Tela "Importar e conectar".' },
      { kind: 'novo', text: 'Sessão com pausar, retomar e lembrete de 3 horas.' },
      { kind: 'novo', text: 'Nova página inicial do site e novo logo.' },
    ],
  },
  {
    date: '2026-12-15',
    title: 'Funciona sem internet',
    changes: [
      {
        kind: 'novo',
        text: 'Modo offline: biblioteca, jornada, sessões, capturas, coleções e wishlist funcionam sem conexão e sincronizam depois.',
      },
    ],
  },
];
