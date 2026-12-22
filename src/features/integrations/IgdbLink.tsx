import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { linkManualToExternal, resolveExternalGame } from '../../application/catalog/external-game';
import { isCatalogFailure, type ExternalCandidate } from '../../domain/catalog/types';
import {
  LINK_MESSAGES,
  type IgdbSuggestion,
  type ImportSummary,
  type ManualGame,
  type ReviewEntry,
} from '../../domain/integrations/types';
import { uuidv7 } from '../../shared/id';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { CoverImage } from '../../shared/ui/CoverImage';
import { FormError } from '../../shared/ui/FormError';
import { Input } from '../../shared/ui/Input';
import { useDependencies } from '../core/dependencies-context';
import { useExternalSearch } from '../library/catalog-queries';
import { ExternalResults, IgdbAttribution } from '../library/components/ExternalResults';
import { integrationKeys } from './integration-queries';
import { LIMIT_WAIT_SECONDS, limitMessage } from '../../domain/integrations/batch';

type RunKind = 'search' | 'accept';

interface Progress {
  kind: RunKind;
  done: number;
  total: number;
}

/**
 * Lotes sequenciais contra a função `import-link` (ADR-065). O estado vive no servidor: se a página
 * fechar ou o IGDB cair, é só continuar. Sem chamadas em paralelo; "Pausar" para entre dois lotes.
 */
function useBatchRunner(accountId: string) {
  const { integrations } = useDependencies();
  const queryClient = useQueryClient();
  const stop = useRef(false);
  const paused = () => stop.current;
  const [progress, setProgress] = useState<Progress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [finished, setFinished] = useState<string | null>(null);

  /**
   * Espera o limite de buscas passar, com a contagem na tela ("312 de 1.474 procurados · continua em
   * 1 min · você pode sair desta tela"). Devolve false se o dono pausou.
   */
  const waitLimit = async (kind: RunKind, done: number, total: number) => {
    for (let left = LIMIT_WAIT_SECONDS; left > 0; left -= 1) {
      if (paused()) {
        setMessage('Pausado. O que já foi ligado ficou salvo; continue quando quiser.');
        return false;
      }
      setMessage(limitMessage(kind, done, total, left));
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    setMessage(null);
    return !paused();
  };

  const run = async (kind: RunKind, total: number) => {
    stop.current = false;
    setMessage(null);
    setFinished(null);
    setProgress({ kind, done: 0, total });
    let done = 0;
    try {
      for (;;) {
        const outcome =
          kind === 'search'
            ? await integrations.igdbSearchBatch(accountId)
            : await integrations.igdbAcceptHigh(accountId);
        if (outcome.status === 'rate_limited') {
          // Limite de buscas (14.3C): espera e continua sozinho; o progresso está no servidor.
          if (!(await waitLimit(kind, done, total))) break;
          continue;
        }
        done += outcome.processed;
        setProgress({ kind, done: Math.min(done, total), total });
        await queryClient.invalidateQueries({ queryKey: integrationKeys.all });
        if (outcome.status === 'unavailable') {
          setMessage(LINK_MESSAGES[outcome.reason]);
          break;
        }
        if (outcome.remaining === 0) {
          setFinished(
            kind === 'search'
              ? 'Pronto: a busca no IGDB terminou. Confira as abas "Já ligados" e "Sugestões".'
              : 'Pronto: as sugestões de alta confiança foram aceitas.',
          );
          break;
        }
        if (outcome.processed === 0 || paused()) {
          setMessage(
            paused()
              ? 'Pausado. O que já foi ligado ficou salvo; continue quando quiser.'
              : LINK_MESSAGES.unstable,
          );
          break;
        }
      }
    } catch {
      setMessage('Sem conexão agora. O que já foi ligado ficou salvo; tente de novo depois.');
    } finally {
      setProgress(null);
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all });
    }
  };

  return {
    progress,
    message,
    finished,
    start: (kind: RunKind, total: number) => void run(kind, total),
    pause: () => {
      stop.current = true;
    },
  };
}

