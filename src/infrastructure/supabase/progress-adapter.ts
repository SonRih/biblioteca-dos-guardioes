import { z } from 'zod';

import type { ProgressPort } from '../../domain/ports/progress-port';
import { ACHIEVEMENT_TIERS } from '../../domain/progress/achievements';
import { XP_HISTORY_PAGE, type XpEventKind } from '../../domain/progress/xp';
import type { AppSupabaseClient } from './client';
import { run } from './library-adapter';

const achievementsSchema = z.array(
  z.object({
    key: z.string(),
    category: z.string(),
    name: z.string(),
    description: z.string(),
    icon: z.string(),
    value: z.number(),
    tiers: z.array(
      z.object({
        tier: z.enum(ACHIEVEMENT_TIERS),
        threshold: z.number(),
        unlocked_at: z.string().nullable(),
        unlock_id: z.string().nullable(),
      }),
    ),
  }),
);

const progressSchema = z.object({
  total_xp: z.number(),
  level: z.number(),
  level_xp: z.number(),
  next_level_xp: z.number().nullable(),
});

/** XP e nível do próprio usuário pelas RPCs `xp_progress` e `xp_history` (ADR-050). */
export function createSupabaseProgressAdapter(client: AppSupabaseClient): ProgressPort {
  return {
    async getProgress() {
      const { data } = await run(() => client.rpc('xp_progress'));
      const parsed = progressSchema.parse(data);
      return {
        totalXp: parsed.total_xp,
        level: parsed.level,
        levelXp: parsed.level_xp,
        nextLevelXp: parsed.next_level_xp,
      };
    },

    async listAchievements() {
      const { data } = await run(() => client.rpc('my_achievements'));
      return achievementsSchema.parse(data).map((row) => ({
        key: row.key,
        category: row.category,
        name: row.name,
        description: row.description,
        icon: row.icon,
        value: row.value,
        tiers: row.tiers.map((tier) => ({
          tier: tier.tier,
          threshold: tier.threshold,
          unlockedAt: tier.unlocked_at,
          unlockId: tier.unlock_id,
        })),
      }));
    },

    async listHistory(before) {
      const { data } = await run(() =>
        client.rpc('xp_history', {
          p_limit: XP_HISTORY_PAGE,
          ...(before !== undefined && { p_before: before }),
        }),
      );
      return (data ?? []).map((row) => ({
        id: row.id,
        ruleKey: row.rule_key,
        description: row.description,
        kind: row.kind as XpEventKind,
        amount: row.amount,
        sourceType: row.source_type,
        // Nulos de verdade (o tipo gerado de RETURNS TABLE não marca nulidade).
        userGameId: row.user_game_id,
        label: row.label,
        createdAt: row.created_at,
      }));
    },
  };
}
