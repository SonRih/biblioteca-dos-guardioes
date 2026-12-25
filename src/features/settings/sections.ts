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
  { path: 'conta', label: 'Conta', description: 'E-mail, senha e saída.' },
  {
    path: 'perfil',
    label: 'Perfil',
    description: 'Nome, @, bio, foto, título, moldura, banner e vitrine.',
  },
  { path: 'privacidade', label: 'Privacidade', description: 'Quem vê o quê.' },
  {
    path: 'preferencias',
    label: 'Preferências',
    description: 'Fuso horário, lembrete de sessão, efeitos e som.',
  },
  { path: 'feed', label: 'Feed', description: 'O que aparece e o que você publica.' },
  {
    path: 'importar',
    label: 'Importar e conectar',
    description: 'Steam, Playnite, planilha e saúde das conexões.',
  },
  { path: 'sincronizacao', label: 'Sincronização', description: 'Alterações deste aparelho.' },
  { path: 'dados', label: 'Dados', description: 'Lixeira, exportar e excluir a conta.' },
];

export const SETTINGS_BASE_PATH = '/configuracoes';

export function settingsPath(section: string): string {
  return `${SETTINGS_BASE_PATH}/${section}`;
}
