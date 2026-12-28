import type { StatsQuery } from '../stats/filters';
import type { Retrospective } from '../stats/retrospective';
import type { Franchise, FranchiseGame, FranchiseGameRef } from '../stats/franchises';
import type {
  BacklogStats,
  CompletionStats,
  CompletionGameGroup,
  CompletionGames,
  CompletionPlatformDetail,
  CompletionPlatforms,
  CompletionYears,
  Dimension,
  GameTotals,
  Distribution,
  Heatmap,
  Measure,
  Milestones,
  Overview,
  PlaytimeStats,
  Ranking,
  RankingKind,
  YearRecap,
} from '../stats/types';

/**
 * Estatísticas (doc 18 §6, ADR-043): agregados derivados, calculados no banco
 * (RPCs SECURITY INVOKER). `userId` nulo = o próprio usuário; de outra pessoa,
 * só se a seção "estatísticas" dela for visível, e só sobre o visível.
 * Falhas são `LibraryFailure` (`forbidden` = estatísticas não disponíveis).
 */
export interface StatsPort {
  overview(query: StatsQuery, userId?: string): Promise<Overview>;
  playtime(
    query: StatsQuery,
    bucket: PlaytimeStats['bucket'],
    userId?: string,
  ): Promise<PlaytimeStats>;
  completions(
    query: StatsQuery,
    bucket: CompletionStats['bucket'],
    userId?: string,
  ): Promise<CompletionStats>;
  completionPlatforms(
    query: StatsQuery,
    detail: CompletionPlatformDetail,
    userId?: string,
  ): Promise<CompletionPlatforms>;
  /** Anos lado a lado (14.3D): a vida toda, ano a ano, com os filtros (sem período). */
  completionYears(query: StatsQuery, userId?: string): Promise<CompletionYears>;
  /** A lista de jogos por trás de um número das conclusões (14.2C). */
  completionGames(
    query: StatsQuery,
    group: CompletionGameGroup,
    key: string | null,
    userId?: string,
  ): Promise<CompletionGames>;
  distribution(
    query: StatsQuery,
    dimension: Dimension,
    measure: Measure,
    primaryGenreOnly?: boolean,
  ): Promise<Distribution>;
  rankings(query: StatsQuery, kind: RankingKind, limit?: number): Promise<Ranking>;
  gameTotals(query: StatsQuery, limit?: number, userId?: string): Promise<GameTotals>;
  backlog(query: StatsQuery): Promise<BacklogStats>;
  heatmap(year: number, includeImports: boolean, userId?: string): Promise<Heatmap>;
  milestones(): Promise<Milestones>;
  yearRecap(year: number, userId?: string): Promise<YearRecap>;
  /** Retrospectiva do ano (ADR-087): só do próprio usuário, com as capturas já assinadas. */
  retrospective(year: number): Promise<Retrospective>;
  /** Franquias de que o usuário tem algum jogo (ADR-088). */
  franchises(): Promise<Franchise[]>;
  /** Os jogos de uma franquia, com detalhes, mesmo os que o usuário não tem (ADR-110). */
  franchiseGames(franchiseId: string): Promise<FranchiseGame[]>;
  /** Tira (`inside` falso) ou põe um jogo na franquia, só para quem pede (ADR-113). */
  setFranchiseGame(franchiseId: string, game: FranchiseGameRef, inside: boolean): Promise<void>;
  /** Desfaz todos os ajustes: volta ao que o IGDB diz. */
  resetFranchise(franchiseId: string): Promise<void>;
}
