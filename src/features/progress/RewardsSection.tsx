import { useState } from 'react';
import { Link } from 'react-router';

import {
  currentTier,
  describeTier,
  TIER_LABELS,
  type Achievement,
} from '../../domain/progress/achievements';
import { SHOWCASE_MAX, type Reward, type RewardType } from '../../domain/progress/rewards';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Field } from '../../shared/ui/Field';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import { MedalIcon } from './MedalIcon';
import {
  useAchievements,
  useEquipReward,
  useMyShowcase,
  useRewards,
  useSetShowcase,
} from './use-progress';

const TYPE_LABELS: Record<RewardType, { field: string; none: string }> = {
  TITLE: { field: 'Título', none: 'Sem título' },
  AVATAR_BORDER: { field: 'Borda da foto', none: 'Sem borda' },
};

function unlockRule(reward: Reward): string {
  if (reward.unlockLevel !== null) {
    return `nível ${String(reward.unlockLevel)}`;
  }
  return `${reward.unlockAchievement ?? 'medalha'} ${reward.unlockTier ? TIER_LABELS[reward.unlockTier] : ''}`.trim();
}

function RewardPicker({ type, rewards }: { type: RewardType; rewards: Reward[] }) {
  const equip = useEquipReward();
  const options = rewards.filter((reward) => reward.type === type);
  const unlocked = options.filter((reward) => reward.unlockedAt !== null);
  const locked = options.filter((reward) => reward.unlockedAt === null);
  const equipped = options.find((reward) => reward.equipped);
  return (
    <Field
      label={TYPE_LABELS[type].field}
      hint={
        locked[0] ? `Próximo: ${locked[0].name} (${unlockRule(locked[0])}).` : 'Você já tem todos.'
      }
    >
      {(control) => (
        <Select
          {...control}
          value={equipped?.id ?? ''}
          disabled={equip.isPending}
          onChange={(event) => {
            equip.mutate({ type, rewardId: event.target.value || null });
          }}
        >
          <option value="">{TYPE_LABELS[type].none}</option>
          {unlocked.map((reward) => (
            <option key={reward.id} value={reward.id}>
              {reward.name}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

/** Desbloqueios de medalha que podem ir para a vitrine (o maior tier de cada uma vem primeiro). */
function showcaseOptions(achievements: Achievement[]) {
  return achievements.flatMap((achievement) =>
    achievement.tiers
      .filter((tier) => tier.unlockId !== null)
      .reverse()
      .map((tier) => ({
        unlockId: tier.unlockId ?? '',
        label: `${achievement.name} ${TIER_LABELS[tier.tier]}`,
        description: describeTier(achievement.description, tier.threshold),
        icon: achievement.icon,
        tier: tier.tier,
      })),
  );
}

function ShowcasePicker({
  achievements,
  initial,
}: {
  achievements: Achievement[];
  initial: string[];
}) {
  const save = useSetShowcase();
  const [selected, setSelected] = useState(initial);
  const options = showcaseOptions(achievements);
  const full = selected.length >= SHOWCASE_MAX;

  if (options.length === 0) {
    return (
      <p className="text-sm text-muted">
        A vitrine mostra suas medalhas. Ainda não há nenhuma:{' '}
        <Link to="/medalhas" className="text-accent hover:underline">
          veja como conseguir a primeira
        </Link>
        .
      </p>
    );
  }
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium">Vitrine</legend>
      <p className="text-xs text-muted">
        Até {SHOWCASE_MAX} medalhas, na ordem em que você marcar. Quem vê: a configuração
        &quot;Medalhas&quot; da privacidade.
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const checked = selected.includes(option.unlockId);
          return (
            <li key={option.unlockId}>
              <label className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && full}
                  onChange={() => {
                    setSelected(
                      checked
                        ? selected.filter((id) => id !== option.unlockId)
                        : [...selected, option.unlockId],
                    );
                  }}
                />
                <MedalIcon icon={option.icon} tier={option.tier} size={32} />
                <span className="flex flex-col">
                  {option.label}
                  <span className="text-xs text-muted">{option.description}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <Button
        className="self-start"
        loading={save.isPending}
        onClick={() => {
          save.mutate(selected);
        }}
      >
        Salvar vitrine
      </Button>
    </fieldset>
  );
}

/**
 * Título, borda e vitrine (Fase 8C, ADR-054). Só o desbloqueado aparece para
 * escolher; o banco valida de novo ao equipar.
 */
export function RewardsSection() {
  const rewards = useRewards();
  const achievements = useAchievements();
  const showcase = useMyShowcase();

  return (
    <Card aria-labelledby="titulo-recompensas" role="region">
      <h2 id="titulo-recompensas" className="mb-4 font-display text-xl">
        Título, borda e vitrine
      </h2>
      {rewards.isPending || achievements.isPending || showcase.isPending ? (
        <Skeleton className="h-32" />
      ) : rewards.isError || achievements.isError || showcase.isError ? (
        <p className="text-muted">Não foi possível carregar suas recompensas.</p>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <RewardPicker type="TITLE" rewards={rewards.data} />
            <RewardPicker type="AVATAR_BORDER" rewards={rewards.data} />
          </div>
          <ShowcasePicker
            achievements={achievements.data.filter((item) => currentTier(item) !== null)}
            initial={showcase.data.map((medal) => medal.unlockId)}
          />
        </div>
      )}
    </Card>
  );
}
