import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { usernameSchema } from '../../domain/auth/schemas';
import type { ProfileViewer, PublicProfile } from '../../domain/profile/types';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useSessionState } from '../auth/session-context';
import { useDependencies } from '../core/dependencies-context';
import { ProfileHeader } from '../profile/ProfileHeader';
import { FriendshipButton } from '../friends/FriendshipButton';
import { SiteLayout } from '../landing/SiteLayout';
import { PublicHallSection } from './PublicHallSection';
import { PublicLibrarySection } from './PublicLibrarySection';
import { PublicShowcaseSection } from './PublicShowcaseSection';
import { PublicStatsSection } from './PublicStatsSection';
import { PublicWishlistSection } from './PublicWishlistSection';

export const PUBLIC_PROFILE_PREVIEW_PARAM = 'como';

function ProfileCard({
  profile,
  viewer,
  canBefriend,
}: {
  profile: PublicProfile;
  viewer: ProfileViewer;
  /** Logado, olhando o perfil de outra pessoa, fora da pré-visualização. */
  canBefriend: boolean;
}) {
  const { publicProfile } = useDependencies();
  const avatar = useQuery({
    queryKey: ['public-avatar', viewer, profile.avatarPath],
    queryFn: () => publicProfile.getAvatarUrl(profile.avatarPath ?? '', viewer),
    enabled: Boolean(profile.avatarPath),
    staleTime: 45 * 60 * 1000,
  });

  return (
    <div className="flex flex-col gap-6">
      <ProfileHeader
        displayName={profile.displayName}
        username={profile.username}
        title={profile.title}
        banner={profile.banner}
        border={profile.border}
        avatarUrl={avatar.data}
        actions={
          canBefriend ? (
            <FriendshipButton
              userId={profile.id}
              username={profile.username}
              displayName={profile.displayName}
            />
          ) : undefined
        }
      />
      <Card className="flex flex-col gap-6">
        {profile.bio.visible ? (
          <section aria-label="Bio">
            {profile.bio.text ? (
              <p className="whitespace-pre-line">{profile.bio.text}</p>
            ) : (
              <p className="text-muted">Ainda sem bio.</p>
            )}
          </section>
        ) : (
          <p
            role="note"
            className="rounded-md border border-border bg-surface-raised px-4 py-3 text-muted"
          >
            Este perfil é privado.
          </p>
        )}
      </Card>
    </div>
  );
}

/** Seções sem nada visível: espaço reservado discreto, sem promessa. */
function FutureSections({ withStats, withMedals }: { withStats: boolean; withMedals: boolean }) {
  const titles = [...(withStats ? [] : ['Estatísticas']), ...(withMedals ? [] : ['Medalhas'])];
  if (titles.length === 0) {
    return null;
  }
  return (
    <ul aria-label="Outras seções" className="grid gap-3 sm:grid-cols-2">
      {titles.map((title) => (
        <li key={title} className="rounded-lg border border-dashed border-border px-4 py-3">
          <h2 className="text-sm font-medium text-muted">{title}</h2>
          <p className="mt-1 text-xs text-muted/80">Nada para mostrar aqui ainda.</p>
        </li>
      ))}
    </ul>
  );
}

/**
 * Perfil público `/u/:username` (ADR-018). Mostra só o que a RLS devolver para
 * quem olha. `?como=visitante` (pré-visualização) consulta sem sessão, como um
 * visitante anônimo.
 */
export function PublicProfilePage() {
  const { publicProfile } = useDependencies();
  const session = useSessionState();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const preview = searchParams.get(PUBLIC_PROFILE_PREVIEW_PARAM) === 'visitante';
  const viewer: ProfileViewer = preview ? 'anonymous' : 'session';
  const parsed = usernameSchema.safeParse(params.username ?? '');
  const username = parsed.success ? parsed.data : null;

  const profile = useQuery({
    queryKey: ['public-profile', viewer, username, session.status],
    queryFn: () => publicProfile.getProfile(username ?? '', viewer),
    enabled: username !== null && session.status !== 'loading',
  });

  const showcase = useQuery({
    queryKey: ['public-showcase', viewer, profile.data?.id],
    queryFn: () => publicProfile.getShowcase(profile.data?.id ?? '', viewer),
    enabled: Boolean(profile.data),
    staleTime: 5 * 60 * 1000,
  });
  const medals = showcase.data ?? [];

  const isOwner =
    !preview && session.status === 'authenticated' && profile.data?.id === session.session.userId;

  useEffect(() => {
    if (profile.data) {
      document.title = `${profile.data.displayName} (@${profile.data.username}) — Biblioteca dos Guardiões`;
    }
  }, [profile.data]);

  return (
    <SiteLayout>
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        {preview && (
          <p
            role="status"
            className="rounded-md border border-accent/50 bg-accent/10 px-4 py-3 text-sm"
          >
            <strong>Pré-visualização:</strong> é assim que um visitante sem conta vê este perfil.{' '}
            <Link to="/perfil" className="text-accent underline-offset-4 hover:underline">
              Voltar ao meu perfil
            </Link>
          </p>
        )}
        {isOwner && (
          <p className="text-sm text-muted">
            Este é o seu perfil, como você o vê.{' '}
            <Link to="/perfil" className="text-accent underline-offset-4 hover:underline">
              Voltar ao meu perfil
            </Link>{' '}
            ·{' '}
            <Link
              to="/configuracoes/perfil"
              className="text-accent underline-offset-4 hover:underline"
            >
              Editar perfil
            </Link>
          </p>
        )}

        {(username === null || (profile.isSuccess && profile.data === null)) && (
          <section
            aria-labelledby="titulo-perfil-ausente"
            className="flex flex-col items-center gap-3 py-12 text-center"
          >
            <h1 id="titulo-perfil-ausente" className="font-display text-3xl">
              Perfil não disponível
            </h1>
            <p className="text-muted">
              {preview
                ? 'Visitantes sem conta não veem este perfil: ele não está público.'
                : 'Esse perfil não existe ou não está visível para você.'}
            </p>
          </section>
        )}
        {username !== null && profile.isPending && (
          <Card aria-busy="true">
            <p className="sr-only">Carregando perfil</p>
            <div className="flex items-center gap-4">
              <Skeleton className="size-24 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
          </Card>
        )}
        {profile.isError && (
          <FormError message="Não foi possível carregar este perfil. Tente de novo em instantes." />
        )}
        {profile.data && (
          <>
            <ProfileCard
              profile={profile.data}
              viewer={viewer}
              canBefriend={!preview && session.status === 'authenticated' && !isOwner}
            />
            <PublicStatsSection userId={profile.data.id} viewer={viewer}>
              {(hasStats) =>
                profile.data?.bio.visible && (
                  <FutureSections withStats={hasStats} withMedals={medals.length > 0} />
                )
              }
            </PublicStatsSection>
            <PublicShowcaseSection medals={medals} />
            <PublicLibrarySection userId={profile.data.id} viewer={viewer} />
            <PublicHallSection userId={profile.data.id} viewer={viewer} />
            <PublicWishlistSection userId={profile.data.id} viewer={viewer} />
          </>
        )}
      </div>
    </SiteLayout>
  );
}
