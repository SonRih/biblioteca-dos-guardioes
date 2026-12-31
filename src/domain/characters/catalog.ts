/**
 * Catálogo do Criador de Guardiões (ADR-096): o que existe para vestir, por parte do personagem. O
 * nome em `value` é estável: é o que fica guardado e o nome do desenho em `features/characters/arte`.
 * Peça nova = um desenho e uma linha aqui.
 */
export type Style = 'fantasia' | 'casual' | 'executivo' | 'esporte' | 'futuro' | 'anime';
export const STYLES: Record<Style, string> = {
  fantasia: 'Fantasia e RPG',
  casual: 'Dia a dia',
  executivo: 'Trabalho',
  esporte: 'Esporte',
  futuro: 'Futurista',
  anime: 'Anime e aventura',
};

interface Option {
  value: string;
  label: string;
  style?: Style;
}
type Options = readonly Option[];
export type Value<T extends Options> = T[number]['value'];

export const BODIES = [
  { value: 'm', label: 'Masculino' },
  { value: 'f', label: 'Feminino' },
] as const;

export const SKINS = [
  { value: '#ffe6d9', label: 'Tom 1' },
  { value: '#ffe0cc', label: 'Tom 2' },
  { value: '#f9d3b4', label: 'Tom 3' },
  { value: '#f6c7a4', label: 'Tom 4' },
  { value: '#ecb58c', label: 'Tom 5' },
  { value: '#e0a077', label: 'Tom 6' },
  { value: '#cc8a5f', label: 'Tom 7' },
  { value: '#b9774d', label: 'Tom 8' },
  { value: '#a1643f', label: 'Tom 9' },
  { value: '#8a5232', label: 'Tom 10' },
  { value: '#724228', label: 'Tom 11' },
  { value: '#5c3421', label: 'Tom 12' },
  { value: '#43241a', label: 'Tom 13' },
  { value: '#9fc6a0', label: 'Verde de orc' },
  { value: '#9db7e8', label: 'Azul de gelo' },
  { value: '#c9c3d6', label: 'Cinza lunar' },
  { value: '#e58a7a', label: 'Vermelho de fogo' },
] as const;

export const HAIR_COLORS = [
  { value: '#231510', label: 'Preto' },
  { value: '#3a2216', label: 'Castanho-escuro' },
  { value: '#7a4526', label: 'Castanho' },
  { value: '#5a1f1a', label: 'Acaju' },
  { value: '#b5462a', label: 'Cobre' },
  { value: '#e0662a', label: 'Ruivo' },
  { value: '#c9a26a', label: 'Mel' },
  { value: '#f0b040', label: 'Loiro' },
  { value: '#f7dc8a', label: 'Loiro-claro' },
  { value: '#f2f2f6', label: 'Branco' },
  { value: '#8f96a8', label: 'Grisalho' },
  { value: '#d23b2c', label: 'Vermelho' },
  { value: '#e0457b', label: 'Rosa' },
  { value: '#8a5af0', label: 'Roxo' },
  { value: '#4f7dff', label: 'Azul' },
  { value: '#9fd8ef', label: 'Azul-gelo' },
  { value: '#2fb07a', label: 'Verde' },
  { value: '#dfe3ee', label: 'Platinado' },
  { value: '#f4a6c6', label: 'Rosa-claro' },
  { value: '#c3a4f2', label: 'Lavanda' },
  { value: '#22408f', label: 'Azul-marinho' },
  { value: '#1fb0a4', label: 'Turquesa' },
  { value: '#ff8a5c', label: 'Coral' },
] as const;

/** Roupas, chapéus e acessórios. */
export const OUTFIT_COLORS = [
  { value: '#f0932b', label: 'Âmbar' },
  { value: '#ffd23a', label: 'Amarelo' },
  { value: '#d23b2c', label: 'Vermelho' },
  { value: '#8c1f28', label: 'Vinho' },
  { value: '#ff7fa8', label: 'Rosa' },
  { value: '#7a4fd0', label: 'Roxo' },
  { value: '#5a8cff', label: 'Azul' },
  { value: '#2b3350', label: 'Marinho' },
  { value: '#2f7fb0', label: 'Azul-petróleo' },
  { value: '#1fa39a', label: 'Turquesa' },
  { value: '#3f9a52', label: 'Verde' },
  { value: '#8a5a34', label: 'Marrom' },
  { value: '#e9e6df', label: 'Branco' },
  { value: '#9aa1b0', label: 'Cinza' },
  { value: '#4a4f66', label: 'Grafite' },
  { value: '#1d1d24', label: 'Preto' },
] as const;