/** "Procurar no IGDB os N jogos sem par" e "Aceitar as sugestões de alta confiança". */
export function IgdbSearchPanel({
  accountId,
  summary,
}: {
  accountId: string;
  summary: ImportSummary;
}) {
  const runner = useBatchRunner(accountId);
  const [confirming, setConfirming] = useState(false);
  const running = runner.progress !== null;
  if (
    summary.igdbPending === 0 &&
    summary.highConfidence === 0 &&
    !running &&
    !runner.message &&
    !runner.finished
  ) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      {summary.igdbPending > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">
            Os jogos sem par podem ser procurados no IGDB: traz capa, gêneros e ano. Com o código da
            loja (Steam, GOG) o vínculo é certo; sem ele, o IGDB só <strong>sugere</strong> por
            título e ano e você confirma. Nada entra na sua biblioteca sem a importação.
          </p>
          <div>
            <Button
              disabled={running}
              onClick={() => {
                runner.start('search', summary.igdbPending);
              }}
            >
              Procurar no IGDB os {String(summary.igdbPending)} jogos sem par
            </Button>
          </div>
        </div>
      )}
      {summary.highConfidence > 0 && !running && (
        <div className="flex flex-col gap-2">
          {!confirming ? (
            <div>
              <Button
                variant="secondary"
                onClick={() => {
                  setConfirming(true);
                }}
              >
                Aceitar as {String(summary.highConfidence)} sugestões de alta confiança
              </Button>
            </div>
          ) : (
            <div role="group" aria-label="Confirmar alta confiança" className="flex flex-col gap-2">
              <p className="text-sm">
                Vou aceitar <strong>{String(summary.highConfidence)}</strong> sugestões em que o
                título é idêntico e o ano é igual. Cada jogo entra no catálogo e fica ligado; você
                ainda escolhe o que importar depois.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => {
                    setConfirming(false);
                    runner.start('accept', summary.highConfidence);
                  }}
                >
                  Aceitar {String(summary.highConfidence)}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setConfirming(false);
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      {runner.progress && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" aria-live="polite" className="text-sm">
            {runner.progress.kind === 'search' ? 'Procurando no IGDB' : 'Aceitando sugestões'}:{' '}
            {String(runner.progress.done)} de {String(runner.progress.total)}…
          </p>
          <Button size="sm" variant="ghost" onClick={runner.pause}>
            Pausar
          </Button>
        </div>
      )}
      {runner.message && (
        <p role="status" className="text-sm text-muted">
          {runner.message}
        </p>
      )}
      {runner.finished && (
        <p role="status" className="text-sm text-success">
          {runner.finished}
        </p>
      )}
      <IgdbAttribution />
    </div>
  );
}

function yearText(year: number | null | undefined) {
  return year ? String(year) : 'ano não informado';
}

/** Lado a lado: o que você tem × o candidato do IGDB (ADR-065). A fonte não traz capa: usamos a gerada. */
export function SideBySide({
  title,
  year,
  label,
  igdb,
}: {
  title: string;
  year: number | null;
  label: string;
  igdb: IgdbSuggestion;
}) {
  return (
    <div
      role="group"
      aria-label={`Comparar ${title} com o IGDB`}
      className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3 text-sm"
    >
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted">{label}</p>
        <CoverImage title={title} url={null} className="w-16" />
        <p className="font-medium">{title}</p>
        <p className="text-muted">{yearText(year)}</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted">No IGDB</p>
        <CoverImage title={igdb.title} url={igdb.coverUrl} className="w-16" />
        <p className="font-medium">{igdb.title}</p>
        <p className="text-muted">{yearText(igdb.year)}</p>
      </div>
    </div>
  );
}

