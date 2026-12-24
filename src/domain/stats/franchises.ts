import { z } from 'zod';

/**
 * Franquias (Fase 15.2, ADR-088): vêm do IGDB; o que o usuário tem e zerou é derivado da
 * biblioteca dele no banco (my_franchises).
 */
export const franchiseSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['FRANCHISE', 'COLLECTION']),
  publishers: z.array(z.string()),
  members: z.array(
    z.object({
      igdb_game_id: z.string().nullable(),
      title: z.string(),
      release_year: z.number().int().nullable(),
      cover_url: z.string().nullable(),
      user_game_id: z.string().nullable(),
      status: z.string().nullable(),
      completed: z.boolean(),
    }),
  ),
});
export const franchisesSchema = z.array(franchiseSchema);
export type Franchise = z.infer<typeof franchiseSchema>;

export interface FranchiseProgress {
  total: number;
  owned: number;
  completed: number;
  /** Zerados sobre o total de jogos da franquia (0–100). */
  percent: number;
}

export function franchiseProgress(franchise: Franchise): FranchiseProgress {
  const total = franchise.members.length;
  const owned = franchise.members.filter((member) => member.user_game_id !== null).length;
  const completed = franchise.members.filter((member) => member.completed).length;
  return {
    total,
    owned,
    completed,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

/** Ordem alfabética, sem acento nem caixa (pedido do dono). */
export function sortFranchises(items: Franchise[]): Franchise[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
}
