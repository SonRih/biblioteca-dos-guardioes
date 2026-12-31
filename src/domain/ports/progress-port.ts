import type { CardState } from '../cards/news';
import type { Achievement } from '../progress/achievements';
import type { Reward, RewardType } from '../progress/rewards';
import type { YearGift } from '../stats/gift';
import type { Festival } from '../wardrobe/festivals';
import type { Wardrobe } from '../wardrobe/wardrobe';
import type { XpHistoryEntry, XpProgress } from '../progress/xp';

/**
 * Progresso pessoal (Fase 8, ADR-028): só leitura. O XP nasce no servidor
 * junto com cada escrita da jornada (ADR-050). Falhas são `LibraryFailure`.
 */
export interface ProgressPort {
  getProgress(): Promise<XpProgress>;
  /** Mais recentes primeiro; `before` pagina pelo `createdAt` do último. */
  listHistory(before?: string): Promise<XpHistoryEntry[]>;
  /** Medalhas ativas com tiers, desbloqueios e o valor atual (ADR-051). */
  listAchievements(): Promise<Achievement[]>;
  /** Catálogo de recompensas com o desbloqueado e o equipado (ADR-054). */
  listRewards(): Promise<Reward[]>;
  /** `null` tira o equipado. O banco recusa o que não foi desbloqueado. */
  equipReward(type: RewardType, rewardId: string | null): Promise<void>;
  /**
   * Resgata o presente da Retrospectiva (ADR-087). O banco decide janela, elegibilidade e itens;
   * repetir é seguro.
   */
  claimYearGift(year: number): Promise<YearGift>;
  /** Skins, missões e o evento de agora ou o próximo (ADR-094); tudo calculado no servidor. */
  getWardrobe(): Promise<Wardrobe>;
  /** As festas dos próximos doze meses (ADR-100). */
  listFestivals(): Promise<Festival[]>;
  /** Escolhe a missão de uma recompensa (ADR-125): toma o lugar da que estava na mesma trilha. */
  chooseQuest(rewardId: string): Promise<void>;
  /** Resgata a recompensa de uma missão completa. O banco confere cada etapa. */
  claimSkin(rewardId: string): Promise<void>;
  /** Escolhe o prêmio do baú do evento: um por edição. */
  claimEventPrize(eventKey: string, rewardId: string): Promise<void>;
  /** Abre o presente: entrega tudo de uma vez, uma vez só (ADR-095). */
  claimGift(eventKey: string): Promise<void>;
  /** Decoração do quarto do Salão; `null` tira. O banco recusa a que não foi ganha. */
  setRoomDecor(rewardId: string | null): Promise<void>;
  /** Vitrine inteira, na ordem (até 6 desbloqueios de medalha do próprio usuário). */
  setShowcase(unlockIds: string[]): Promise<void>;
  /** Quais cartas já foram abertas e quais estão no perfil (ADR-102). */
  getCardState(): Promise<CardState>;
  /** Marca as cartas destes jogos como abertas agora. */
  markCardsSeen(userGameIds: string[]): Promise<void>;
  /** As cartas do perfil, inteiras e na ordem (até 3 jogos zerados da própria pessoa). */
  setCardShowcase(userGameIds: string[]): Promise<void>;
}