export const EYE_COLORS = [
  { value: '#17100c', label: 'Preto' },
  { value: '#5a3218', label: 'Castanho' },
  { value: '#a8682c', label: 'Mel' },
  { value: '#3f8f52', label: 'Verde' },
  { value: '#2f7fd0', label: 'Azul' },
  { value: '#8f96a8', label: 'Cinza' },
  { value: '#7a4fd0', label: 'Violeta' },
  { value: '#c8231c', label: 'Vermelho' },
  { value: '#e8a92c', label: 'Dourado' },
  { value: '#1fb0a4', label: 'Turquesa' },
  { value: '#e0457b', label: 'Rosa' },
  { value: '#dfe3ee', label: 'Prateado' },
] as const;

export const EYES = [
  { value: 'gota', label: 'Redondos' },
  { value: 'anime', label: 'Grandes' },
  { value: 'serio', label: 'Determinados' },
  { value: 'cilios', label: 'Com cílios' },
  { value: 'piscada', label: 'Piscando' },
  { value: 'fechados', label: 'Sorridentes' },
  { value: 'sono', label: 'Com sono' },
  { value: 'felino', label: 'Felinos' },
  { value: 'coracao', label: 'Apaixonados' },
  { value: 'puxados', label: 'Puxados' },
  { value: 'bravos', label: 'Bravos' },
  { value: 'estrela', label: 'Estrelados' },
  { value: 'duplo', label: 'Um de cada cor' },
  { value: 'afiados', label: 'Afiados' },
  { value: 'acesos', label: 'Acesos' },
] as const;

export const BROWS = [
  { value: 'arco', label: 'Naturais' },
  { value: 'reta', label: 'Retas' },
  { value: 'brava', label: 'Bravas' },
  { value: 'grossa', label: 'Grossas' },
  { value: 'fina', label: 'Finas' },
  { value: 'triste', label: 'Doces' },
  { value: 'torta', label: 'Desconfiadas' },
  { value: 'cortada', label: 'Com corte' },
  { value: 'arqueada', label: 'Arqueadas' },
  { value: 'unida', label: 'Unidas' },
] as const;

export const MOUTHS = [
  { value: 'aberta', label: 'Animada' },
  { value: 'sorriso', label: 'Sorriso' },
  { value: 'torta', label: 'De canto' },
  { value: 'dentes', label: 'Gargalhada' },
  { value: 'seria', label: 'Séria' },
  { value: 'surpresa', label: 'Surpresa' },
  { value: 'triste', label: 'Triste' },
  { value: 'lingua', label: 'Com língua' },
  { value: 'presas', label: 'Com presas' },
  { value: 'batom', label: 'Batom' },
  { value: 'gatinho', label: 'De gatinho' },
  { value: 'beijo', label: 'Beijo' },
  { value: 'chiclete', label: 'Bola de chiclete' },
  { value: 'janelinha', label: 'Janelinha' },
  { value: 'ouro', label: 'Dente de ouro' },
] as const;

export const MARKS = [
  { value: 'rubor', label: 'Coradas' },
  { value: 'limpo', label: 'Lisas' },
  { value: 'sardas', label: 'Sardas' },
  { value: 'cicatriz', label: 'Cicatriz' },
  { value: 'curativo', label: 'Curativo' },
  { value: 'pinta', label: 'Pinta' },
  { value: 'pintura', label: 'Pintura de guerra' },
  { value: 'circuito', label: 'Circuitos' },
  { value: 'covinhas', label: 'Covinhas' },
  { value: 'vitiligo', label: 'Vitiligo' },
  { value: 'olheiras', label: 'Olheiras' },
  { value: 'tatuagem', label: 'Tatuagem' },
  { value: 'estrelinhas', label: 'Estrelinhas' },
  { value: 'garras', label: 'Marca de garras' },
  { value: 'olho', label: 'Cicatriz no olho' },
  { value: 'queixo', label: 'Cicatriz no queixo' },
  { value: 'raio', label: 'Marca de raio' },
  { value: 'remendo', label: 'Costurinha' },
] as const;

