import type { ReactNode } from 'react';

import { levelProgress, type XpProgress } from '../../domain/progress/xp';
import { AvatarImage } from '../account/components/AvatarImage';
import { LevelEmblem, XpBar } from '../progress/components';
import { ProfileBanner } from './ProfileBanner';

interface ProfileHeaderProps {
  displayName: string;
  username: string;
  title?: string | null | undefined;
  banner?: string | null | undefined;
  border?: string | null | undefined;
  /** URL já autorizada da foto; sem ela, o avatar de iniciais. */
  avatarUrl: string | null | undefined;
  /** Nível e barra de XP: só no perfil do próprio dono. */
  progress?: XpProgress | null | undefined;
  /** Ações (ex.: Editar perfil, adicionar amigo), à direita no desktop. */
  actions?: ReactNode;
  /** `h1` na página do perfil. */
  titleId?: string;
}

/**
 * Cabeçalho único do perfil (Fase 13A): foto maior, nome, @, título, nível, barra de XP e
 * "faltam N XP" num só bloco, sobre o banner equipado. O texto fica sobre um degradê escuro
 * na base do banner, para manter o contraste com qualquer arte.
 */
export function ProfileHeader({
  displayName,
  username,
  title,
  banner,
  border,
  avatarUrl,
  progress,
  actions,
  titleId,
}: ProfileHeaderProps) {
  const level = progress ? levelProgress(progress) : null;
  return (
    <header className="relative overflow-hidden rounded-2xl border border-border">
      <ProfileBanner art={banner} />
      <div className="relative flex flex-col gap-5 px-5 pb-5 pt-16 sm:flex-row sm:items-end sm:px-8 sm:pt-24">
        <AvatarImage displayName={displayName} url={avatarUrl} size="xl" border={border} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 id={titleId} className="font-display text-3xl sm:text-4xl">
            {displayName}
          </h1>
          <p className="text-muted">@{username}</p>
          {title && <p className="text-sm text-accent">{title}</p>}
          {progress && level && (
            <div className="mt-3 flex max-w-lg items-center gap-4">
              <LevelEmblem level={progress.level} className="w-14" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <p className="flex items-baseline gap-2 text-sm">
                  <span className="font-display text-xl">Nível {progress.level}</span>
                  <span className="text-muted">{progress.totalXp.toLocaleString('pt-BR')} XP</span>
                </p>
                <XpBar progress={progress} className="h-2" />
                <p className="text-xs text-muted">
                  {level.needed === null
                    ? 'Você chegou ao último nível.'
                    : `Faltam ${(level.needed - level.earned).toLocaleString('pt-BR')} XP para o nível ${String(progress.level + 1)}.`}
                </p>
              </div>
            </div>
          )}
        </div>
        {actions && <div className="flex flex-wrap gap-2 sm:self-start">{actions}</div>}
      </div>
    </header>
  );
}
