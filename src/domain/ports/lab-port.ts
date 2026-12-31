/** O que o laboratório mostra da conta de testes (ADR-098). */
export interface LabState {
  /** Data simulada para missões, eventos e presentes; nula = o dia de hoje. */
  today: string | null;
  games: number;
  level: number;
  rewards: number;
}

/** Laboratório da conta de testes: cada pedido mexe só na própria conta, e o banco confere o papel. */
export interface LabPort {
  /** `null` para quem não é conta de testes. */
  getState(): Promise<LabState | null>;
  setToday(today: string | null): Promise<void>;
  setLevel(level: number): Promise<void>;
  /** Põe todos os mascotes neste nível. */
  setPetLevel(level: number): Promise<void>;
  unlockAll(): Promise<void>;
  /** Acrescenta jogos de exemplo; `onProgress` recebe quantos já entraram. */
  seed(count: number, onProgress: (done: number) => void): Promise<void>;
  /** Apaga tudo da conta de testes. */
  reset(username: string): Promise<void>;
}