export const HAIRS = [
  { value: 'curto', label: 'Curto' },
  { value: 'social', label: 'Social' },
  { value: 'topete', label: 'Topete' },
  { value: 'undercut', label: 'Undercut' },
  { value: 'raspado', label: 'Raspado' },
  { value: 'franja', label: 'Franja' },
  { value: 'bagunca', label: 'Bagunçado' },
  { value: 'espetado', label: 'Espetado' },
  { value: 'moicano', label: 'Moicano' },
  { value: 'mullet', label: 'Mullet' },
  { value: 'samurai', label: 'Coque samurai' },
  { value: 'rabo', label: 'Rabo de cavalo' },
  { value: 'chanel', label: 'Chanel' },
  { value: 'ondulado', label: 'Ondulado' },
  { value: 'longo', label: 'Longo' },
  { value: 'tranca', label: 'Trança' },
  { value: 'maria', label: 'Maria-chiquinha' },
  { value: 'coque', label: 'Coques' },
  { value: 'cacheado', label: 'Cacheado' },
  { value: 'black', label: 'Black power' },
  { value: 'dread', label: 'Dreads' },
  { value: 'nago', label: 'Trança nagô' },
  { value: 'cortina', label: 'Franja cortina' },
  { value: 'pixie', label: 'Pixie' },
  { value: 'jogado', label: 'Longo de lado' },
  { value: 'quadrado', label: 'Flat top' },
  { value: 'boxeadora', label: 'Tranças boxeadora' },
  { value: 'trancinhas', label: 'Box braids' },
  { value: 'selvagem', label: 'Selvagem' },
  { value: 'corvo', label: 'Corvo' },
  { value: 'ventania', label: 'Ventania' },
  { value: 'navalha', label: 'Navalha' },
] as const;

export const BEARDS = [
  { value: 'rala', label: 'Por fazer' },
  { value: 'bigode', label: 'Bigode' },
  { value: 'bigodao', label: 'Bigode curvado' },
  { value: 'cavanhaque', label: 'Cavanhaque' },
  { value: 'costeleta', label: 'Costeletas' },
  { value: 'curta', label: 'Barba curta' },
  { value: 'cerrada', label: 'Barba cheia' },
  { value: 'longa', label: 'Barba longa' },
  { value: 'trancada', label: 'Barba trançada' },
  { value: 'fino', label: 'Bigode fino' },
  { value: 'mosca', label: 'Mosca' },
  { value: 'ancora', label: 'Âncora' },
  { value: 'suicas', label: 'Suíças' },
  { value: 'lenhador', label: 'Lenhador' },
] as const;

export const OUTFITS = [
  { value: 'moletom', label: 'Moletom', style: 'casual' },
  { value: 'camiseta', label: 'Camiseta', style: 'casual' },
  { value: 'jaqueta', label: 'Jaqueta de couro', style: 'casual' },
  { value: 'colegial', label: 'Jaqueta de time', style: 'casual' },
  { value: 'social', label: 'Camisa social', style: 'executivo' },
  { value: 'terno', label: 'Terno', style: 'executivo' },
  { value: 'vestido', label: 'Vestido', style: 'casual' },
  { value: 'basquete', label: 'Uniforme de basquete', style: 'esporte' },
  { value: 'futebol', label: 'Uniforme de futebol', style: 'esporte' },
  { value: 'jaleco', label: 'Jaleco', style: 'casual' },
  { value: 'cavaleiro', label: 'Armadura', style: 'fantasia' },
  { value: 'paladino', label: 'Armadura de paladino', style: 'fantasia' },
  { value: 'mago', label: 'Manto de mago', style: 'fantasia' },
  { value: 'arqueiro', label: 'Arqueiro', style: 'fantasia' },
  { value: 'viking', label: 'Viking', style: 'fantasia' },
  { value: 'barbaro', label: 'Bárbaro', style: 'fantasia' },
  { value: 'rei', label: 'Manto real', style: 'fantasia' },
  { value: 'pirata', label: 'Pirata', style: 'fantasia' },
  { value: 'astronauta', label: 'Traje espacial', style: 'futuro' },
  { value: 'techwear', label: 'Jaqueta de neon', style: 'futuro' },
  { value: 'samurai', label: 'Samurai', style: 'anime' },
  { value: 'ninja', label: 'Ninja', style: 'anime' },
  { value: 'sombra', label: 'Couro das sombras', style: 'anime' },
  { value: 'kimono', label: 'Quimono', style: 'anime' },
  { value: 'explorador', label: 'Explorador', style: 'anime' },
  { value: 'trespassado', label: 'Terno trespassado', style: 'executivo' },
  { value: 'colete', label: 'Colete social', style: 'executivo' },
  { value: 'tailleur', label: 'Tailleur', style: 'executivo' },
  { value: 'agasalho', label: 'Agasalho', style: 'esporte' },
  { value: 'regata', label: 'Regata esportiva', style: 'esporte' },
  { value: 'macacao', label: 'Jardineira', style: 'casual' },
  { value: 'xadrez', label: 'Camisa xadrez', style: 'casual' },
  { value: 'piloto', label: 'Macacão de piloto', style: 'esporte' },
  { value: 'druida', label: 'Manto de druida', style: 'fantasia' },
  { value: 'exo', label: 'Exoesqueleto', style: 'futuro' },
  { value: 'guardiao', label: 'Guardião', style: 'anime' },
] as const;

