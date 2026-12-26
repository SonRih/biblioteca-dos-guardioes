import { Link } from 'react-router';

import type { Account, Visibility } from '../../domain/account/types';
import type { StatsQuery } from '../../domain/stats/filters';
import trofeu from '../../shared/arte/trofeu.webp';
import { FormError } from '../../shared/ui/FormError';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useAccount, useAvatarUrl } from '../account/account-queries';
import { accountErrorMessage } from '../account/messages';
import { ProfileCards } from '../cards/ProfileCards';
import { PreviewAsLinks } from './PreviewAsLinks';
import { PublicHallSection } from '../public-profile/PublicHallSection';
import { PublicShowcaseSection } from '../public-profile/PublicShowcaseSection';
import { useMyShowcase, useXpProgress } from '../progress/use-progress';
import { useMyLibrary } from '../library/use-library';
import { useOverview } from '../stats/use-stats';
import { GameShowcase } from './GameShowcase';
import { GuardianSheet } from './GuardianSheet';
import { ProfileCompanions } from './ProfileCompanions';
import { ProfileHeader } from './ProfileHeader';
import { ProfileJourney } from './ProfileJourney';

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
      <PreviewAsLinks username={account.profile.username} />
    </section>
  );
}

function OwnerShowcase({ visibility }: { visibility: Visibility }) {
  const showcase = useMyShowcase();
  const medals = showcase.data ?? [];
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-[radial-gradient(ellipse_70%_90%_at_80%_110%,rgb(233_196_106/0.16),transparent_70%)] p-5 sm:p-6">
      {medals.length > 0 ? (
        <PublicShowcaseSection medals={medals} />
      ) : (
        <section aria-labelledby="titulo-vitrine" className="flex flex-col gap-2">
          <h2 id="titulo-vitrine" className="font-display text-2xl">
            Vitrine
          </h2>
          <p className="text-sm text-muted">Sua vitrine está vazia. Cabem até 6 medalhas.</p>
          <img
            src={trofeu}
            alt=""
            width={640}
            height={512}
            loading="lazy"
            className="mx-auto w-48 xl:w-64"
          />
        </section>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <Link to="/configuracoes/perfil" className="text-accent hover:underline tap">
          Escolher medalhas
        </Link>
        <Link to="/medalhas" className="text-accent hover:underline tap">
          Ver todas as medalhas
        </Link>
        {medals.length > 0 && <VisibilityBadge label="Vitrine" visibility={visibility} />}
      </div>
    </div>
  );
}

const LIFETIME: StatsQuery = {
  period: null,
  platformId: null,
  genreId: null,
  status: null,
  trackingMode: null,
  includeImports: true,
};

/** O que o jogador é (ADR-090): vitrine de jogos, ficha, medalhas, companheiros e marcos. */
function Identity({ userId, medalsVisibility }: { userId: string; medalsVisibility: Visibility }) {
  const library = useMyLibrary();
  const overview = useOverview(LIFETIME);
  const items = library.data ?? [];
  return (
    <>
      {items.length > 0 && <GameShowcase items={items} />}
      <ProfileCards userId={userId} viewer="session" owner />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <GuardianSheet items={items} completions={overview.data?.completions} />
        <OwnerShowcase visibility={medalsVisibility} />
      </div>
      <div className="grid gap-6 xl:grid-cols-2 xl:[&>:only-child]:col-span-2">
        <ProfileCompanions />
        <ProfileJourney items={items} />
      </div>
    </>
  );
}

/**
 * Perfil do dono (Fase 13A; identidade em 25/12, ADR-090): o cabeçalho único (banner, foto, nome,
 * @, título, frase, nível e XP) e, em ordem, quem o jogador é e o que ele fez. Números e Atividade
 * ficam no Início e em Estatísticas. O dono vê tudo o que é dele; os selos dizem quem mais vê.
 * Editar fica em Configurações → Perfil.
 */
export function ProfilePage() {
  const account = useAccount();
  const progress = useXpProgress();
  const avatar = useAvatarUrl(account.data?.profile.avatarPath ?? null);

  return (
    <section aria-labelledby="titulo-perfil" className="flex flex-col gap-8">
      {account.isPending && (
        <div aria-busy="true">
          <p className="sr-only">Carregando seu perfil</p>
          <Skeleton className="h-64 rounded-3xl" />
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
            bio={
              account.data.profile.bio ? (
                <p className="line-clamp-2 whitespace-pre-line">{account.data.profile.bio}</p>
              ) : (
                <Link to="/configuracoes/perfil" className="text-accent hover:underline">
                  Escrever uma frase sobre você
                </Link>
              )
            }
            actions={
              <Link
                to="/configuracoes/perfil"
                className="inline-flex h-10 items-center rounded-md bg-accent px-4 text-sm font-medium text-on-accent hover:bg-accent-hover"
              >
                Editar perfil
              </Link>
            }
          />
          <Identity
            userId={account.data.profile.id}
            medalsVisibility={account.data.settings.achievementsVisibility}
          />
          <PublicHallSection
            userId={account.data.profile.id}
            viewer="session"
            heading="Zerados recentes"
          />
          <VisibilityRow account={account.data} />
        </>
      )}
    </section>
  );
}
