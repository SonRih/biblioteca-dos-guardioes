import { useId, useState } from 'react';
import { useNavigate } from 'react-router';

import { releaseYear, type ExternalCandidate } from '../../../domain/catalog/types';
import type { LibraryItem } from '../../../domain/library/library';
import { Button } from '../../../shared/ui/Button';
import { CoverImage } from '../../../shared/ui/CoverImage';
import { Dialog } from '../../../shared/ui/Dialog';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { useExternalSearch } from '../../library/catalog-queries';
import { IgdbAttribution } from '../../library/components/ExternalResults';
import { candidateLabel, KIND_LABELS } from '../../library/labels';
import { useGenres } from '../../library/library-queries';
import { useLinkToExternal } from '../use-game';
import { LinkToCatalog } from './MergeSection';

type Keep = 'manual' | 'catalog';

function yearText(release: LibraryItem['firstRelease']): string {
  return releaseYear(release)?.toString() ?? 'não informado';
}

/** Lado a lado o que muda (capa, gêneros, ano) e confirmação explícita. */
export function LinkDialog({
  item,
  candidate,
  onClose,
}: {
  item: LibraryItem;
  candidate: ExternalCandidate;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const genres = useGenres();
  const link = useLinkToExternal(item);
  const [keep, setKeep] = useState<Keep>('manual');
  const captionId = useId();
  const both = candidate.userGameId !== null;
  const currentGenres = (genres.data ?? [])
    .filter((genre) => item.genreIds.includes(genre.id))
    .map((genre) => genre.name);

  return (
    <Dialog open onClose={onClose} title={`Vincular a ${candidateLabel(candidate)}?`}>
      <div className="flex flex-col gap-4 text-sm">
        <p>
          <strong>{item.title}</strong> (cadastrado por você) passa a usar os dados do IGDB. Sua
          jornada, status, notas e tempo continuam com você.
        </p>
        <table aria-labelledby={captionId} className="w-full table-fixed text-left">
          <caption id={captionId} className="sr-only">
            O que muda ao vincular
          </caption>
          <thead>
            <tr className="text-xs text-muted">
              <th scope="col" className="w-20 pb-2 font-normal">
                <span className="sr-only">Dado</span>
              </th>
              <th scope="col" className="pb-2 font-normal">
                Agora
              </th>
              <th scope="col" className="pb-2 font-normal">
                Com o IGDB
              </th>
            </tr>
          </thead>
          <tbody className="align-top">
            <tr>
              <th scope="row" className="py-2 font-normal text-muted">
                Capa
              </th>
              <td className="py-2 pr-3">
                <CoverImage title={item.title} url={item.coverUrl} className="w-20" eager />
              </td>
              <td className="py-2">
                <CoverImage
                  title={candidate.title}
                  url={candidate.coverUrl}
                  className="w-20"
                  eager
                />
              </td>
            </tr>
            <tr>
              <th scope="row" className="py-2 font-normal text-muted">
                Gêneros
              </th>
              <td className="py-2 pr-3">{currentGenres.join(', ') || 'nenhum'}</td>
              <td className="py-2">{candidate.genres.join(', ') || 'nenhum'}</td>
            </tr>
            <tr>
              <th scope="row" className="py-2 font-normal text-muted">
                Ano
              </th>
              <td className="py-2 pr-3">{yearText(item.firstRelease)}</td>
              <td className="py-2">{yearText(candidate.firstRelease)}</td>
            </tr>
          </tbody>
        </table>
        {both && (
          <>
            <p className="text-muted">
              {candidate.title} já está na sua biblioteca. Escolha qual registro continua; o outro
              vai para a lixeira e o que ele tinha passa para o que continua.
            </p>
            <SegmentedControl
              label="Qual registro continua?"
              options={[
                { value: 'manual', label: 'Este (o manual)' },
                { value: 'catalog', label: 'O que já é do catálogo' },
              ]}
              value={keep}
              onChange={setKeep}
            />
          </>
        )}
        <p className="text-muted">Dá para desfazer depois, nesta mesma página.</p>
        <IgdbAttribution />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            loading={link.isPending}
            onClick={() => {
              link.mutate(
                { candidate, keep },
                {
                  onSuccess: (keptUserGameId) => {
                    onClose();
                    if (keptUserGameId !== item.userGameId) {
                      void navigate(`/biblioteca/jogo/${keptUserGameId}`, { replace: true });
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

/**
 * "Encontramos este jogo no IGDB — vincular?" para jogos manuais (ADR-011
 * item 4, ADR-041 §7): só título idêntico; o ano desempata. Nunca automático.
 */
export function IgdbLinkSuggestion({ item }: { item: LibraryItem }) {
  const headingId = useId();
  const suggestion = useExternalSearch(item.title, {
    year: releaseYear(item.firstRelease),
    link: true,
  });
  const [dismissed, setDismissed] = useState(false);
  const [target, setTarget] = useState<ExternalCandidate | null>(null);
  const candidates = suggestion.data?.status === 'ok' ? suggestion.data.results : [];

  if (suggestion.isPending && suggestion.fetchStatus !== 'idle') {
    return null;
  }
  // Sem sugestão automática (ou o dono disse que não é nenhuma): a busca no IGDB fica à vista,
  // já com o título, para vincular à mão (Fase 14.5).
  if (dismissed || candidates.length === 0) {
    return <LinkToCatalog item={item} />;
  }
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border border-accent/40 bg-accent/5 p-4"
    >
      <h2 id={headingId} className="font-display text-lg">
        Encontramos este jogo no IGDB — vincular?
      </h2>
      <p className="text-sm text-muted">
        {candidates.length === 1
          ? 'Vincular traz capa, gêneros e data oficiais. Você confere antes.'
          : 'Há mais de uma versão com esse nome. Escolha a sua; você confere antes.'}
      </p>
      <ul className="flex flex-col divide-y divide-border">
        {candidates.map((candidate) => (
          <li key={candidate.externalId} className="flex items-center gap-3 py-2">
            <CoverImage
              title={candidate.title}
              url={candidate.coverUrl}
              className="w-10 shrink-0"
            />
            <p className="min-w-0 flex-1 text-sm">
              {candidateLabel(candidate)}
              {KIND_LABELS[candidate.kind] && (
                <span className="text-muted"> · {KIND_LABELS[candidate.kind]}</span>
              )}
            </p>
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Ver o que muda com ${candidateLabel(candidate)}`}
              onClick={() => {
                setTarget(candidate);
              }}
            >
              Ver o que muda
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2">
        <IgdbAttribution />
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setDismissed(true);
          }}
        >
          Não é nenhum desses
        </Button>
      </div>
      {target && (
        <LinkDialog
          item={item}
          candidate={target}
          onClose={() => {
            setTarget(null);
          }}
        />
      )}
    </section>
  );
}
