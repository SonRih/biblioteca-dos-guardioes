import { useId, useState } from 'react';
import { useNavigate } from 'react-router';

import { releaseYear, type ExternalCandidate } from '../../../domain/catalog/types';
import type { GameDetail, GameMerge } from '../../../domain/game/types';
import type { LibraryItem } from '../../../domain/library/library';
import type { GameSearchResult } from '../../../domain/library/types';
import { formatInstantDate } from '../../../shared/format';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { GameSearchPanel } from '../../library/components/GameSearchPanel';
import { LinkDialog } from './IgdbLinkSuggestion';
import { useMergeIntoCatalog, useRelinkGame, useRevertMerge } from '../use-game';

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

export function LinkToCatalog({ item }: { item: LibraryItem }) {
  const headingId = useId();
  // Já abre buscando pelo título, para o caso comum aparecer sem digitar nada.
  const [query, setQuery] = useState(item.title);
  const [target, setTarget] = useState<GameSearchResult | null>(null);
  const [external, setExternal] = useState<ExternalCandidate | null>(null);

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border border-accent/40 bg-accent/5 p-4"
    >
      <h2 id={headingId} className="font-display text-xl">
        Procurar no IGDB
      </h2>
      <p className="text-sm text-muted">
        Este jogo ainda não tem capa nem dados oficiais (veio da planilha ou foi cadastrado à mão).
        A busca já começa com o título; ajuste se precisar (sem “Edition”, sem “Marvel's”…) e
        vincule. Nada se perde e dá para desfazer depois.
      </p>
      <GameSearchPanel
        query={query}
        onQuery={setQuery}
        onChoose={setTarget}
        onChooseExternal={setExternal}
        allowOwned
        broad
        hideManual
        excludeGameId={item.gameId}
        actionLabel="Vincular"
        label="Buscar no catálogo e no IGDB"
        placeholder={item.title}
      />
      {target && (
        <MergeDialog
          item={item}
          target={target}
          onClose={() => {
            setTarget(null);
          }}
        />
      )}
      {external && (
        <LinkDialog
          item={item}
          candidate={external}
          onClose={() => {
            setExternal(null);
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
        {merge.kind === 'RELINK' ? 'Trocado de' : 'Vinculado ao catálogo a partir de'} “
        {merge.fromTitle ?? 'jogo manual'}” em {formatInstantDate(merge.mergedAt)}.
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
            {merge.kind === 'RELINK'
              ? `O registro volta a ser “${merge.fromTitle ?? 'o jogo de antes'}”, com a sua jornada.`
              : `O jogo volta a ser “${merge.fromTitle ?? 'jogo manual'}”, cadastrado por você. Se um registro foi para a lixeira na fusão, ele volta com o que era dele.`}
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

type RelinkTarget =
  { kind: 'catalog'; game: GameSearchResult } | { kind: 'external'; candidate: ExternalCandidate };

function targetLabel(target: RelinkTarget): string {
  if (target.kind === 'catalog') {
    const year = target.game.firstRelease.date?.slice(0, 4);
    return year ? `${target.game.title} (${year})` : target.game.title;
  }
  const year = releaseYear(target.candidate.firstRelease);
  return year ? `${target.candidate.title} (${String(year)})` : target.candidate.title;
}

/**
 * Trocar o jogo do catálogo (ADR-084): quando a importação casou com o jogo errado (ex.: Tomb Raider
 * de 1996 no lugar do de 2013), o dono escolhe o certo e a jornada vai junto. Dá para desfazer.
 */
function RelinkSection({ item }: { item: LibraryItem }) {
  const headingId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(item.title);
  const [target, setTarget] = useState<RelinkTarget | null>(null);
  const relink = useRelinkGame(item.userGameId);
  const current = item.firstRelease.date
    ? `${item.title} (${item.firstRelease.date.slice(0, 4)})`
    : item.title;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 text-sm">
      <h2 id={headingId} className="font-display text-xl">
        Não é este jogo?
      </h2>
      <p className="text-muted">
        Se a importação pegou o jogo errado (um homônimo de outro ano, por exemplo), troque pelo
        certo. Status, conclusões, sessões e notas continuam com você.
      </p>
      {!open ? (
        <div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setOpen(true);
            }}
          >
            Trocar o jogo do IGDB
          </Button>
        </div>
      ) : (
        <GameSearchPanel
          query={query}
          onQuery={setQuery}
          onChoose={(game) => {
            setTarget({ kind: 'catalog', game });
          }}
          onChooseExternal={(candidate) => {
            setTarget({ kind: 'external', candidate });
          }}
          broad
          hideManual
          excludeGameId={item.gameId}
          actionLabel="Trocar"
          label="Buscar o jogo certo no catálogo e no IGDB"
          placeholder={item.title}
        />
      )}
      {target && (
        <Dialog
          open
          onClose={() => {
            setTarget(null);
          }}
          title={`Trocar por ${targetLabel(target)}?`}
        >
          <div className="flex flex-col gap-4 text-sm">
            <p>
              Este registro deixa de ser <strong>{current}</strong> e passa a ser{' '}
              <strong>{targetLabel(target)}</strong>: capa e dados vêm do jogo novo. Sua jornada,
              status e notas continuam com você.
            </p>
            <p className="text-muted">Dá para desfazer depois, nesta mesma página.</p>
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setTarget(null);
                }}
              >
                Cancelar
              </Button>
              <Button
                loading={relink.isPending}
                onClick={() => {
                  relink.mutate(
                    target.kind === 'catalog'
                      ? { gameId: target.game.id }
                      : { candidate: target.candidate },
                    {
                      onSuccess: () => {
                        setTarget(null);
                        setOpen(false);
                      },
                    },
                  );
                }}
              >
                Trocar
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  );
}

/**
 * Fusão manual → catálogo (ADR-011 item 5, doc 06 §3) e troca de jogo do catálogo (ADR-084):
 * decisões do usuário, reversíveis.
 */
export function MergeSection({ item, detail }: { item: LibraryItem; detail: GameDetail }) {
  // Jogo manual: a busca fica no topo da Visão geral (IgdbLinkSuggestion), não aqui embaixo.
  if (item.isManual) {
    return null;
  }
  const active = detail.merges.find((merge) => merge.revertedAt === null);
  return (
    <div className="flex flex-col gap-4">
      {active && <ActiveMerge merge={active} />}
      <RelinkSection item={item} />
    </div>
  );
}
