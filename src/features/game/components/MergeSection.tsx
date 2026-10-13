import { useId, useState } from 'react';
import { useNavigate } from 'react-router';

import type { GameDetail, GameMerge } from '../../../domain/game/types';
import type { LibraryItem } from '../../../domain/library/library';
import type { GameSearchResult } from '../../../domain/library/types';
import { formatInstantDate } from '../../../shared/format';
import { Button } from '../../../shared/ui/Button';
import { CoverImage } from '../../../shared/ui/CoverImage';
import { Dialog } from '../../../shared/ui/Dialog';
import { Input } from '../../../shared/ui/Input';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { useGameSearch } from '../../library/library-queries';
import { useMergeIntoCatalog, useRevertMerge } from '../use-game';

type Keep = 'este' | 'outro';

function MergeDialog({
  item,
  target,
  onClose,
}: {
  item: LibraryItem;
  target: GameSearchResult;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const merge = useMergeIntoCatalog(item.userGameId);
  const [keep, setKeep] = useState<Keep>('este');
  const both = target.userGameId !== null;

  return (
    <Dialog open onClose={onClose} title={`Vincular a ${target.title}?`}>
      <div className="flex flex-col gap-4 text-sm">
        <p>
          <strong>{item.title}</strong> (cadastrado por você) passa a ser{' '}
          <strong>{target.title}</strong> do catálogo: capa e dados vêm de lá. Sua jornada, status e
          notas continuam com você.
        </p>
        {both && (
          <>
            <p className="text-muted">
              {target.title} também está na sua biblioteca. Escolha qual registro continua; o outro
              vai para a lixeira e o que ele tinha (sessões, conclusões, histórico) passa para o que
              continua.
            </p>
            <SegmentedControl
              label="Qual registro continua?"
              options={[
                { value: 'este', label: 'Este (o manual)' },
                { value: 'outro', label: 'O que já é do catálogo' },
              ]}
              value={keep}
              onChange={setKeep}
            />
          </>
        )}
        <p className="text-muted">Dá para desfazer depois, nesta mesma página.</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            loading={merge.isPending}
            onClick={() => {
              const keepUserGameId = both
                ? keep === 'este'
                  ? item.userGameId
                  : target.userGameId
                : null;
              merge.mutate(
                { fromGameId: item.gameId, toGameId: target.id, keepUserGameId },
                {
                  onSuccess: () => {
                    onClose();
                    if (keepUserGameId && keepUserGameId !== item.userGameId) {
                      void navigate(`/biblioteca/jogo/${keepUserGameId}`, { replace: true });
                    }
                  },
                },
              );
            }}
          >
            Vincular
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

function LinkToCatalog({ item }: { item: LibraryItem }) {
  const headingId = useId();
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<GameSearchResult | null>(null);
  const search = useGameSearch(query);
  const results = (search.data ?? []).filter((game) => !game.isManual && game.id !== item.gameId);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="font-display text-xl">
        Vincular ao catálogo
      </h2>
      <p className="text-sm text-muted">
        Você cadastrou este jogo à mão. Se ele já existe no catálogo, vincule para ganhar capa e
        dados oficiais, sem perder nada.
      </p>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Buscar no catálogo</span>
        <Input
          type="search"
          autoComplete="off"
          value={query}
          placeholder={item.title}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
      </label>
      {search.term.length >= 2 && !search.isFetching && results.length === 0 && (
        <p className="text-sm text-muted">Nada no catálogo para “{search.term}”.</p>
      )}
      {results.length > 0 && (
        <ul aria-label="Jogos do catálogo" className="flex flex-col divide-y divide-border">
          {results.map((game) => (
            <li key={game.id} className="flex items-center gap-3 py-2">
              <CoverImage title={game.title} url={game.coverUrl} className="w-10 shrink-0" />
              <p className="min-w-0 flex-1 truncate">
                {game.title}
                {game.firstRelease.date && (
                  <span className="text-muted"> ({game.firstRelease.date.slice(0, 4)})</span>
                )}
              </p>
              <Button
                size="sm"
                variant="secondary"
                aria-label={`Vincular a ${game.title}`}
                onClick={() => {
                  setTarget(game);
                }}
              >
                Vincular…
              </Button>
            </li>
          ))}
        </ul>
      )}
      {target && (
        <MergeDialog
          item={item}
          target={target}
          onClose={() => {
            setTarget(null);
          }}
        />
      )}
    </section>
  );
}

function ActiveMerge({ merge }: { merge: GameMerge }) {
  const [confirming, setConfirming] = useState(false);
  const revert = useRevertMerge();
  return (
    <section aria-label="Vínculo com o catálogo" className="flex flex-col gap-2 text-sm">
      <p className="text-muted">
        Vinculado ao catálogo a partir de “{merge.fromTitle ?? 'jogo manual'}” em{' '}
        {formatInstantDate(merge.mergedAt)}.
      </p>
      <div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setConfirming(true);
          }}
        >
          Desfazer vínculo…
        </Button>
      </div>
      <Dialog
        open={confirming}
        onClose={() => {
          setConfirming(false);
        }}
        title="Desfazer o vínculo?"
      >
        <div className="flex flex-col gap-4 text-sm">
          <p>
            O jogo volta a ser “{merge.fromTitle ?? 'jogo manual'}”, cadastrado por você. Se um
            registro foi para a lixeira na fusão, ele volta com o que era dele.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(false);
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={revert.isPending}
              onClick={() => {
                revert.mutate(merge.id, {
                  onSettled: () => {
                    setConfirming(false);
                  },
                });
              }}
            >
              Sim, desfazer
            </Button>
          </div>
        </div>
      </Dialog>
    </section>
  );
}

/** Fusão manual → catálogo (ADR-011 item 5, doc 06 §3): decisão do usuário, reversível. */
export function MergeSection({ item, detail }: { item: LibraryItem; detail: GameDetail }) {
  const active = detail.merges.find((merge) => merge.revertedAt === null);
  if (active && !item.isManual) {
    return <ActiveMerge merge={active} />;
  }
  if (item.isManual) {
    return <LinkToCatalog item={item} />;
  }
  return null;
}