export const HATS = [
  { value: 'fone', label: 'Headset' },
  { value: 'bone', label: 'Boné' },
  { value: 'viradinho', label: 'Boné para trás' },
  { value: 'gorro', label: 'Gorro' },
  { value: 'bandana', label: 'Bandana' },
  { value: 'palha', label: 'Chapéu de palha' },
  { value: 'cowboy', label: 'Chapéu de vaqueiro' },
  { value: 'cartola', label: 'Cartola' },
  { value: 'gato', label: 'Orelhas de gato' },
  { value: 'tiara', label: 'Tiara' },
  { value: 'coroa', label: 'Coroa' },
  { value: 'aureola', label: 'Auréola' },
  { value: 'chifres', label: 'Chifres' },
  { value: 'mago', label: 'Chapéu de mago' },
  { value: 'capuz', label: 'Capuz' },
  { value: 'elmo', label: 'Elmo' },
  { value: 'viking', label: 'Elmo viking' },
  { value: 'kabuto', label: 'Kabuto' },
  { value: 'faixa', label: 'Faixa ninja' },
  { value: 'pirata', label: 'Chapéu de pirata' },
  { value: 'capacete', label: 'Capacete' },
  { value: 'astronauta', label: 'Capacete espacial' },
  { value: 'boina', label: 'Boina' },
  { value: 'pescador', label: 'Chapéu bucket' },
  { value: 'panama', label: 'Panamá' },
  { value: 'testeira', label: 'Testeira' },
  { value: 'laco', label: 'Laço' },
  { value: 'flores', label: 'Coroa de flores' },
  { value: 'antenas', label: 'Antenas' },
  { value: 'amarrada', label: 'Bandana com nó' },
  { value: 'pirataria', label: 'Lenço de marujo' },
  { value: 'lenco', label: 'Lenço na cabeça' },
  { value: 'raposa', label: 'Capuz de raposa' },
  { value: 'farrapo', label: 'Capuz de andarilho' },
  { value: 'felpudo', label: 'Capuz de inverno' },
  { value: 'lua', label: 'Tiara da lua' },
  { value: 'louros', label: 'Coroa de louros' },
  { value: 'gemas', label: 'Diadema de cristais' },
] as const;

