import type { ReactNode } from 'react';
import { Link } from 'react-router';

import {
  isCatalogFailure,
  type ExternalCandidate,
  type ExternalResult,
} from '../../../domain/catalog/types';
import type { GameSearchResult } from '../../../domain/library/types';
import { Button } from '../../../shared/ui/Button';
import { CoverImage } from '../../../shared/ui/CoverImage';
import { FormError } from '../../../shared/ui/FormError';
import { Input } from '../../../shared/ui/Input';
import { Spinner } from '../../../shared/ui/Spinner';
import { useExternalSearch } from '../catalog-queries';
import { RELATION_LABELS, yearOf } from '../labels';
import { useGameSearch } from '../library-queries';
import { ExternalResults, IgdbAttribution } from './ExternalResults';

function SearchResults({
  label,
  results,
  onChoose,
  allowOwned,
}: {
  label: string;
  results: GameSearchResult[];
  onChoose: (game: GameSearchResult) => void;
  allowOwned?: boolean;
}) {
  return (
    <ul aria-label={label} className="flex flex-col divide-y divide-border">
      {results.map((game) => (
        <li key={game.id} className="flex items-center gap-4 py-3">
          <CoverImage title={game.title} url={game.coverUrl} className="w-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {game.title}
              {yearOf(game.firstRelease) && (
                <span className="ml-2 text-sm font-normal text-muted">
                  {yearOf(game.firstRelease)}
                </span>
              )}
            </p>
            <div className="mt-1 flex flex-wrap gap-2 text-xs">
              {game.isManual && (
                <span className="rounded-full border border-border-strong px-2 py-0.5 text-muted">
                  Cadastrado por você
                </span>
              )}
              {game.related.map((related) => (
                <span key={related.id} className="text-muted">
                  {related.direction === 'to'
                    ? `${RELATION_LABELS[related.relation] ?? 'relacionado'} de ${related.title}`
                    : `tem ${RELATION_LABELS[related.relation] ?? 'relacionado'}: ${related.title}`}
                </span>
              ))}
            </div>
          </div>
          {game.userGameId ? (
            <div className="flex items-center gap-3">
              <Link
                to={`/biblioteca/jogo/${game.userGameId}`}
                aria-label={`Abrir ${game.title} na biblioteca`}
                className="text-sm text-accent hover:underline"
              >
                Abrir
              </Link>
              {allowOwned && (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Adicionar ${game.title}`}
                  onClick={() => {
                    onChoose(game);
                  }}
                >
                  Adicionar
                </Button>
              )}
            </div>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Adicionar ${game.title}`}
              onClick={() => {
                onChoose(game);
              }}
            >
              Adicionar
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Três grupos (ADR-041): "Na sua biblioteca", "Catálogo" e "Do IGDB". Um
 * resultado do IGDB que já está no catálogo vai para o grupo do catálogo (ou da
 * biblioteca); se tiver edições que ainda não estão no catálogo, ele também
 * aparece no grupo do IGDB como cabeçalho delas ("Já no catálogo", sem botão).
 */
function groupResults(local: GameSearchResult[], external: ExternalResult[]) {
  const localIds = new Set(local.map((game) => game.id));
  const promoted: GameSearchResult[] = external.flatMap((result) =>
    result.catalogGameId && !localIds.has(result.catalogGameId)
      ? [
          {
            id: result.catalogGameId,
            title: result.title,
            firstRelease: result.firstRelease,
            coverUrl: result.coverUrl,
            trackingHint: result.trackingHint,
            isManual: false,
            userGameId: result.userGameId,
            related: [],
          },
        ]
      : [],
  );
  const all = [...local, ...promoted];
  return {
    inLibrary: all.filter((game) => game.userGameId),
    catalog: all.filter((game) => !game.userGameId),
    igdb: external.flatMap((result): ExternalResult[] => {
      const children = result.children.filter((child) => !child.catalogGameId);
      // Já no catálogo: só volta aqui como cabeçalho das edições que ainda não estão.
      return !result.catalogGameId || children.length > 0 ? [{ ...result, children }] : [];
    }),
  };
}

function ResultGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="text-xs font-medium uppercase tracking-wide text-muted">{title}</h2>
      {children}
    </section>
  );
}

/** O IGDB fora do ar não é erro: explica com calma e o resto da tela segue. */
function ExternalStatus({ search }: { search: ReturnType<typeof useExternalSearch> }) {
  if (search.isError) {
    const limited = isCatalogFailure(search.error) && search.error.code === 'rate_limited';
    return (
      <p className="text-sm text-muted">
        {limited
          ? 'Muitas buscas seguidas no IGDB. Espere um minuto; o catálogo continua aqui.'
          : 'Não foi possível buscar no IGDB agora. O catálogo e o cadastro manual continuam funcionando.'}
      </p>
    );
  }
  if (search.data?.status === 'unavailable') {
    return (
      <p className="text-sm text-muted">
        {search.data.reason === 'unconfigured'
          ? 'A busca no IGDB não está ligada neste ambiente. O catálogo e o cadastro manual funcionam normalmente.'
          : 'O IGDB não respondeu agora. Tente de novo em instantes; o catálogo e o cadastro manual continuam funcionando.'}
      </p>
    );
  }
  return null;
}

/**
 * Busca unificada (ADR-041): "Na sua biblioteca", "Catálogo" e "Do IGDB".
 * Usada para adicionar à biblioteca (Fase 4) e à wishlist (Fase 7B).
 */
export function GameSearchPanel({
  query,
  onQuery,
  onChoose,
  onChooseExternal,
  allowOwned,
}: {
  query: string;
  onQuery: (value: string) => void;
  onChoose: (game: GameSearchResult) => void;
  onChooseExternal: (candidate: ExternalCandidate) => void;
  /** Jogos que o usuário já tem continuam escolhíveis (wishlist, com aviso de repetido). */
  allowOwned?: boolean;
}) {
  const search = useGameSearch(query);
  const external = useExternalSearch(search.term);
  const groups = groupResults(
    search.data ?? [],
    external.data?.status === 'ok' ? external.data.results : [],
  );
  const searching = search.term.length >= 2;
  const fetching = searching && (search.isFetching || external.isFetching);
  const externalNotice = external.isError || external.data?.status === 'unavailable';
  const nothing =
    searching &&
    !fetching &&
    search.data !== undefined &&
    groups.inLibrary.length + groups.catalog.length + groups.igdb.length === 0;
  return (
    <>
      <label htmlFor="busca-jogo" className="text-sm font-medium">
        Buscar jogo
      </label>
      <Input
        id="busca-jogo"
        type="search"
        autoComplete="off"
        placeholder="Ex.: Hollow Knight"
        value={query}
        onChange={(event) => {
          onQuery(event.target.value);
        }}
      />
      <div aria-live="polite" className="flex flex-col gap-5">
        {fetching && <Spinner label="Buscando" />}
        {search.isError && (
          <FormError message="Não foi possível buscar no catálogo agora. Tente de novo em instantes." />
        )}
        {groups.inLibrary.length > 0 && (
          <ResultGroup title="Na sua biblioteca">
            <SearchResults
              label="Na sua biblioteca"
              results={groups.inLibrary}
              onChoose={onChoose}
              allowOwned={allowOwned}
            />
          </ResultGroup>
        )}
        {groups.catalog.length > 0 && (
          <ResultGroup title="Catálogo">
            <SearchResults label="Catálogo" results={groups.catalog} onChoose={onChoose} />
          </ResultGroup>
        )}
        {searching && (groups.igdb.length > 0 || externalNotice) && (
          <ResultGroup title="Do IGDB">
            <ExternalStatus search={external} />
            {groups.igdb.length > 0 && (
              <>
                <ExternalResults results={groups.igdb} onChoose={onChooseExternal} />
                <IgdbAttribution />
              </>
            )}
          </ResultGroup>
        )}
        {nothing && !externalNotice && (
          <p className="text-muted">Nada encontrado para “{search.term}”.</p>
        )}
      </div>
    </>
  );
}
