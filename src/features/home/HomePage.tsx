import { Link } from 'react-router';

import { mainMission, type LibraryItem } from '../../domain/library/library';
import { formatDuration, formatLocalDate } from '../../shared/format';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Skeleton } from '../../shared/ui/Skeleton';
import { GameHoverPreview } from '../game/GameHoverPreview';
import { HallCard } from '../hall/HallCard';
import { Chronicle } from './Chronicle';
import { ContinuePlaying } from './ContinuePlaying';
import { SessionActions } from './SessionActions';
import { CurrentSessionCard } from '../timer/components';
import { FeedNotice } from '../feed/FeedNotice';
import { useHallOfFame } from '../journey/use-journey';
import { statusText } from '../library/labels';
import { useMyLibrary } from '../library/use-library';

function MainMission({ item }: { item: LibraryItem }) {
  return (
    <article
      aria-label={`Jogo principal: ${item.title}`}
      className="relative overflow-hidden rounded-2xl border border-border-strong bg-surface"
    >
      {item.bannerUrl && (
        <img
          src={item.bannerUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover opacity-25"
        />
      )}
      <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-end">
        <CoverImage
          title={item.title}
          url={item.coverUrl}
          eager
          className="w-40 shrink-0 sm:w-48"
        />
        <div className="flex flex-col gap-2">
          <p className="text-sm uppercase tracking-widest text-accent">Jogo principal</p>
          <h3 className="font-display text-3xl sm:text-4xl">
            <Link to={`/biblioteca/jogo/${item.userGameId}`} className="hover:text-accent">
              {item.title}
            </Link>
          </h3>
          <p className="text-lg">{statusText(item)}</p>
          <dl className="mt-2 flex flex-wrap gap-x-8 gap-y-2 text-sm">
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

/**
 * Início (doc 03, doc 18 §2): sessão atual, crônica, missão atual (só o jogo
 * principal), continuar jogando (os demais, sem repetir) e últimos zerados.
 */
export function HomePage() {
  return (
    <div className="flex flex-col gap-10">
      <h1 className="font-display text-3xl">Início</h1>
      <FeedNotice />
      <CurrentSessionCard />
      <Chronicle />
      <section aria-labelledby="titulo-missao" className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="titulo-missao" className="font-display text-2xl">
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
          <h2 id="titulo-zerados" className="font-display text-2xl">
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
