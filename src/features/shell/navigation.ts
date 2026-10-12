/** Áreas da aplicação (doc 03). As que ainda não existem são placeholders. */
export interface AppArea {
  path: string;
  label: string;
  /** Frase do placeholder, na linguagem pessoal do doc 03. */
  description: string;
}

export const APP_AREAS: AppArea[] = [
  {
    path: '/',
    label: 'Início',
    description: 'Sua crônica: a missão atual, os últimos zerados e os marcos recentes.',
  },
  {
    path: '/biblioteca',
    label: 'Biblioteca',
    description: 'Todos os seus jogos, com status, plataformas e notas.',
  },
  {
    path: '/estatisticas',
    label: 'Estatísticas',
    description: 'Quanto, como e com quem você jogou, com filtros e comparativos.',
  },
  {
    path: '/hall-da-fama',
    label: 'Hall da Fama',
    description: 'Os jogos que marcaram a sua jornada.',
  },
  {
    path: '/colecoes',
    label: 'Coleções',
    description: 'Suas listas, do seu jeito: "No radar", "Dando uma pausa"…',
  },
  {
    path: '/wishlist',
    label: 'Wishlist',
    description: 'Os jogos que você quer, com preços que você acompanha.',
  },
  { path: '/amigos', label: 'Amigos', description: 'Quem joga com você.' },
  { path: '/feed', label: 'Feed', description: 'O que seus amigos andam jogando e concluindo.' },
  { path: '/perfil', label: 'Perfil', description: 'Como os outros veem você.' },
  {
    path: '/configuracoes',
    label: 'Configurações',
    description: 'Privacidade, conta, lixeira e seus dados.',
  },
];
