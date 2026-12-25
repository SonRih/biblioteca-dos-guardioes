import type { ReactNode } from 'react';
import { Link } from 'react-router';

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
  /** Frase do dono, logo abaixo do nome. */
  bio?: ReactNode;
  /** `h1` na página do perfil. */
  titleId?: string;
}

/**
 * Cabeçalho único do perfil (Fase 13A; mais baixo em 25/12): foto, título, nome, @, frase, nível e
 * barra de XP à esquerda; a arte do banner livre à direita. O texto fica sobre um degradê escuro,
 * para manter o contraste com qualquer arte.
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
        <div className="absolute top-4 right-4 z-10 flex flex-wrap justify-end gap-2 sm:top-5 sm:right-5">
          {actions}
        </div>
      )}
      <div className="relative flex flex-col gap-4 px-5 pt-28 pb-5 sm:min-h-64 sm:flex-row sm:items-center sm:gap-7 sm:px-8 sm:py-7">
        <div className="w-fit shrink-0 rounded-full bg-background">
          <AvatarImage displayName={displayName} url={avatarUrl} size="xl" border={border} />
        </div>
        <div className="flex min-w-0 max-w-md flex-1 flex-col 3xl:max-w-xl">
          {title && <p className="font-display text-gold">{title}</p>}
          <h1 id={titleId} className="font-display text-3xl leading-tight text-balance sm:text-5xl">
            {displayName}
          </h1>
          <p className="text-text/75">@{username}</p>
          {bio && <div className="mt-2 text-sm sm:text-base">{bio}</div>}
          {progress && level && (
            <div className="mt-3 flex items-center gap-3">
              <LevelEmblem level={progress.level} className="w-10" />
              <div className="flex min-w-0 max-w-sm flex-1 flex-col gap-1">
                <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className="font-display text-base">Nível {progress.level}</span>
                  <span className="text-text/75">
                    {progress.totalXp.toLocaleString('pt-BR')} XP
                  </span>
                  <Link to="/progresso" className="ml-auto text-accent hover:underline tap">
                    Ver histórico de XP
                  </Link>
                </p>
                <XpBar progress={progress} className="h-2" />
                <p className="text-xs text-text/75">
                  {level.needed === null
                    ? 'Você chegou ao último nível.'
                    : `Faltam ${(level.needed - level.earned).toLocaleString('pt-BR')} XP para o nível ${String(progress.level + 1)}.`}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