/** Peças das skins do guarda-roupa (ADR-094): só vestem quem as ganhou. */
export const SKIN_OUTFITS = [
  { value: 'arcade', label: 'Jaqueta do fliperama' },
  { value: 'neon', label: 'Macacão neon' },
  { value: 'cristal', label: 'Armadura de cristal' },
  { value: 'dragao', label: 'Armadura de dragão' },
  { value: 'cacador', label: 'Couro de caçador' },
  { value: 'detetive', label: 'Sobretudo' },
  { value: 'cyber', label: 'Colete cromado' },
  { value: 'solar', label: 'Armadura solar' },
  { value: 'tempo', label: 'Casaco do tempo' },
  { value: 'cabra', label: 'Traje da cabra' },
  { value: 'natal', label: 'Casaco de Natal' },
  { value: 'frevo', label: 'Roupa de frevo' },
  { value: 'toca', label: 'Macacão de coelho' },
  { value: 'arraial', label: 'Xadrez de arraial' },
  { value: 'crepusculo', label: 'Armadura do Crepúsculo' },
  { value: 'valquiria', label: 'Couraça alada' },
  { value: 'cometa', label: 'Armadura do cometa' },
  { value: 'vampiro', label: 'Casaca da meia-noite' },
  { value: 'lobisomem', label: 'Camisa rasgada' },
  { value: 'robo', label: 'Corpo de robô' },
  { value: 'ciborgue', label: 'Jaqueta e braço de metal' },
  { value: 'capita', label: 'Casaca das marés' },
  { value: 'navegador', label: 'Colete de navegador' },
  { value: 'cacadora', label: 'Casaco da caçadora' },
  { value: 'fantasma', label: 'Traje que some' },
  { value: 'brasa', label: 'Quimono em brasa' },
  { value: 'tambor', label: 'Colete do tambor' },
  { value: 'plasma', label: 'Poncho e armadura leve' },
  { value: 'ronin', label: 'Quimono técnico' },
  { value: 'runas', label: 'Manto de pedras' },
  { value: 'cartografo', label: 'Túnica do céu' },
  { value: 'jade', label: 'Armadura de jade' },
  { value: 'aurora', label: 'Armadura de vitral' },
  { value: 'corsario', label: 'Armadura de coral' },
  { value: 'ceifador', label: 'Manto do eclipse' },
  { value: 'monge', label: 'Túnica solar' },
  { value: 'estelar', label: 'Traje emendado com ouro' },
  { value: 'tempestade', label: 'Manto de nuvem' },
  { value: 'trovao', label: 'Couro e bronze' },
  { value: 'ventos', label: 'Manto de folhas' },
  { value: 'papelao', label: 'Armadura de papelão' },
  { value: 'lanterna', label: 'Casaca da noite' },
  { value: 'ferreiro', label: 'Avental da forja' },
  { value: 'alquimia', label: 'Casaco de poções' },
  { value: 'relojoeira', label: 'Vestido de corda' },
  { value: 'gatuno', label: 'Fraque de gala' },
  { value: 'mareante', label: 'Lâmina da Maré' },
  { value: 'relampago', label: 'Punho do Relâmpago' },
  { value: 'alvorada', label: 'Guardião da Alvorada' },
  { value: 'carmesim', label: 'Lâmina Carmesim' },
  { value: 'veu', label: 'Soberana do Véu' },
  { value: 'vazio', label: 'Rei Faminto' },
  { value: 'rastreadora', label: 'Rastreadora' },
] as const;

export const SKIN_HATS = [
  { value: 'arcade', label: 'Boné-manete' },
  { value: 'neon', label: 'Capacete neon' },
  { value: 'cristal', label: 'Coroa de cristal' },
  { value: 'dragao', label: 'Elmo de dragão' },
  { value: 'cacador', label: 'Capuz de lobo' },
  { value: 'detetive', label: 'Chapéu de detetive' },
  { value: 'cyber', label: 'Visor neon' },
  { value: 'solar', label: 'Elmo solar' },
  { value: 'tempo', label: 'Cartola do tempo' },
  { value: 'cabra', label: 'Capuz da cabra' },
  { value: 'natal', label: 'Gorro com galhada' },
  { value: 'frevo', label: 'Faixa de fitas' },
  { value: 'toca', label: 'Touca de coelho' },
  { value: 'arraial', label: 'Chapéu de arraial' },
  { value: 'crepusculo', label: 'Elmo do Crepúsculo' },
  { value: 'valquiria', label: 'Elmo alado' },
  { value: 'cometa', label: 'Elmo do cometa' },
  { value: 'vampiro', label: 'Tiara de morcego' },
  { value: 'lobisomem', label: 'Cabeça de lobo' },
  { value: 'robo', label: 'Cabeça de robô' },
  { value: 'ciborgue', label: 'Olho biônico' },
  { value: 'capita', label: 'Chapéu da concha' },
  { value: 'navegador', label: 'Gorro com bússola' },
  { value: 'cacadora', label: 'Chapéu de aba curta' },
  { value: 'fantasma', label: 'Máscara de porcelana' },
  { value: 'brasa', label: 'Faixa em chamas' },
  { value: 'tambor', label: 'Faixa torcida' },
  { value: 'plasma', label: 'Visor de um olho' },
  { value: 'ronin', label: 'Chapéu de vidro' },
  { value: 'runas', label: 'Tiara de runas' },
  { value: 'cartografo', label: 'Barrete de estrelas' },
  { value: 'jade', label: 'Máscara erguida' },
  { value: 'aurora', label: 'Elmo do nascer do sol' },
  { value: 'corsario', label: 'Coroa de coral' },
  { value: 'ceifador', label: 'Capuz sem rosto' },
  { value: 'monge', label: 'Aro solar' },
  { value: 'estelar', label: 'Capacete rachado' },
  { value: 'tempestade', label: 'Capuz e aro de cobre' },
  { value: 'trovao', label: 'Coroa de galhos' },
  { value: 'ventos', label: 'Gorro do redemoinho' },
  { value: 'papelao', label: 'Elmo de caixa' },
  { value: 'lanterna', label: 'Capuz de abóbora' },
  { value: 'ferreiro', label: 'Elmo de vulcão' },
  { value: 'alquimia', label: 'Chapéu de cogumelos' },
  { value: 'relojoeira', label: 'Mostrador de latão' },
  { value: 'gatuno', label: 'Chapéu de gato' },
  { value: 'mareante', label: 'Presilha da maré' },
  { value: 'relampago', label: 'Faixa do relâmpago' },
  { value: 'alvorada', label: 'Diadema da alvorada' },
  { value: 'carmesim', label: 'Brinco carmesim' },
  { value: 'veu', label: 'Coroa do véu' },
  { value: 'vazio', label: 'Galhada do rei' },
  { value: 'rastreadora', label: 'Fone da rastreadora' },
] as const;

