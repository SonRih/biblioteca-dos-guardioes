import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { levelProgress, type XpProgress } from '../../domain/progress/xp';
import { cn } from '../../shared/cn';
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
  /** Frase do dono, logo abaixo do nome. */
  bio?: ReactNode;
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
  bio,
  titleId,
}: ProfileHeaderProps) {
  const level = progress ? levelProgress(progress) : null;
  return (
    <header className="relative isolate overflow-hidden rounded-3xl border border-border">
      <ProfileBanner art={banner} />
      {actions && (
        <div className="relative flex flex-wrap justify-end gap-2 p-4 sm:p-6">{actions}</div>
      )}
      <div
        className={cn(
          'relative flex flex-col gap-5 px-5 pb-6 sm:flex-row sm:items-end sm:gap-7 sm:px-8 sm:pb-8',
          actions ? 'pt-28 sm:pt-32 3xl:pt-44' : 'pt-44 sm:pt-52',
        )}
      >
        <div className="w-fit shrink-0 rounded-full bg-background">
          <AvatarImage displayName={displayName} url={avatarUrl} size="xl" border={border} />
        </div>
        <div className="flex min-w-0 max-w-2xl flex-1 flex-col gap-1">
          {title && <p className="font-display text-lg text-gold">{title}</p>}
          <h1 id={titleId} className="font-display text-4xl leading-none text-balance sm:text-6xl">
            {displayName}
          </h1>
          <p className="mt-1 text-text/75">@{username}</p>
          {bio && <div className="mt-2 max-w-prose">{bio}</div>}
        </div>
        {progress && level && (
          <div className="flex items-center gap-4 rounded-2xl bg-background/70 p-4 backdrop-blur-sm sm:ml-auto sm:w-80 sm:shrink-0">
            <LevelEmblem level={progress.level} className="w-16" />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-display text-xl">Nível {progress.level}</span>
                <span className="text-text/75">{progress.totalXp.toLocaleString('pt-BR')} XP</span>
              </p>
              <XpBar progress={progress} className="h-2" />
              <p className="text-xs text-text/75">
                {level.needed === null
                  ? 'Você chegou ao último nível.'
                  : `Faltam ${(level.needed - level.earned).toLocaleString('pt-BR')} XP para o nível ${String(progress.level + 1)}.`}
              </p>
              <Link to="/progresso" className="text-sm text-accent hover:underline">
                Ver histórico de XP
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
