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
import { RetrospectiveInvite } from '../retrospective/RetrospectivePage';
import { useHallOfFame } from '../journey/use-journey';
import { statusText } from '../library/labels';
import { useMyLibrary } from '../library/use-library';
import { useAccount } from '../account/account-queries';
import { useImportOverview } from '../integrations/use-import-overview';

function MainMission({ item }: { item: LibraryItem }) {
  return (
    <article
      aria-label={`Jogo principal: ${item.title}`}
      className="relative overflow-hidden rounded-2xl border border-accent/40 bg-surface shadow-[0_0_48px_-12px_rgb(240_166_58/0.45)]"
    >
      {(item.bannerUrl ?? item.coverUrl) && (
        <img
          src={item.bannerUrl ?? item.coverUrl ?? undefined}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover opacity-70"
        />
      )}
      {/* Escurece da esquerda para a direita: o texto fica legível e a arte aparece à direita. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-background/10"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent"
      />
      <div className="relative flex flex-col gap-6 p-5 sm:flex-row sm:items-center sm:p-6">
        <CoverImage
          title={item.title}
          url={item.coverUrl}
          eager
          className="w-32 shrink-0 shadow-[0_12px_40px_-8px_rgb(0_0_0/0.8)] ring-1 ring-white/10 sm:w-44"
        />
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Jogo principal
          </p>
          <h3 className="font-display text-2xl drop-shadow sm:text-4xl">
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
    // Até 8 em telas largas; abaixo disso a 7ª e a 8ª ficam escondidas (uma linha só).
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 3xl:grid-cols-8 [&>li:nth-child(n+7)]:hidden 3xl:[&>li:nth-child(n+7)]:block">
      {hall.data.slice(0, 8).map((card) => (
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
    // Mesma altura do mapa de atividade ao lado (o grid estica os dois cartões).
    <section
      aria-labelledby="titulo-acoes"
      className="flex h-full flex-col gap-4 rounded-2xl border border-border bg-gradient-to-b from-surface-raised/70 to-surface p-5"
    >
      <h2 id="titulo-acoes" className="font-display text-base sm:text-lg">
        Ações rápidas
      </h2>
      <ul className="flex flex-1 flex-col justify-between gap-2">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              to={link.to}
              className="group flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-raised/60 px-3 py-3 text-sm hover:border-accent/50 hover:bg-accent/10"
            >
              {link.label}
              <span className="flex items-center gap-2">
                {link.extra && <span className="font-semibold text-accent">{link.extra}</span>}
                <span aria-hidden="true" className="text-muted group-hover:text-accent">
                  →
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Fundo que pega as cores do jogo em destaque (Fase 15, retorno do dono): a arte da missão atual,
 * muito borrada e esmaecida, atrás do topo do Início. Só decoração; some para quem não tem missão.
 */
function AmbientBackdrop() {
  const library = useMyLibrary();
  const main = library.data ? mainMission(library.data) : null;
  const art = main?.bannerUrl ?? main?.coverUrl;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-8 left-1/2 -z-10 h-[44rem] w-screen -translate-x-1/2 overflow-hidden [mask-image:linear-gradient(to_bottom,black_35%,transparent)]"
    >
      {art && (
        <img
          src={art}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full scale-125 object-cover opacity-45 blur-3xl saturate-150"
        />
      )}
      {/* Brilho âmbar discreto no canto, a assinatura do site mesmo sem arte. */}
      <div className="absolute -left-40 -top-40 size-[36rem] rounded-full bg-accent/10 blur-3xl" />
    </div>
  );
}

const weekday = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/**
 * Início (doc 03, doc 18 §2; redesenho da Fase 15): saudação, números com contexto, missão atual,
 * atividade do ano ao lado das ações rápidas, continuar jogando e últimos zerados; o fundo pega
 * as cores do jogo em destaque.
 */
export function HomePage() {
  const account = useAccount();
  const name = account.data?.profile.displayName.split(' ')[0];
  return (
    <div className="relative isolate flex flex-col gap-8">
      <AmbientBackdrop />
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
      <RetrospectiveInvite />
      <FeedNotice />
      <CurrentSessionCard />
      <HomeStats />
      {/* Ordem do dono (23/12): o jogo em destaque no alto; atividade e atalhos dividem a linha. */}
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
      <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem] 3xl:grid-cols-[minmax(0,1fr)_26rem]">
        <ActivityCard />
        <QuickActions />
      </div>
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
  );
}
