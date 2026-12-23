import { Link } from 'react-router';

import type { Account, Visibility } from '../../domain/account/types';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useAccount, useAvatarUrl } from '../account/account-queries';
import { accountErrorMessage } from '../account/messages';
import { PreviewAsLinks } from './PreviewAsLinks';
import { PublicHallSection } from '../public-profile/PublicHallSection';
import { PublicShowcaseSection } from '../public-profile/PublicShowcaseSection';
import { PublicStatsSection } from '../public-profile/PublicStatsSection';
import { useMyShowcase, useXpProgress } from '../progress/use-progress';
import { ProfileHeader } from './ProfileHeader';

const LABELS: Record<Visibility, string> = {
  PRIVATE: 'Só eu',
  FRIENDS: 'Amigos',
  PUBLIC: 'Público',
};

/** Selo "quem vê" de um item do perfil (visão do dono: ele vê tudo; o selo diz quem mais vê). */
export function VisibilityBadge({ label, visibility }: { label: string; visibility: Visibility }) {
  return (
    <span
      data-visibility={visibility}
      className="inline-flex items-center gap-1 rounded-full border border-border-strong px-2 py-0.5 text-xs text-muted"
    >
      {label} · {LABELS[visibility]}
    </span>
  );
}

/** O que cada seção do perfil mostra a quem não é o dono, e por qual configuração. */
function VisibilityRow({ account }: { account: Account }) {
  const { settings } = account;
  const items: { label: string; visibility: Visibility }[] = [
    { label: 'Perfil e bio', visibility: settings.profileVisibility },
    { label: 'Biblioteca e Zerados', visibility: settings.libraryVisibility },
    { label: 'Estatísticas', visibility: settings.statsVisibility },
    { label: 'Medalhas, vitrine e banner', visibility: settings.achievementsVisibility },
  ];
  return (
    <section aria-label="Quem vê cada parte do perfil" className="flex flex-col gap-2">
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.label}>
            <VisibilityBadge label={item.label} visibility={item.visibility} />
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">
        Você vê tudo o que é seu. Os selos mostram quem mais vê cada parte.{' '}
        <Link to="/configuracoes/privacidade" className="text-accent hover:underline">
          Mudar a privacidade
        </Link>
      </p>
    </section>
  );
}

function OwnerShowcase({ visibility }: { visibility: Visibility }) {
  const showcase = useMyShowcase();
  const medals = showcase.data ?? [];
  return (
    <div className="flex flex-col gap-3">
      {medals.length > 0 ? (
        <>
          <PublicShowcaseSection medals={medals} />
          <div>
            <VisibilityBadge label="Vitrine" visibility={visibility} />
          </div>
        </>
      ) : (
        <Card>
          <h2 className="font-display text-xl">Vitrine</h2>
          <p className="mt-1 text-sm text-muted">
            Sua vitrine está vazia. Escolha até 6 medalhas em{' '}
            <Link to="/configuracoes/perfil" className="text-accent hover:underline">
              Configurações → Perfil
            </Link>
            .
          </p>
        </Card>
      )}
      <Link to="/medalhas" className="self-start text-sm text-accent hover:underline">
        Ver todas as medalhas
      </Link>
    </div>
  );
}

/**
 * Perfil do dono (Fase 13A): a página do perfil como ela é, com o cabeçalho único (banner,
 * foto, nome, @, título, nível, XP), vitrine, medalhas, Zerados recentes e os números
 * principais. O dono vê tudo o que é dele; os selos dizem quem mais vê. Editar fica em
 * Configurações → Perfil.
 */
export function ProfilePage() {
  const account = useAccount();
  const progress = useXpProgress();
  const avatar = useAvatarUrl(account.data?.profile.avatarPath ?? null);

  return (
    <section aria-labelledby="titulo-perfil" className="flex flex-col gap-6">
      {account.isPending && (
        <div aria-busy="true">
          <p className="sr-only">Carregando seu perfil</p>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      )}
      {account.isError && <FormError message={accountErrorMessage(account.error)} />}
      {account.data && (
        <>
          <ProfileHeader
            titleId="titulo-perfil"
            displayName={account.data.profile.displayName}
            username={account.data.profile.username}
            title={account.data.profile.title}
            banner={account.data.profile.banner}
            border={account.data.profile.border}
            avatarUrl={account.data.profile.avatarPath ? avatar.data : null}
            progress={progress.data}
            actions={
              <>
                <Link
                  to="/configuracoes/perfil"
                  className="inline-flex h-10 items-center rounded-md bg-accent px-4 text-sm font-medium text-on-accent hover:bg-accent-hover"
                >
                  Editar perfil
                </Link>
                <PreviewAsLinks username={account.data.profile.username} />
              </>
            }
          />
          {/* Duas colunas em telas largas (23/12): quem você é à esquerda, a jornada à direita. */}
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div className="flex min-w-0 flex-col gap-6">
              <Card className="flex flex-col gap-3">
                <h2 className="font-display text-xl">Bio</h2>
                {account.data.profile.bio ? (
                  <p className="whitespace-pre-line">{account.data.profile.bio}</p>
                ) : (
                  <p className="text-muted">
                    Você ainda não escreveu uma bio.{' '}
                    <Link to="/configuracoes/perfil" className="text-accent hover:underline">
                      Escrever agora
                    </Link>
                  </p>
                )}
                <nav
                  aria-label="Atalhos do perfil"
                  className="flex flex-wrap gap-4 border-t border-border pt-3 text-sm"
                >
                  <Link to="/progresso" className="text-accent hover:underline">
                    Ver histórico de XP
                  </Link>
                  <Link to="/medalhas" className="text-accent hover:underline">
                    Medalhas
                  </Link>
                </nav>
              </Card>
              <OwnerShowcase visibility={account.data.settings.achievementsVisibility} />
              <VisibilityRow account={account.data} />
            </div>
            <div className="flex min-w-0 flex-col gap-6">
              <PublicStatsSection userId={account.data.profile.id} viewer="session">
                {() => null}
              </PublicStatsSection>
              <PublicHallSection
                userId={account.data.profile.id}
                viewer="session"
                heading="Zerados recentes"
              />
            </div>
          </div>
        </>
      )}
    </section>
  );
}
