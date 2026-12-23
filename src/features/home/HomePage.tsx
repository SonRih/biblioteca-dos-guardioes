import { Link } from 'react-router';

import { mainMission, type LibraryItem } from '../../domain/library/library';
import { formatDuration, formatLocalDate } from '../../shared/format';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Skeleton } from '../../shared/ui/Skeleton';
import { GameHoverPreview } from '../game/GameHoverPreview';
import { HallCard } from '../hall/HallCard';
import { ActivityCard, HomeStats } from './Chronicle';
import { ContinuePlaying } from './ContinuePlaying';
import { SessionActions } from './SessionActions';
import { CurrentSessionCard } from '../timer/components';
import { FeedNotice } from '../feed/FeedNotice';
import { useHallOfFame } from '../journey/use-journey';
import { statusText } from '../library/labels';
import { useMyLibrary } from '../library/use-library';
import { useAccount } from '../account/account-queries';
import { useImportOverview } from '../integrations/use-import-overview';

function MainMission({ item }: { item: LibraryItem }) {
  return (
    <article
      aria-label={`Jogo principal: ${item.title}`}
      className="relative overflow-hidden rounded-2xl border border-accent/25 bg-surface"
    >
      {item.bannerUrl && (
        <img
          src={item.bannerUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover opacity-30"
        />
      )}
      {/* Escurece da esquerda para a direita: o texto fica legível sobre qualquer arte. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/40"
      />
      <div className="relative flex flex-col gap-6 p-5 sm:flex-row sm:items-center sm:p-6">
        <CoverImage
          title={item.title}
          url={item.coverUrl}
          eager
          className="w-32 shrink-0 shadow-xl sm:w-40"
        />
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Jogo principal
          </p>
          <h3 className="font-display text-2xl sm:text-3xl">
            <Link to={`/biblioteca/jogo/${item.userGameId}`} className="hover:text-accent">
              {item.title}
            </Link>
          </h3>
          <p className="text-muted">{statusText(item)}</p>
          <dl className="mt-1 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <div>
              <dt className="text-muted">Tempo de jogo</dt>
              <dd className="text-base">{formatDuration(item.playtimeSeconds)}</dd>
            </div>
            {item.lastSessionOn && (
              <div>
                <dt className="text-muted">Última sessão</dt>
                <dd className="text-base">{formatLocalDate(item.lastSessionOn, 'long')}</dd>
              </div>
            )}
            {item.completionCount > 0 && (
              <div>
                <dt className="text-muted">Conclusões</dt>
                <dd className="text-base">{item.completionCount}</dd>
              </div>
            )}
          </dl>
          <div className="mt-3">
            <SessionActions item={item} placement="mission" />
          </div>
        </div>
      </div>
    </article>
  );
}

function MissionBlock() {
  const library = useMyLibrary();

  if (library.isPending) {
    return <Skeleton className="h-64 w-full" />;
  }
  if (library.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar sua missão atual"
        description="Verifique a conexão e recarregue a página."
      />
    );
  }

  const main = mainMission(library.data);

  if (!main) {
    return (
      <EmptyState
        title="Qual é a missão de agora?"
        description={
          library.data.length === 0
            ? 'Adicione o jogo que você está jogando e marque-o como jogo principal.'
            : 'Na biblioteca, abra as ações de um jogo e escolha "Definir como jogo principal". Os demais em andamento estão em "Continuar jogando".'
        }
        action={
          <Link
            to={library.data.length === 0 ? '/biblioteca/adicionar' : '/biblioteca'}
            className="inline-flex h-10 items-center rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover"
          >
            {library.data.length === 0 ? 'Adicionar jogo' : 'Ir para a biblioteca'}
          </Link>
        }
      />
    );
  }

  return <MainMission item={main} />;
}

/** Prévia leve do Zerados: os 4 jogos zerados mais recentes (doc 17). */
function RecentCompletions() {
  const hall = useHallOfFame();
  if (hall.isPending) {
    return <Skeleton className="h-64 w-full" />;
  }
  if (hall.isError) {
    return <p className="text-sm text-muted">Não foi possível carregar os últimos zerados.</p>;
  }
  if (hall.data.length === 0) {
    return (
      <p className="text-sm text-muted">
        Quando você concluir um jogo, ele aparece aqui, com a data e o tempo da conclusão.
      </p>
    );
  }
  return (
    // Compacto como o Zerados (14.6F): mais jogos por linha; passar o mouse mostra o resto.
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
      {hall.data.slice(0, 6).map((card) => (
        <li key={card.userGameId}>
          <GameHoverPreview userGameId={card.userGameId}>
            <HallCard card={card} density="compacta" />
          </GameHoverPreview>
        </li>
      ))}
    </ul>
  );
}

/** Atalhos do dia a dia (Fase 15): o que se faz no Início sem procurar no menu. */
function QuickActions() {
  const overview = useImportOverview();
  const links: { to: string; label: string; extra?: string }[] = [
    { to: '/biblioteca/adicionar', label: 'Adicionar jogo' },
    overview.pending > 0
      ? {
          to: '/configuracoes/importar',
          label: 'Continuar a importação',
          extra: String(overview.pending),
        }
      : { to: '/configuracoes/importar', label: 'Importar jogos' },
    { to: '/biblioteca?status=BACKLOG', label: 'Escolher o próximo da fila' },
    { to: '/zerados', label: 'Ver todos os zerados' },
  ];
  return (
    <section aria-labelledby="titulo-acoes" className="flex flex-col gap-4">
      {/* Título fora do cartão, como nas seções ao lado: as duas colunas começam na mesma linha. */}
      <h2 id="titulo-acoes" className="font-display text-xl">
        Ações rápidas
      </h2>
      <ul className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-3">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              to={link.to}
              className="flex items-center justify-between rounded-xl bg-surface-raised px-3 py-2.5 text-sm hover:bg-border"
            >
              {link.label}
              {link.extra && <span className="font-semibold text-accent">{link.extra}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const weekday = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/**
 * Início (doc 03, doc 18 §2; redesenho da Fase 15): saudação, números com contexto, missão atual,
 * continuar jogando e últimos zerados; ao lado, as ações rápidas.
 */
export function HomePage() {
  const account = useAccount();
  const name = account.data?.profile.displayName.split(' ')[0];
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted first-letter:uppercase">{weekday.format(new Date())}</p>
          <h1 className="font-display text-3xl sm:text-4xl">Início</h1>
          {name && <p className="mt-1 text-muted">Bem-vindo de volta, {name}.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/configuracoes/importar"
            className="inline-flex h-10 items-center rounded-lg border border-border-strong px-4 text-sm hover:bg-surface-raised"
          >
            Importar jogos
          </Link>
          <Link
            to="/biblioteca/adicionar"
            className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover"
          >
            Adicionar jogo
          </Link>
        </div>
      </header>
      <FeedNotice />
      <CurrentSessionCard />
      <HomeStats />
      <ActivityCard />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-10">
          <section aria-labelledby="titulo-missao" className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="titulo-missao" className="font-display text-xl">
                Missão atual
              </h2>
              <Link to="/biblioteca" className="text-sm text-accent hover:underline">
                Ver biblioteca
              </Link>
            </div>
            <MissionBlock />
          </section>
          <ContinuePlaying />
          <section aria-labelledby="titulo-zerados" className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="titulo-zerados" className="font-display text-xl">
                Últimos zerados
              </h2>
              <Link to="/zerados" className="text-sm text-accent hover:underline">
                Ver Zerados
              </Link>
            </div>
            <RecentCompletions />
          </section>
        </div>
        <aside aria-label="Atalhos">
          <QuickActions />
        </aside>
      </div>
    </div>
  );
}
