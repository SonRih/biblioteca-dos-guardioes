import { ACHIEVEMENT_TIERS, type AchievementTier } from './achievements';

/**
 * Recompensas (ADR-054): títulos e bordas próprios, desbloqueados por nível ou
 * por tier de medalha. Equipar e montar a vitrine só pelas RPCs do banco.
 */
export type RewardType = 'TITLE' | 'AVATAR_BORDER' | 'PROFILE_BANNER';

/** Bordas próprias (CSS na paleta do produto); `asset_ref` do banco. */
export const AVATAR_BORDERS = [
  'border-graphite',
  'border-bronze',
  'border-silver',
  'border-gold',
  'border-amber',
  'border-squad',
  'border-retro-2026',
  'border-2026-explorador',
  'border-2026-especialista',
  'border-2026-conquistador',
  'border-2026-companheiro',
  'border-2026-guardiao',
  'border-cabra',
  'border-natal',
  'border-brinquedos',
] as const;
export type AvatarBorder = (typeof AVATAR_BORDERS)[number];

export function isAvatarBorder(value: string | null | undefined): value is AvatarBorder {
  return AVATAR_BORDERS.includes(value as AvatarBorder);
}

/** Banners do perfil (Fase 13A): arte própria em SVG/CSS na paleta do projeto; `asset_ref` do banco. */
export const PROFILE_BANNERS = [
  'banner-graphite',
  'banner-ember',
  'banner-library',
  'banner-constellation',
  'banner-gold',
  'banner-aurora',
  'banner-retro-2026',
  'banner-2026-explorador',
  'banner-2026-especialista',
  'banner-2026-conquistador',
  'banner-2026-companheiro',
  'banner-2026-guardiao',
  'banner-cabra',
  'banner-natal',
  'banner-carnaval',
  'banner-pascoa',
  'banner-arraial',
  'banner-folclore',
  'banner-brinquedos',
  'banner-halloween',
  // A chegada dos Guardiões, no convite de boas-vindas (ADR-125): ainda não é prêmio.
  'banner-chegada',
] as const;
export type ProfileBannerArt = (typeof PROFILE_BANNERS)[number];

export function isProfileBanner(value: string | null | undefined): value is ProfileBannerArt {
  return PROFILE_BANNERS.includes(value as ProfileBannerArt);
}

export interface Reward {
  id: string;
  key: string;
  type: RewardType;
  name: string;
  assetRef: string | null;
  unlockLevel: number | null;
  /** Nome da medalha que desbloqueia (quando a regra é por tier). */
  unlockAchievement: string | null;
  unlockTier: AchievementTier | null;
  /** Presente da Retrospectiva daquele ano (ADR-087); só aparece para quem ganhou. */
  editionYear: number | null;
  unlockedAt: string | null;
  equipped: boolean;
}

/** Medalha na vitrine de um perfil, como a RLS devolveu para quem olha. */
export interface ShowcaseMedal {
  unlockId: string;
  key: string;
  name: string;
  icon: string;
  tier: AchievementTier;
  /** Texto do tier já com o limiar ("Zerou 1 jogo em co-op"). */
  description: string;
  unlockedAt: string;
}

/**
 * Vitrine sem tier repetido (Fase 9A): uma medalha por chave, com o maior tier
 * guardado, na posição da primeira vez em que ela aparece.
 */
export function bestShowcaseMedals(medals: ShowcaseMedal[]): ShowcaseMedal[] {
  const rank = (tier: AchievementTier) => ACHIEVEMENT_TIERS.indexOf(tier);
  const best = new Map<string, ShowcaseMedal>();
  for (const medal of medals) {
    const seen = best.get(medal.key);
    if (!seen || rank(medal.tier) > rank(seen.tier)) {
      best.set(medal.key, medal);
    }
  }
  return [...new Set(medals.map((medal) => medal.key))].flatMap((key) => {
    const medal = best.get(key);
    return medal ? [medal] : [];
  });
}

/** Até 6 medalhas na vitrine (ADR-054 §5). */
export const SHOWCASE_MAX = 6;