/** Busca à mão no IGDB para uma entrada: escolher liga e importa o jogo para o catálogo. */
export function IgdbPicker({ entry, onDone }: { entry: ReviewEntry; onDone: () => void }) {
  const { catalog, integrations } = useDependencies();
  const queryClient = useQueryClient();
  const [term, setTerm] = useState(entry.title);
  const [query, setQuery] = useState(entry.title);
  const search = useExternalSearch(query, { year: entry.releaseYear ?? undefined });
  const choose = useMutation({
    mutationFn: async (candidate: ExternalCandidate) => {
      const { gameId } = await resolveExternalGame(catalog, candidate);
      await integrations.resolveEntry(entry.id, 'link', gameId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all });
      onDone();
    },
  });
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(term.trim());
        }}
      >
        <label className="flex flex-1 flex-col gap-1 text-sm">
          Buscar no IGDB
          <Input
            value={term}
            onChange={(event) => {
              setTerm(event.target.value);
            }}
          />
        </label>
        <Button type="submit" variant="secondary" loading={search.isFetching}>
          Buscar
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Fechar
        </Button>
      </form>
      {search.data?.status === 'unavailable' && (
        <p className="text-sm text-muted">{LINK_MESSAGES[search.data.reason]}</p>
      )}
      {search.data?.status === 'ok' && search.data.results.length === 0 && (
        <p className="text-sm text-muted">Nada encontrado com esse nome.</p>
      )}
      {search.data?.status === 'ok' && search.data.results.length > 0 && (
        <ExternalResults
          results={search.data.results}
          onChoose={(candidate) => {
            choose.mutate(candidate);
          }}
        />
      )}
      <FormError
        message={
          choose.isError
            ? isCatalogFailure(choose.error) && choose.error.code === 'unavailable'
              ? LINK_MESSAGES.unstable
              : 'Não foi possível ligar agora. Nada mudou; tente de novo.'
            : null
        }
      />
    </div>
  );
}

