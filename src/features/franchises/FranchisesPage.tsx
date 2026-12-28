import { useState } from 'react';

import { Link } from 'react-router';

import { franchiseProgress, sortFranchises, type Franchise } from '../../domain/stats/franchises';
import colecao from '../../shared/arte/colecao.webp';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Skeleton } from '../../shared/ui/Skeleton';
import { usePriceRefresh } from '../prices/use-prices';
import { FranchiseDialog } from './FranchiseDialog';
import { useFranchises } from './use-franchises';

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function FranchiseCard({ franchise, onAdded }: { franchise: Franchise; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const progress = franchiseProgress(franchise);
  const done = progress.total > 0 && progress.completed === progress.total;
  // As capas são a cara da franquia: primeiro as que você tem, em ordem de lançamento.
  const covers = [
    ...franchise.members.filter((member) => member.user_game_id),
    ...franchise.members.filter((member) => !member.user_game_id),
  ].slice(0, 4);
  return (
    <li>
      <article
        aria-labelledby={`franquia-${franchise.id}`}
        className={cn(
          'flex h-full flex-col overflow-hidden rounded-2xl border bg-surface',
          done ? 'border-gold/50' : 'border-border',
        )}
      >
        <div className="relative h-48 overflow-hidden bg-surface-raised">
          <ul aria-hidden="true" className="flex h-full">
            {covers.map((member) => (
              <li
                key={`${member.igdb_game_id ?? ''}-${member.title}`}
                className="min-w-0 flex-1 overflow-hidden"
              >
                <CoverImage
                  bare
                  title={member.title}
                  url={member.cover_url}
                  className={cn(
                    'h-full !aspect-auto',
                    !member.user_game_id && 'opacity-35 grayscale',
                  )}
                />
              </li>
            ))}
          </ul>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-surface via-surface/55 to-transparent"
          />
          <span
            className={cn(
              'absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold shadow',
              done ? 'bg-gold text-on-accent' : 'bg-background/85 text-text',
            )}
          >
            {done ? 'Concluída' : 'Em progresso'}
            {franchise.edited && ', ajustada por você'}
          </span>
          <div className="absolute inset-x-5 bottom-2">
            <h2 id={`franquia-${franchise.id}`} className="font-display text-2xl">
              {franchise.name}
            </h2>
            {franchise.publishers.length > 0 && (
              <p className="truncate text-sm text-text/75">{franchise.publishers.join(' · ')}</p>
            )}
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-4 p-5 pt-3">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-muted">
                {progress.total} {progress.total === 1 ? 'jogo' : 'jogos'} · você tem{' '}
                {progress.owned} · {progress.completed}{' '}
                {progress.completed === 1 ? 'zerado' : 'zerados'}
              </span>
              <span className="font-display text-lg tabular-nums">{progress.percent}%</span>
            </div>
            <div
              role="progressbar"
              aria-label={`Progresso em ${franchise.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percent}
              className="h-2 overflow-hidden rounded-full bg-surface-raised"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-accent to-gold"
                style={{ width: `${String(progress.percent)}%` }}
              />
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="mt-auto self-start"
            aria-haspopup="dialog"
            aria-label={`Ver jogos de ${franchise.name}`}
            onClick={() => {
              setOpen(true);
            }}
          >
            Ver jogos
          </Button>
          {open && (
            <FranchiseDialog
              franchise={franchise}
              onAdded={onAdded}
              onClose={() => {
                setOpen(false);
              }}
            />
          )}
        </div>
      </article>
    </li>
  );
}

/**
 * Franquias (Fase 15.2, ADR-088): em ordem alfabética, com os jogos lançados (IGDB), o que você tem,
 * o que zerou e o progresso. Inspirada na aba "Franquias" da planilha de um amigo do dono.
 */
export function FranchisesPage() {
  const franchises = useFranchises();
  // Só pergunta ao IGDB pelos jogos que ainda não têm franquia; sem nenhum, o servidor não faz nada.
  const { state, refresh } = usePriceRefresh('franchises', true);
  const [term, setTerm] = useState('');
  const key = normalize(term.trim());
  const list = sortFranchises(franchises.data ?? []).filter(
    (item) => key === '' || normalize(item.name).includes(key),
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Franquias"
        description={
          <>
            As séries dos seus jogos: tudo o que foi lançado, o que você tem e o que já zerou. Os
            dados vêm do IGDB e você ajusta o que quiser. Para juntar séries diferentes, monte uma{' '}
            <Link to="/colecoes" className="text-accent underline">
              coleção
            </Link>
            .
          </>
        }
      >
        {franchises.data && franchises.data.length > 6 && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Buscar franquia</span>
            <Input
              type="search"
              value={term}
              onChange={(event) => {
                setTerm(event.target.value);
              }}
            />
          </label>
        )}
      </PageHeader>
      {state.running && state.remaining > 0 && (
        <p role="status" className="text-sm text-muted">
          Procurando as franquias no IGDB. {state.remaining === 1 ? 'Falta' : 'Faltam'}{' '}
          {state.remaining} {state.remaining === 1 ? 'jogo' : 'jogos'}.
        </p>
      )}
      {!state.running && (state.failed || state.limited) && (
        <div role="status" className="flex flex-wrap items-center gap-3 text-sm">
          <p className="text-muted">
            {state.limited
              ? 'A busca de franquias chegou ao limite desta hora. O que já foi achado está aqui.'
              : 'Não consegui buscar as franquias no IGDB agora. O que você vê pode estar desatualizado.'}
          </p>
          {state.failed && (
            <Button size="sm" variant="secondary" onClick={() => void refresh()}>
              Tentar de novo
            </Button>
          )}
        </div>
      )}
      {franchises.isPending || (state.running && franchises.data?.length === 0) ? (
        <Skeleton className="h-64 w-full" />
      ) : franchises.isError ? (
        <EmptyState
          title="Não foi possível carregar as franquias"
          description="Verifique a conexão e recarregue a página."
        />
      ) : franchises.data.length === 0 ? (
        <EmptyState
          art={colecao}
          title="Suas franquias aparecem aqui"
          description="O app procura no IGDB a franquia de cada jogo da sua biblioteca. Por enquanto, nenhum dos seus tem uma."
        />
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-4">
          {list.map((item) => (
            <FranchiseCard key={item.id} franchise={item} onAdded={() => void refresh(false)} />
          ))}
        </ul>
      )}
    </div>
  );
}
