import { useState } from 'react';
import { Link } from 'react-router';

import type { LibraryItem } from '../../domain/library/library';
import { formatDuration, formatLocalDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Skeleton } from '../../shared/ui/Skeleton';
import { LogSessionDialog } from '../journey/components/LogSessionDialog';
import { statusText } from '../library/labels';
import { useMyLibrary } from '../library/use-library';

/** Atalho de sessão nos cards da missão: o registro mais frequente do dia. */
function LogSessionButton({ item, size }: { item: LibraryItem; size?: 'sm' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size={size}
        variant={size ? 'secondary' : 'primary'}
        aria-label={`Registrar sessão de ${item.title}`}
        onClick={() => {
          setOpen(true);
        }}
      >
        Registrar sessão
      </Button>
      <LogSessionDialog
        game={item}
        open={open}
        onClose={() => {
          setOpen(false);
        }}
      />
    </>
  );
}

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
            <LogSessionButton item={item} />
          </div>
        </div>
      </div>
    </article>
  );
}

function SecondaryMission({ item }: { item: LibraryItem }) {
  return (
    <li className="flex items-center gap-4 rounded-xl border border-border bg-surface p-3">
      <CoverImage title={item.title} url={item.coverUrl} className="w-14 shrink-0" />
      <div className="min-w-0">
        <p className="truncate font-medium">
          <Link to={`/biblioteca/jogo/${item.userGameId}`} className="hover:text-accent">
            {item.title}
          </Link>
        </p>
        <p className="truncate text-sm text-muted">{statusText(item)}</p>
        {item.playtimeSeconds > 0 && (
          <p className="text-xs text-muted">{formatDuration(item.playtimeSeconds)}</p>
        )}
        <div className="mt-2">
          <LogSessionButton item={item} size="sm" />
        </div>
      </div>
    </li>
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

  const featured = library.data
    .filter((item) => item.featuredSlot !== null)
    .sort((a, b) => (a.featuredSlot ?? 0) - (b.featuredSlot ?? 0));
  const main = featured.find((item) => item.featuredSlot === 1);
  const secondaries = featured.filter((item) => item.featuredSlot !== 1);

  if (featured.length === 0) {
    return (
      <EmptyState
        title="Qual é a missão de agora?"
        description={
          library.data.length === 0
            ? 'Adicione o jogo que você está jogando e marque-o como jogo principal.'
            : 'Na biblioteca, abra as ações de um jogo e escolha "Definir como jogo principal".'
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

  return (
    <div className="flex flex-col gap-4">
      {main ? (
        <MainMission item={main} />
      ) : (
        <p className="text-muted">Nenhum jogo principal definido: seus destaques estão abaixo.</p>
      )}
      {secondaries.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-muted">Também em andamento</h3>
          <ul className="grid gap-3 sm:grid-cols-3">
            {secondaries.map((item) => (
              <SecondaryMission key={item.userGameId} item={item} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Início (doc 03): a missão atual agora; a crônica completa chega na Fase 6. */
export function HomePage() {
  return (
    <div className="flex flex-col gap-10">
      <h1 className="font-display text-3xl">Início</h1>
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
      <section aria-labelledby="titulo-cronica" className="flex flex-col gap-2">
        <h2 id="titulo-cronica" className="font-display text-xl text-muted">
          Sua crônica
        </h2>
        <p className="text-sm text-muted">
          Últimos zerados, momentos e marcos aparecem aqui quando a jornada ganhar sessões e
          capturas.
        </p>
      </section>
    </div>
  );
}