export const GLASSES = [
  { value: 'redondo', label: 'Redondos' },
  { value: 'quadrado', label: 'De grau' },
  { value: 'gatinho', label: 'Gatinho' },
  { value: 'escuro', label: 'Escuros' },
  { value: 'aviador', label: 'Aviador' },
  { value: 'pixel', label: 'De pixel' },
  { value: 'viseira', label: 'Visor' },
  { value: 'monoculo', label: 'Monóculo' },
  { value: 'tapaolho', label: 'Tapa-olho' },
  { value: 'aventureiro', label: 'De aviação' },
  { value: 'leitura', label: 'De leitura' },
  { value: 'esportivo', label: 'Esportivos' },
  { value: 'coracao', label: 'De coração' },
] as const;

export const MASKS = [
  { value: 'ninja', label: 'De ninja' },
  { value: 'bandoleiro', label: 'Lenço' },
  { value: 'oni', label: 'Oni' },
  { value: 'respirador', label: 'Respirador' },
  { value: 'tecido', label: 'De tecido' },
] as const;

export const EARS = [
  { value: 'argola', label: 'Argolas' },
  { value: 'brilhante', label: 'Brilhantes' },
  { value: 'pena', label: 'Penas' },
  { value: 'piercing', label: 'Piercings' },
  { value: 'elfo', label: 'Orelhas de elfo' },
  { value: 'perola', label: 'Pérolas' },
  { value: 'gota', label: 'Gotas' },
  { value: 'alargador', label: 'Alargadores' },
  { value: 'correntinha', label: 'Correntinha' },
] as const;

export const NECKS = [
  { value: 'corrente', label: 'Corrente' },
  { value: 'pingente', label: 'Pingente' },
  { value: 'plaquetas', label: 'Plaquetas' },
  { value: 'medalha', label: 'Medalha' },
  { value: 'gravata', label: 'Gravata' },
  { value: 'borboleta', label: 'Gravata-borboleta' },
  { value: 'cachecol', label: 'Cachecol' },
  { value: 'elos', label: 'Corrente grossa' },
  { value: 'dupla', label: 'Corrente dupla' },
  { value: 'perolas', label: 'Colar de pérolas' },
  { value: 'gargantilha', label: 'Gargantilha' },
  { value: 'lenco', label: 'Lenço' },
  { value: 'cracha', label: 'Crachá' },
] as const;

