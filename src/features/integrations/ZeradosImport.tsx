import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type ChangeEvent } from 'react';

import { resolveExternalGame } from '../../application/catalog/external-game';
import {
  LINK_MESSAGES,
  type CompletionImportRow,
  type CompletionRowResult,
  type IgdbSuggestion,
} from '../../domain/integrations/types';
import {
  ZERADOS_BATCH_SIZE,
  ZERADOS_FIELDS,
  ZERADOS_MAX_BYTES,
  guessMapping,
  mapRows,
  parseCsv,
  type ColumnMapping,
  type ParsedTable,
  type ZeradosRow,
} from '../../domain/integrations/zerados';
import { uuidv7 } from '../../shared/id';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { Select } from '../../shared/ui/Select';
import { Textarea } from '../../shared/ui/Textarea';
import { useDependencies } from '../core/dependencies-context';
import { integrationKeys } from './integration-queries';

const STATUS_TEXT: Record<CompletionRowResult['status'], string> = {
  FOUND: 'Na sua biblioteca',
  SUGGESTED: 'Sugestão do catálogo',
  NOT_FOUND: 'Não encontrado',
  DUPLICATE: 'Já registrada',
  IMPORTED: 'Importada',
  SKIPPED: 'Não importada',
};

function dateText(row: ZeradosRow) {
  if (row.precision === 'UNKNOWN' || !row.date) return 'sem data';
  if (row.precision === 'YEAR') return row.date.slice(0, 4);
  if (row.precision === 'MONTH') return `${row.date.slice(5, 7)}/${row.date.slice(0, 4)}`;
  return `${row.date.slice(8, 10)}/${row.date.slice(5, 7)}/${row.date.slice(0, 4)}`;
}

interface Decision {
  link: boolean;
  create: boolean;
}

