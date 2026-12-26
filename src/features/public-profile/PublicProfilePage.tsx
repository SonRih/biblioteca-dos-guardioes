import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { usernameSchema } from '../../domain/auth/schemas';
import type { ProfileViewer, PublicProfile, PublicProfileState } from '../../domain/profile/types';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useSessionState } from '../auth/session-context';
import { ProfileCards } from '../cards/ProfileCards';
import { useDependencies } from '../core/dependencies-context';
import { ProfileHeader } from '../profile/ProfileHeader';
import { FriendshipButton } from '../friends/FriendshipButton';
import { SiteLayout } from '../landing/SiteLayout';
import { usePublicProfileState } from './use-profile-state';
import { PublicHallSection } from './PublicHallSection';
import { PublicLibrarySection } from './PublicLibrarySection';
import { PublicShowcaseSection } from './PublicShowcaseSection';
import { PublicStatsSection } from './PublicStatsSection';
import { PublicWishlistSection } from './PublicWishlistSection';

export const PUBLIC_PROFILE_PREVIEW_PARAM = 'como';

/** Leitores simuláveis na pré-visualização do dono (ADR-068). */
const PREVIEWS = {
  visitante: { viewer: 'anonymous', label: 'Visitante (sem conta)', who: 'um visitante sem conta' },
  amigo: { viewer: 'friend', label: 'Amigo', who: 'um amigo' },
} as const satisfies Record<string, { viewer: ProfileViewer; label: string; who: string }>;
type PreviewKey = keyof typeof PREVIEWS;

function isPreviewKey(value: string | null): value is PreviewKey {
  return value === 'visitante' || value === 'amigo';
}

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
function FutureSections({
  withStats,
  withMedals,
  name,
  state,
}: {
  withStats: boolean;
  withMedals: boolean;
  name: string;
  state: PublicProfileState | null | undefined;
}) {
  const items = [
    ...(withStats
      ? []
      : [
          {
            title: 'Estatísticas',
            text:
              state && !state.statsOpen
                ? `As estatísticas de ${name} são privadas.`
                : 'Nada para mostrar aqui ainda.',
          },
        ]),
    ...(withMedals
      ? []
      : [
          {
            title: 'Medalhas',
            text:
              state && !state.medalsOpen
                ? `As medalhas de ${name} são privadas.`
                : `${name} ainda não escolheu medalhas para a vitrine.`,
          },
        ]),
  ];
  if (items.length === 0) {
    return null;
  }
  return (
    <ul aria-label="Outras seções" className="grid gap-3 sm:grid-cols-2">
      {items.map(({ title, text }) => (
        <li key={title} className="rounded-lg border border-dashed border-border px-4 py-3">
          <h2 className="text-sm font-medium text-muted">{title}</h2>
          <p className="mt-1 text-xs text-muted/80">{text}</p>
        </li>
      ))}
    </ul>
  );
}

/** Faixa fixa da pré-visualização: diz quem está sendo simulado e deixa trocar de leitor. */
function PreviewBanner({ active, username }: { active: PreviewKey; username: string }) {
  return (
    <div
      role="status"
      aria-label="Pré-visualização"
      className="sticky top-0 z-30 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-accent/50 bg-background/95 px-4 py-3 text-sm shadow backdrop-blur"
    >
      <p>
        <strong>Pré-visualização:</strong> é assim que {PREVIEWS[active].who} vê seu perfil.
      </p>
      <nav aria-label="Ver como" className="flex flex-wrap items-center gap-2">
        <span className="text-muted">Ver como:</span>
        {(Object.keys(PREVIEWS) as PreviewKey[]).map((key) => (
          <Link
            key={key}
            to={`/u/${username}?${PUBLIC_PROFILE_PREVIEW_PARAM}=${key}`}
            replace
            aria-current={key === active ? 'true' : undefined}
            className={
              key === active
                ? 'rounded-full border border-accent bg-accent/15 px-3 py-1 text-accent'
                : 'rounded-full border border-border-strong px-3 py-1 hover:border-accent/60'
            }
          >
            {PREVIEWS[key].label}
          </Link>
        ))}
      </nav>
      <Link to="/perfil" className="text-accent underline-offset-4 hover:underline">
        Voltar ao meu perfil
      </Link>
    </div>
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
  const previewParam = searchParams.get(PUBLIC_PROFILE_PREVIEW_PARAM);
  const previewKey = isPreviewKey(previewParam) ? previewParam : null;
  const preview = previewKey !== null;
  const viewer: ProfileViewer = previewKey ? PREVIEWS[previewKey].viewer : 'session';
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
  const sectionState = usePublicProfileState(profile.data?.id ?? '', viewer);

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
        {previewKey && <PreviewBanner active={previewKey} username={params.username ?? ''} />}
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
              {previewKey === 'visitante'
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
                  <FutureSections
                    withStats={hasStats}
                    withMedals={medals.length > 0}
                    name={profile.data.displayName}
                    state={sectionState.data}
                  />
                )
              }
            </PublicStatsSection>
            <ProfileCards userId={profile.data.id} viewer={viewer} />
            <PublicShowcaseSection medals={medals} />
            <PublicLibrarySection
              userId={profile.data.id}
              viewer={viewer}
              name={profile.data.displayName}
            />
            <PublicHallSection
              userId={profile.data.id}
              viewer={viewer}
              name={profile.data.displayName}
            />
            <PublicWishlistSection
              userId={profile.data.id}
              viewer={viewer}
              name={profile.data.displayName}
            />
          </>
        )}
      </div>
    </SiteLayout>
  );
}