/** Ações de uma sugestão do IGDB: "É este", "Não é", "Buscar outro". */
export function IgdbSuggestionActions({ entry }: { entry: ReviewEntry }) {
  const { integrations } = useDependencies();
  const queryClient = useQueryClient();
  const [picking, setPicking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: integrationKeys.all });
  const accept = useMutation({
    mutationFn: () => integrations.igdbAcceptEntry(entry.id),
    onSuccess: async (outcome) => {
      if (outcome.status === 'ok') {
        setNote(null);
      } else if (outcome.status === 'unavailable') {
        setNote(LINK_MESSAGES[outcome.reason]);
      } else if (outcome.status === 'rate_limited') {
        setNote(LINK_MESSAGES.rate_limited);
      } else {
        setNote('O IGDB não tem mais esse jogo. Use "Buscar outro" ou "Não é".');
      }
      await refresh();
    },
  });
  const reject = useMutation({
    mutationFn: () => integrations.igdbReject(entry.id),
    onSuccess: refresh,
  });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          loading={accept.isPending}
          onClick={() => {
            accept.mutate();
          }}
        >
          É este
        </Button>
        <Button
          size="sm"
          variant="secondary"
          loading={reject.isPending}
          onClick={() => {
            reject.mutate();
          }}
        >
          Não é
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setPicking((value) => !value);
          }}
        >
          Buscar outro
        </Button>
      </div>
      {note && <p className="text-sm text-muted">{note}</p>}
      <FormError
        message={
          accept.isError || reject.isError
            ? 'Não foi possível concluir agora. Seus dados estão seguros; tente de novo.'
            : null
        }
      />
      {picking && (
        <IgdbPicker
          entry={entry}
          onDone={() => {
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}

const MANUAL_PAGE = 10;

interface ManualRow {
  game: ManualGame;
  candidate: IgdbSuggestion | null;
  state: 'idle' | 'linking' | 'linked';
}

/**
 * Jogos manuais que o dono já tem: procurar no IGDB e ligar pela fusão existente (auditada e
 * reversível). Nada é ligado sem o "É este".
 */
export function ManualGamesPanel({ autoStart = false }: { autoStart?: boolean } = {}) {
  const { integrations, catalog, game } = useDependencies();
  const queryClient = useQueryClient();
  const manual = useQuery({
    queryKey: [...integrationKeys.all, 'manual-games'],
    queryFn: () => integrations.manualGames(200, 0),
  });
  const [rows, setRows] = useState<ManualRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);
  const games = manual.data ?? [];

  const search = async () => {
    setBusy(true);
    setMessage(null);
    const found: ManualRow[] = [];
    try {
      for (let start = 0; start < games.length; start += MANUAL_PAGE) {
        const chunk = games.slice(start, start + MANUAL_PAGE);
        const outcome = await integrations.igdbSuggest(
          chunk.map((item) => ({ key: item.gameId, title: item.title, year: item.year })),
        );
        if (outcome.status !== 'ok') {
          setMessage(
            outcome.status === 'rate_limited'
              ? LINK_MESSAGES.rate_limited
              : LINK_MESSAGES[outcome.reason],
          );
          break;
        }
        for (const item of chunk) {
          const candidate =
            outcome.results.find((result) => result.key === item.gameId)?.candidate ?? null;
          found.push({ game: item, candidate, state: 'idle' });
        }
        setRows(found.filter((row) => row.candidate));
      }
    } catch {
      setMessage('Sem conexão agora. Nada mudou; tente de novo depois.');
    } finally {
      setRows(found.filter((row) => row.candidate));
      if (found.length > 0 && found.every((row) => !row.candidate)) {
        setMessage('O IGDB não sugeriu nenhum vínculo para os seus jogos manuais.');
      }
      setBusy(false);
    }
  };

  // Aberto pelo aviso da Biblioteca: já procura, sem exigir um segundo clique.
  const ready = games.length > 0;
  useEffect(() => {
    if (autoStart && ready && !started.current) {
      started.current = true;
      void search();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dispara uma vez, quando a lista chega
  }, [autoStart, ready]);

  if (games.length === 0) {
    return null;
  }

  const link = async (row: ManualRow) => {
    if (!row.candidate) return;
    const gameId = row.game.gameId;
    setRows((current) =>
      (current ?? []).map((item) =>
        item.game.gameId === gameId ? { ...item, state: 'linking' } : item,
      ),
    );
    try {
      await linkManualToExternal(
        catalog,
        game,
        uuidv7(),
        { gameId, userGameId: row.game.userGameId },
        { source: 'IGDB', externalId: row.candidate.id },
        'manual',
      );
      setRows((current) =>
        (current ?? []).map((item) =>
          item.game.gameId === gameId ? { ...item, state: 'linked' } : item,
        ),
      );
      await queryClient.invalidateQueries();
    } catch (error) {
      setRows((current) =>
        (current ?? []).map((item) =>
          item.game.gameId === gameId ? { ...item, state: 'idle' } : item,
        ),
      );
      setMessage(
        isCatalogFailure(error) && error.code === 'unavailable'
          ? LINK_MESSAGES.unstable
          : 'Não foi possível ligar agora. Nada mudou; tente de novo.',
      );
    }
  };

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-xl">Jogos criados à mão</h2>
      <p className="text-sm text-muted">
        Você tem {String(games.length)} jogos cadastrados à mão. Dá para procurá-los no IGDB e ligar
        ao catálogo: a capa, os gêneros e o ano passam a vir de lá, e a sua jornada, o status e as
        notas continuam com você. A ligação usa a fusão que pode ser desfeita na página do jogo.
      </p>
      <div>
        <Button variant="secondary" loading={busy} onClick={() => void search()}>
          Procurar no IGDB
        </Button>
      </div>
      {message && (
        <p role="status" className="text-sm text-muted">
          {message}
        </p>
      )}
      {rows && rows.length > 0 && (
        <ul aria-label="Sugestões para jogos manuais" className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.game.gameId} className="flex flex-col gap-2">
              {row.candidate && (
                <SideBySide
                  title={row.game.title}
                  year={row.game.year}
                  label="Jogo criado à mão"
                  igdb={row.candidate}
                />
              )}
              <div>
                {row.state === 'linked' ? (
                  <p role="status" className="text-sm text-success">
                    Ligado ao IGDB. Dá para desfazer na página do jogo.
                  </p>
                ) : (
                  <Button
                    size="sm"
                    loading={row.state === 'linking'}
                    onClick={() => void link(row)}
                  >
                    É este
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <IgdbAttribution />
    </Card>
  );
}