export const WRISTS = [
  { value: 'relogio', label: 'Relógio' },
  { value: 'inteligente', label: 'Relógio digital' },
  { value: 'pulseiras', label: 'Pulseiras' },
  { value: 'munhequeira', label: 'Munhequeira' },
  { value: 'bracelete', label: 'Bracelete' },
  { value: 'cronografo', label: 'Cronógrafo' },
  { value: 'couro', label: 'Pulseira de couro' },
  { value: 'elos', label: 'Corrente' },
] as const;

export const BACKS = [
  { value: 'capa', label: 'Capa' },
  { value: 'mochila', label: 'Mochila' },
  { value: 'violao', label: 'Violão' },
  { value: 'aljava', label: 'Aljava' },
  { value: 'laminas', label: 'Duas lâminas' },
  { value: 'asas', label: 'Asas de pena' },
  { value: 'morcego', label: 'Asas de dragão' },
  { value: 'jato', label: 'Mochila a jato' },
] as const;

/** `traje` = o que já vem com a roupa (a espada do cavaleiro, o controle do moletom). */
export const LEFT_HANDS = [
  { value: 'traje', label: 'Do traje' },
  { value: 'espada', label: 'Espada' },
  { value: 'montante', label: 'Montante' },
  { value: 'katana', label: 'Katana' },
  { value: 'sabre', label: 'Sabre' },
  { value: 'cristal', label: 'Lâmina de cristal' },
  { value: 'machado', label: 'Machado' },
  { value: 'martelo', label: 'Martelo' },
  { value: 'lanca', label: 'Lança' },
  { value: 'arco', label: 'Arco' },
  { value: 'cajado', label: 'Cajado' },
  { value: 'cetro', label: 'Cetro' },
  { value: 'varinha', label: 'Varinha' },
  { value: 'guitarra', label: 'Guitarra' },
  { value: 'microfone', label: 'Microfone' },
  { value: 'lanterna', label: 'Lanterna' },
  { value: 'foice', label: 'Foice' },
  { value: 'tridente', label: 'Tridente' },
  { value: 'alabarda', label: 'Alabarda' },
  { value: 'mangual', label: 'Mangual' },
  { value: 'besta', label: 'Besta' },
  { value: 'canhao', label: 'Canhão de braço' },
  { value: 'adaga', label: 'Adaga' },
  { value: 'leque', label: 'Leque' },
] as const;

export const RIGHT_HANDS = [
  { value: 'traje', label: 'Do traje' },
  { value: 'controle', label: 'Controle' },
  { value: 'portatil', label: 'Portátil' },
  { value: 'escudo', label: 'Escudo' },
  { value: 'broquel', label: 'Broquel' },
  { value: 'orbe', label: 'Orbe' },
  { value: 'pocao', label: 'Poção' },
  { value: 'estrela', label: 'Estrela ninja' },
  { value: 'trofeu', label: 'Troféu' },
  { value: 'caneca', label: 'Café' },
  { value: 'celular', label: 'Celular' },
] as const;

/** Efeitos em volta do personagem (ADR-095): partículas e luz, com qualquer roupa. */
export const AURAS = [
  { value: 'neve', label: 'Primeira Neve' },
  { value: 'vento', label: 'Vento Giratório' },
  { value: 'petalas', label: 'Pétalas ao Vento' },
  { value: 'ondas', label: 'Bolhas do Mar' },
  { value: 'engrenagens', label: 'Engrenagens' },
  { value: 'nevoa', label: 'Névoa Sombria' },
  { value: 'chamas', label: 'Chamas' },
  { value: 'raios', label: 'Raios Azuis' },
  { value: 'dourada', label: 'Energia Dourada' },
  { value: 'avioes', label: 'Aviões de Papel' },
] as const;

/** O que cada skin das coleções traz em cada mão (ADR-106): solto, só para quem ganhou a skin. */
export const SKIN_LEFT_HANDS = [
  { value: 'capita', label: 'Sabre da âncora' },
  { value: 'navegador', label: 'Luneta' },
  { value: 'cacadora', label: 'Lanterna da caçadora' },
  { value: 'fantasma', label: 'Corrente de lâminas' },
  { value: 'brasa', label: 'Katana em brasa' },
  { value: 'tambor', label: 'Baqueta' },
  { value: 'plasma', label: 'Pistola de plasma' },
  { value: 'ronin', label: 'Lâmina de duas luzes' },
  { value: 'runas', label: 'Cinzel de cristal' },
  { value: 'cartografo', label: 'Astrolábio' },
  { value: 'aurora', label: 'Espada de vitral' },
  { value: 'corsario', label: 'Âncora do abismo' },
  { value: 'monge', label: 'Disco solar' },
  { value: 'estelar', label: 'Lança do casco' },
  { value: 'tempestade', label: 'Cajado do raio' },
  { value: 'trovao', label: 'Machado cerimonial' },
] as const;

