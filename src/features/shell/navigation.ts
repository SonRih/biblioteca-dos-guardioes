/** Áreas da aplicação (doc 03). As que ainda não existem são placeholders. */
export interface AppArea {
  path: string;
  label: string;
  /** Frase do placeholder, na linguagem pessoal do doc 03. */
  description: string;
  /** Menu principal (cinco itens, doc 17 §0; redesenho da Fase 15) ou menu "Mais": nada é removido, só reagrupado. */
  group: 'main' | 'more';
}

export const APP_AREAS: AppArea[] = [
  {
    path: '/',
    label: 'Início',
    description: 'Sua crônica: a missão atual, os últimos zerados e os marcos recentes.',
    group: 'main',
  },
  {
    path: '/biblioteca',
    label: 'Biblioteca',
    description: 'Todos os seus jogos, com status, plataformas e notas.',
    group: 'main',
  },
  {
    path: '/zerados',
    label: 'Zerados',
    description: 'Os jogos que você zerou, a estante da sua jornada.',
    group: 'main',
  },
  {
    path: '/estatisticas',
    label: 'Estatísticas',
    description: 'Quanto, como e com quem você jogou, com filtros e comparativos.',
    group: 'main',
  },
  {
    path: '/companheiros',
    label: 'Salão dos Heróis',
    description: 'Quem joga com você, mesmo sem conta no app, e o que vocês zeraram juntos.',
    group: 'main',
  },
  {
    path: '/wishlist',
    label: 'Wishlist',
    description: 'Os jogos que você quer, com preços que você acompanha.',
    group: 'more',
  },
  {
    path: '/cartas',
    label: 'Minhas cartas',
    description: 'Uma carta para cada jogo que você zerou.',
    group: 'more',
  },
  {
    path: '/guarda-roupa',
    label: 'Guarda-roupa',
    description: 'As skins do seu personagem e como ganhar cada uma.',
    group: 'more',
  },
  {
    path: '/colecoes',
    label: 'Coleções',
    description:
      'Listas que você monta — por exemplo, uma franquia ou jogos para jogar com a squad.',
    group: 'more',
  },
  {
    path: '/franquias',
    label: 'Franquias',
    description: 'As séries dos seus jogos, com o que foi lançado e o que você já zerou.',
    group: 'more',
  },
  { path: '/amigos', label: 'Amigos', description: 'Quem joga com você.', group: 'more' },
  {
    path: '/feed',
    label: 'Comunidade',
    description: 'O que você e seus amigos jogam, publicam e zeram.',
    group: 'more',
  },
  { path: '/perfil', label: 'Perfil', description: 'Como os outros veem você.', group: 'more' },
  {
    path: '/novidades',
    label: 'Novidades',
    description: 'O que mudou no app, agrupado por dia.',
    group: 'more',
  },
  {
    path: '/configuracoes',
    label: 'Configurações',
    description: 'Privacidade, conta, lixeira e seus dados.',
    group: 'more',
  },
];

export const MAIN_AREAS = APP_AREAS.filter((area) => area.group === 'main');
export const MORE_AREAS = APP_AREAS.filter((area) => area.group === 'more');
