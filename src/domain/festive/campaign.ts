/** Campanhas do ano (ADR-108): valem o mês inteiro, sem missão nem prêmio. */
export type Campaign = 'setembro-amarelo' | 'outubro-rosa' | 'novembro-azul';

const MONTHS: Record<string, Campaign> = {
  '09': 'setembro-amarelo',
  '10': 'outubro-rosa',
  '11': 'novembro-azul',
};

/** `today` é AAAA-MM-DD no fuso da pessoa. */
export const campaignOf = (today: string): Campaign | null => MONTHS[today.slice(5, 7)] ?? null;
