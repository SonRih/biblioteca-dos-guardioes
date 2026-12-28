/**
 * Seções de Configurações (Fase 13A): cada uma tem a própria rota. Nada some: tudo o que
 * existia na tela única mora em alguma delas.
 */
export interface SettingsSectionInfo {
  /** Último trecho da rota: `/configuracoes/<path>`. */
  path: string;
  label: string;
  description: string;
}

export const SETTINGS_SECTIONS: SettingsSectionInfo[] = [
  { path: 'conta', label: 'Minha conta', description: 'E-mail, senha e sair.' },
  {
    path: 'perfil',
    label: 'Meu perfil',
    description: 'Nome, foto, bio e o visual do seu perfil.',
  },
  { path: 'privacidade', label: 'Privacidade', description: 'Quem pode ver as suas coisas.' },
  {
    path: 'preferencias',
    label: 'Preferências',
    description: 'Efeitos, som, lembretes e fuso horário.',
  },
  { path: 'feed', label: 'Comunidade', description: 'O que seus amigos veem na atividade.' },
  {
    path: 'importar',
    label: 'Importar e conectar',
    description: 'Trazer jogos da Steam, do Playnite ou de uma planilha.',
  },
  {
    path: 'sincronizacao',
    label: 'Sincronização',
    description: 'Se tudo deste aparelho já foi salvo na sua conta.',
  },
  {
    path: 'dados',
    label: 'Meus dados',
    description: 'Recuperar o que apagou, baixar tudo ou excluir a conta.',
  },
];

export const SETTINGS_BASE_PATH = '/configuracoes';

export function settingsPath(section: string): string {
  return `${SETTINGS_BASE_PATH}/${section}`;
}