/** Planilha de zerados (Fase 12D, ADR-063): mapeia colunas, mostra a prévia linha a linha e só então grava. */
export function ZeradosImport() {
  const { integrations, catalog } = useDependencies();
  const queryClient = useQueryClient();
  const [igdbFound, setIgdbFound] = useState<Record<number, IgdbSuggestion>>({});
  const [picked, setPicked] = useState<Record<number, { gameId: string }>>({});
  const [igdbBusy, setIgdbBusy] = useState(false);
  const [igdbMessage, setIgdbMessage] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [table, setTable] = useState<ParsedTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [mapped, setMapped] = useState<ReturnType<typeof mapRows> | null>(null);
  const [preview, setPreview] = useState<CompletionRowResult[] | null>(null);
  const [decisions, setDecisions] = useState<Record<number, Decision>>({});
  const [done, setDone] = useState<CompletionRowResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setTable(null);
    setMapped(null);
    setPreview(null);
    setDone(null);
    setError(null);
    setDecisions({});
    setIgdbFound({});
    setPicked({});
    setIgdbMessage(null);
  };

  const readText = (value: string, bytes: number) => {
    reset();
    const parsed = parseCsv(value, bytes);
    setTable(parsed);
    if (!parsed.fatal) setMapping(guessMapping(parsed.headers));
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > ZERADOS_MAX_BYTES) {
      reset();
      setTable({ headers: [], rows: [], fatal: 'O arquivo é grande demais (limite de 2 MB).' });
      return;
    }
    const content = await file.text();
    setText('');
    readText(content, file.size);
  };

  const rowsByLine = useMemo(
    () => new Map((mapped?.rows ?? []).map((row) => [row.line, row])),
    [mapped],
  );

  const toImportRows = (results: CompletionRowResult[]): CompletionImportRow[] =>
    results.flatMap((result) => {
      const row = rowsByLine.get(result.line);
      if (!row) return [];
      const decision = decisions[result.line];
      return [
        {
          ...row,
          gameId: decision?.link ? (picked[result.line]?.gameId ?? result.gameId) : null,
          create: decision?.create ?? false,
        },
      ];
    });

  const showPreview = async () => {
    if (!table || table.fatal) return;
    setBusy(true);
    setError(null);
    try {
      const result = mapRows(table.rows, mapping);
      setMapped(result);
      const results: CompletionRowResult[] = [];
      for (let start = 0; start < result.rows.length; start += ZERADOS_BATCH_SIZE) {
        results.push(
          ...(await integrations.previewCompletions(
            result.rows.slice(start, start + ZERADOS_BATCH_SIZE),
          )),
        );
      }
      setPreview(results);
      // Padrão: jogos novos entram como Concluído (declarado aqui); sugestões do catálogo esperam o dono.
      setDecisions(
        Object.fromEntries(
          results.map((item) => [item.line, { link: false, create: item.status === 'NOT_FOUND' }]),
        ),
      );
    } catch {
      setError('Não foi possível ler a planilha agora. Nada foi gravado; tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  const willImport = (item: CompletionRowResult) => {
    const decision = decisions[item.line];
    if (item.status === 'FOUND') return true;
    if (item.status === 'SUGGESTED') return decision?.link ?? false;
    if (item.status === 'NOT_FOUND') {
      return (decision?.create ?? false) || ((decision?.link ?? false) && item.line in picked);
    }
    return false;
  };
  const importCount = (preview ?? []).filter(willImport).length;

  const commit = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const runId = uuidv7();
      const importRows = toImportRows(preview);
      const results: CompletionRowResult[] = [];
      for (let start = 0; start < importRows.length; start += ZERADOS_BATCH_SIZE) {
        results.push(
          ...(await integrations.commitCompletions(
            importRows.slice(start, start + ZERADOS_BATCH_SIZE),
            runId,
          )),
        );
      }
      setDone(results);
      setPreview(null);
      await queryClient.invalidateQueries();
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all });
    } catch {
      setError('Não foi possível importar agora. Confira a prévia e tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  const notFound = (preview ?? []).filter(
    (item) => item.status === 'NOT_FOUND' && !(item.line in igdbFound),
  );

  /** Procura no IGDB as linhas não encontradas: só sugere; escolher importa o jogo para o catálogo. */
  const searchIgdb = async () => {
    setIgdbBusy(true);
    setIgdbMessage(null);
    try {
      const found: Record<number, IgdbSuggestion> = {};
      for (let start = 0; start < notFound.length; start += 10) {
        const chunk = notFound.slice(start, start + 10);
        const outcome = await integrations.igdbSuggest(
          chunk.map((item) => {
            const row = rowsByLine.get(item.line);
            const year =
              row?.date && row.precision !== 'UNKNOWN' ? Number(row.date.slice(0, 4)) : null;
            return { key: String(item.line), title: item.title, year };
          }),
        );
        if (outcome.status !== 'ok') {
          setIgdbMessage(
            outcome.status === 'rate_limited'
              ? LINK_MESSAGES.rate_limited
              : LINK_MESSAGES[outcome.reason],
          );
          break;
        }
        for (const result of outcome.results) {
          if (result.candidate) found[Number(result.key)] = result.candidate;
        }
        setIgdbFound((current) => ({ ...current, ...found }));
      }
      if (Object.keys(found).length === 0) {
        setIgdbMessage((current) => current ?? 'O IGDB não sugeriu nenhum jogo para essas linhas.');
      }
    } catch {
      setIgdbMessage('Sem conexão agora. Nada foi alterado; tente de novo depois.');
    } finally {
      setIgdbBusy(false);
    }
  };

  const pickIgdb = async (line: number, candidate: IgdbSuggestion, checked: boolean) => {
    if (!checked) {
      setPicked((current) =>
        Object.fromEntries(Object.entries(current).filter(([key]) => key !== String(line))),
      );
      setDecision(line, { link: false });
      return;
    }
    try {
      const { gameId } = await resolveExternalGame(catalog, {
        source: 'IGDB',
        externalId: candidate.id,
      });
      setPicked((current) => ({ ...current, [line]: { gameId } }));
      setDecision(line, { link: true, create: false });
    } catch {
      setIgdbMessage(LINK_MESSAGES.unstable);
    }
  };

  const setDecision = (line: number, patch: Partial<Decision>) => {
    setDecisions((current) => ({
      ...current,
      [line]: { link: false, create: false, ...current[line], ...patch },
    }));
  };

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="font-display text-xl">Planilha de zerados (CSV)</h2>
      <p className="text-sm text-muted">
        Exporte a planilha como CSV (ou cole as linhas). Cada linha vira uma conclusão{' '}
        <em>depois</em> da sua confirmação, sem XP. Jogos que você ainda não tem entram como{' '}
        <strong>Concluído</strong>, e você declara isso aqui. Datas podem ser completas, mês/ano ou
        só o ano.
      </p>
      <label className="flex flex-col gap-1 text-sm">
        Arquivo CSV
        <input
          type="file"
          accept=".csv,text/csv,text/plain"
          aria-label="Arquivo CSV de zerados"
          onChange={(event) => void onFile(event)}
          className="text-sm"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Ou cole a planilha aqui (com a linha de cabeçalho)
        <Textarea
          rows={4}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </label>
      <div>
        <Button
          variant="secondary"
          disabled={text.trim() === ''}
          onClick={() => {
            readText(text, new Blob([text]).size);
          }}
        >
          Ler o texto colado
        </Button>
      </div>
      {table?.fatal && <FormError message={table.fatal} />}
      {table && !table.fatal && (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            {String(table.rows.length)} linhas lidas. Diga qual coluna é cada informação:
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {ZERADOS_FIELDS.map(({ field, label, required }) => (
              <label key={field} className="flex flex-col gap-1 text-sm">
                {label}
                <Select
                  value={mapping[field] === undefined ? '' : String(mapping[field])}
                  onChange={(event) => {
                    const rest = Object.fromEntries(
                      Object.entries(mapping).filter(([key]) => key !== field),
                    ) as ColumnMapping;
                    const value = event.target.value;
                    const next: ColumnMapping =
                      value === '' ? rest : { ...rest, [field]: Number(value) };
                    setMapping(next);
                    setPreview(null);
                  }}
                >
                  <option value="">{required ? 'Escolha a coluna' : 'Não tenho'}</option>
                  {table.headers.map((header, index) => (
                    <option key={`${String(index)}-${header}`} value={String(index)}>
                      {header || `Coluna ${String(index + 1)}`}
                    </option>
                  ))}
                </Select>
              </label>
            ))}
          </div>
          <div>
            <Button
              loading={busy}
              disabled={mapping.title === undefined}
              onClick={() => void showPreview()}
            >
              Ver a prévia
            </Button>
          </div>
        </div>
      )}
      {mapped && mapped.problems.length > 0 && (
        <div className="text-sm">
          <p>{String(mapped.problems.length)} linhas não entram:</p>
          <ul aria-label="Linhas com problema" className="list-disc pl-5 text-muted">
            {mapped.problems.slice(0, 8).map((problem) => (
              <li key={problem.line}>
                Linha {String(problem.line)}: {problem.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      {preview && (
        <div className="flex flex-col gap-3">
          {notFound.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" loading={igdbBusy} onClick={() => void searchIgdb()}>
                Procurar no IGDB as {String(notFound.length)} linhas não encontradas
              </Button>
              <p className="text-xs text-muted">
                O IGDB só sugere; você escolhe. Nada é importado sem a sua confirmação.
              </p>
            </div>
          )}
          {igdbMessage && (
            <p role="status" className="text-sm text-muted">
              {igdbMessage}
            </p>
          )}
          <ul aria-label="Prévia das conclusões" className="divide-y divide-border text-sm">
            {preview.map((item) => {
              const row = rowsByLine.get(item.line);
              return (
                <li key={item.line} className="flex flex-col gap-1 py-2">
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{item.title}</span>
                    <span className="text-muted">
                      {row ? dateText(row) : ''} · {STATUS_TEXT[item.status]}
                    </span>
                  </p>
                  {item.status === 'DUPLICATE' && (
                    <p className="text-muted">
                      Essa conclusão já está registrada; não será repetida.
                    </p>
                  )}
                  {item.status === 'SUGGESTED' && (
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="size-4 accent-accent"
                        checked={decisions[item.line]?.link ?? false}
                        onChange={(event) => {
                          setDecision(item.line, { link: event.target.checked });
                        }}
                      />
                      É o jogo {item.gameTitle ?? ''} do catálogo (entra como Concluído)
                    </label>
                  )}
                  {item.status === 'NOT_FOUND' && igdbFound[item.line] && (
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="size-4 accent-accent"
                        checked={item.line in picked}
                        onChange={(event) => {
                          const candidate = igdbFound[item.line];
                          if (candidate) void pickIgdb(item.line, candidate, event.target.checked);
                        }}
                      />
                      É o jogo {igdbFound[item.line]?.title}
                      {igdbFound[item.line]?.year
                        ? ` (${String(igdbFound[item.line]?.year)})`
                        : ''}{' '}
                      do IGDB (entra como Concluído)
                    </label>
                  )}
                  {item.status === 'NOT_FOUND' && (
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="size-4 accent-accent"
                        checked={decisions[item.line]?.create ?? false}
                        onChange={(event) => {
                          setPicked((current) =>
                            Object.fromEntries(
                              Object.entries(current).filter(([key]) => key !== String(item.line)),
                            ),
                          );
                          setDecision(item.line, { create: event.target.checked, link: false });
                        }}
                      />
                      Adicionar à biblioteca como Concluído (jogo manual)
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
          <div>
            <Button loading={busy} disabled={importCount === 0} onClick={() => void commit()}>
              Importar {String(importCount)} conclusões
            </Button>
          </div>
        </div>
      )}
      <FormError message={error} />
      {done && (
        <p role="status" className="text-sm text-success">
          Pronto: {String(done.filter((item) => item.status === 'IMPORTED').length)} conclusões
          importadas, {String(done.filter((item) => item.status === 'DUPLICATE').length)} já estavam
          registradas. Veja em Zerados. Dá para desfazer logo abaixo.
        </p>
      )}
    </Card>
  );
}