export const SKIN_RIGHT_HANDS = [
  { value: 'navegador', label: 'Mapa vivo' },
  { value: 'cacadora', label: 'Besta dobrável' },
  { value: 'fantasma', label: 'Lâmina fantasma' },
  { value: 'tambor', label: 'Baqueta' },
  { value: 'runas', label: 'Tábua de runas' },
  { value: 'cartografo', label: 'Pena de luz' },
  { value: 'jade', label: 'Escudo de jade' },
  { value: 'monge', label: 'Disco solar' },
  { value: 'estelar', label: 'Pedaço de estrela' },
  { value: 'tempestade', label: 'Nuvem de bolso' },
  { value: 'trovao', label: 'Trompa do trovão' },
] as const;

/** Lendárias que crescem com a jornada (ADR-106): têm estágios, algo que flutua e pedestal próprio. */
export const LEGENDS = [
  { value: 'corsario', label: 'Rocha e espuma' },
  { value: 'ceifador', label: 'Disco do eclipse' },
  { value: 'monge', label: 'Pedra solar' },
  { value: 'estelar', label: 'Metal de nave' },
  { value: 'tempestade', label: 'Nuvem baixa' },
  { value: 'trovao', label: 'Pedra rachada' },
] as const;
export type Legend = Value<typeof LEGENDS>;

/**
 * Skins de festa (ADR-107): vestidas por inteiro, têm entrada, algo que flutua, efeito e pedestal, como as
 * lendárias. Não têm estágios, e o pedestal é só delas.
 */
export const FESTIVE_SKINS = [
  'cabra',
  'natal',
  'frevo',
  'toca',
  'arraial',
  'ventos',
  'papelao',
  'lanterna',
] as const;
export type FestiveSkin = (typeof FESTIVE_SKINS)[number];
/** Quem se apresenta: lendária ou skin de festa. */
export type Showpiece = Legend | FestiveSkin;

/** Estágio 1 é a skin como ela chega; os outros abrem com os jogos zerados depois. */
export const STAGES = [
  { value: 'dois', label: 'Estágio 2' },
  { value: 'tres', label: 'Estágio 3' },
] as const;

/** Mascotes (ADR-097): um companheiro em miniatura ao lado do personagem. Só acompanham quem os
 * ganhou. `color` é a cor com que ele chega; a pessoa troca depois. */
export const PETS = [
  { value: 'gato', label: 'Gatinho Pirata', color: '#f0932b' },
  { value: 'lobo', label: 'Lobinho das Nuvens', color: '#9aa1b3' },
  { value: 'coruja', label: 'Coruja Mecânica', color: '#e9e6df' },
  { value: 'robo', label: 'Robozinho Flutuante', color: '#5a8cff' },
  { value: 'morcego', label: 'Morceguinho', color: '#7a4fd0' },
  { value: 'dragao', label: 'Mini Dragão', color: '#3f9a52' },
  { value: 'fenix', label: 'Pássaro de Fogo', color: '#d23b2c' },
  { value: 'caranguejo', label: 'Caranguejo-lanterna', color: '#e0662a' },
  { value: 'raposa', label: 'Raposa de Brasa', color: '#e0662a' },
  { value: 'corvo', label: 'Corvo do Eclipse', color: '#3a2f52' },
] as const;

/** Personagens prontos (ADR-120), que não se misturam com outras peças. */
export const CLOSED_SKINS = [
  'mareante',
  'relampago',
  'alvorada',
  'carmesim',
  'veu',
  'vazio',
  'rastreadora',
] as const;
export type ClosedSkin = (typeof CLOSED_SKINS)[number];

/** Quem já tem o acabamento alto (ADR-121): modelo próprio, em vez de peças. A base tem os dois corpos. */
export const FIGURES = [
  'relampago',
  'alvorada',
  'vazio',
  'rastreadora',
  'guardiao-m',
  'guardiao-f',
] as const;
export type FigureName = (typeof FIGURES)[number];
