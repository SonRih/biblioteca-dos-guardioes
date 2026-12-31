import { Link } from 'react-router';

import { mainMission, type LibraryItem } from '../../domain/library/library';
import { formatDuration, formatLocalDate } from '../../shared/format';
import { ArtBackdrop } from '../../shared/ui/ArtBackdrop';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Skeleton } from '../../shared/ui/Skeleton';
import { GameHoverPreview } from '../game/GameHoverPreview';
import { HallCard } from '../hall/HallCard';
import { ShelfBar, ShelfLight } from '../hall/ShelfItem';
import { ActivityCard, HomeStats } from './Chronicle';
import { ContinuePlaying } from './ContinuePlaying';
import { AddGameButton, QuickActions } from './QuickActions';
import { SessionActions } from './SessionActions';
import { CurrentSessionCard } from '../timer/components';
import { CardsWaiting } from '../cards/CardsWaiting';
import { CareNote } from '../festive/CareNote';
import { FestiveSanta } from '../festive/FestiveDecor';
import { FeedNotice } from '../feed/FeedNotice';
import { GiftInvites } from '../gifts/GiftInvites';
import { HomeEvents } from '../wardrobe/HomeEvents';
import { HomeGoals } from '../wardrobe/HomeGoals';
import { RetrospectiveInvite } from '../retrospective/RetrospectiveInvite';
import { useHallOfFame } from '../journey/use-journey';
import { statusText } from '../library/labels';
import { useMyLibrary } from '../library/use-library';
import { useAccount } from '../account/account-queries';

function MainMission({ item }: { item: LibraryItem }) {
  return (
    <article
      aria-label={`Jogo principal: ${item.title}`}
      className="relative flex h-full flex-col justify-center overflow-hidden rounded-2xl border border-accent/40 bg-surface shadow-[0_0_48px_-12px_rgb(240_166_58/0.45)]"
    >
      {(item.bannerUrl ?? item.coverUrl) && (
        <>
          {/* Fundo: a mesma arte, borrada, preenche qualquer largura. */}
          <img
            src={item.bannerUrl ?? item.coverUrl ?? undefined}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 size-full scale-110 object-cover opacity-40 blur-2xl"
          />
          {/* A arte inteira, sem cortar o logotipo: no celular, no alto e sumindo para baixo; em
              telas maiores, encostada à direita (23/12). */}
          <img
            src={item.bannerUrl ?? item.coverUrl ?? undefined}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute right-0 top-0 h-auto w-full opacity-80 [mask-image:linear-gradient(180deg,black_35%,transparent)] sm:top-1/2 sm:max-h-full sm:w-auto sm:max-w-[75%] sm:-translate-y-1/2 sm:[mask-composite:intersect] sm:[mask-image:linear-gradient(90deg,transparent,black_30%),linear-gradient(transparent,black_14%,black_86%,transparent)]"
          />
        </>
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
          className="w-28 shrink-0 shadow-[0_12px_40px_-8px_rgb(0_0_0/0.8)] ring-1 ring-white/10 sm:w-36"
        />
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Jogo principal
          </p>
          <h3 className="font-display text-2xl drop-shadow sm:text-3xl">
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
    // Uma linha só, com quantos couberem na tela (linhas extras têm altura zero e ficam escondidas).
    <div className="relative">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] grid-rows-[auto] auto-rows-[0] gap-x-4 overflow-hidden">
        {hall.data.slice(0, 24).map((card) => (
          <li key={card.userGameId}>
            <GameHoverPreview userGameId={card.userGameId}>
              <HallCard card={card} density="compacta" />
            </GameHoverPreview>
          </li>
        ))}
      </ul>
      {/* Uma fileira só: a prateleira inteira embaixo dela, com a luz caindo. */}
      <ShelfBar className="-mx-2.5 mt-0.5" />
      <ShelfLight className="-mx-2.5 -mb-40" />
    </div>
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
  return <ArtBackdrop art={art} />;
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
      <header className="relative flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted first-letter:uppercase">{weekday.format(new Date())}</p>
          <h1 className="font-display text-3xl sm:text-4xl">Início</h1>
          {name && <p className="mt-1 text-muted">Bem-vindo de volta, {name}.</p>}
        </div>
        {/* No computador, adicionar e importar ficam nas Ações rápidas; no celular elas estão mais
            abaixo, então o botão principal aparece também aqui (abre a mesma janela). */}
        <AddGameButton className="lg:hidden" />
        <FestiveSanta />
      </header>
      <CareNote />
      <div className="festa-neve empty:hidden">
        <GiftInvites />
      </div>
      <div className="festa-neve empty:hidden">
        <RetrospectiveInvite />
      </div>
      <CardsWaiting />
      <HomeEvents />
      <FeedNotice />
      <CurrentSessionCard />
      <HomeStats />
      {/* Ordem do dono (23/12): o jogo em destaque no alto; atividade e atalhos dividem a linha.
          A partir de 1024 px, Continuar jogando fica ao lado da missão (24/12). */}
      <div className="group/topo grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-x-6">
        <section
          aria-labelledby="titulo-missao"
          className="flex min-w-0 flex-col gap-4 lg:col-span-2 lg:group-has-[#titulo-continuar]/topo:col-span-1"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="titulo-missao" className="font-display text-xl">
              Missão atual
            </h2>
            <Link to="/biblioteca" className="text-sm text-accent hover:underline tap">
              Ver biblioteca
            </Link>
          </div>
          <div className="festa-neve flex-1">
            <MissionBlock />
          </div>
        </section>
        <div className="grid min-w-0 items-stretch gap-6 lg:order-last lg:col-span-2 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
          <ActivityCard />
          <QuickActions />
        </div>
        <ContinuePlaying />
      </div>
      <HomeGoals />
      <section aria-labelledby="titulo-zerados" className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="titulo-zerados" className="font-display text-xl">
            Últimos zerados
          </h2>
          <Link to="/zerados" className="text-sm text-accent hover:underline tap">
            Ver Zerados
          </Link>
        </div>
        <RecentCompletions />
      </section>
    </div>
  );
}
