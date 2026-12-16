/** Nova versão do app (service worker do app shell, ADR-059). Nunca troca sozinha. */
export interface AppUpdatePort {
  getSnapshot: () => boolean;
  subscribe: (listener: () => void) => () => void;
  /** O usuário escolheu recarregar: o worker novo assume e a página recarrega. */
  apply(): void;
}
