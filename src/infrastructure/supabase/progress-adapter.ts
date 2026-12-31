import { cardStateSchema } from '../../domain/cards/news';
import { yearGiftSchema } from '../../domain/stats/gift';
import { z } from 'zod';

import type { ProgressPort } from '../../domain/ports/progress-port';
import { ACHIEVEMENT_TIERS } from '../../domain/progress/achievements';
import type { Reward } from '../../domain/progress/rewards';
import { festivalsSchema } from '../../domain/wardrobe/festivals';
import { wardrobeSchema } from '../../domain/wardrobe/wardrobe';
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

const rewardsSchema = z.array(
  z.object({
    id: z.string(),
    key: z.string(),
    type: z.enum(['TITLE', 'AVATAR_BORDER', 'PROFILE_BANNER']),
    name: z.string(),
    asset_ref: z.string().nullable(),
    unlock_level: z.number().nullable(),
    unlock_achievement: z.string().nullable(),
    unlock_tier: z.enum(ACHIEVEMENT_TIERS).nullable(),
    edition_year: z.number().nullable().default(null),
    unlocked_at: z.string().nullable(),
    equipped: z.boolean(),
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

    async listRewards() {
      const { data } = await run(() => client.rpc('my_rewards'));
      return rewardsSchema.parse(data).map((row): Reward => ({
        id: row.id,
        key: row.key,
        type: row.type,
        name: row.name,
        assetRef: row.asset_ref,
        unlockLevel: row.unlock_level,
        unlockAchievement: row.unlock_achievement,
        unlockTier: row.unlock_tier,
        editionYear: row.edition_year,
        unlockedAt: row.unlocked_at,
        equipped: row.equipped,
      }));
    },

    async equipReward(type, rewardId) {
      await run(() =>
        client.rpc('equip_reward', {
          p_type: type,
          ...(rewardId !== null && { p_reward_id: rewardId }),
        }),
      );
    },

    async claimYearGift(year) {
      const { data } = await run(() => client.rpc('claim_year_gift', { p_year: year }));
      return yearGiftSchema.parse(data);
    },

    async getWardrobe() {
      const { data } = await run(() => client.rpc('my_wardrobe'));
      return wardrobeSchema.parse(data);
    },

    async listFestivals() {
      const { data } = await run(() => client.rpc('festival_calendar'));
      return festivalsSchema.parse(data);
    },

    async chooseQuest(rewardId) {
      await run(() => client.rpc('choose_quest', { p_reward_id: rewardId }));
    },

    async claimSkin(rewardId) {
      await run(() => client.rpc('claim_skin', { p_reward_id: rewardId }));
    },

    async claimEventPrize(eventKey, rewardId) {
      await run(() =>
        client.rpc('claim_event_prize', { p_event_key: eventKey, p_reward_id: rewardId }),
      );
    },

    async claimGift(eventKey) {
      await run(() => client.rpc('claim_gift', { p_event_key: eventKey }));
    },

    async setRoomDecor(rewardId) {
      await run(() =>
        client.rpc('set_room_decor', { ...(rewardId !== null && { p_reward_id: rewardId }) }),
      );
    },

    async setShowcase(unlockIds) {
      await run(() => client.rpc('set_showcase', { p_unlock_ids: unlockIds }));
    },

    async getCardState() {
      const { data } = await run(() => client.rpc('my_card_state'));
      return cardStateSchema.parse(data);
    },

    async markCardsSeen(userGameIds) {
      await run(() => client.rpc('mark_cards_seen', { p_user_game_ids: userGameIds }));
    },

    async setCardShowcase(userGameIds) {
      await run(() => client.rpc('set_card_showcase', { p_user_game_ids: userGameIds }));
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
