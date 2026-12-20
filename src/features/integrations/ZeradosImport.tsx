import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type ChangeEvent } from 'react';

import { resolveExternalGame } from '../../application/catalog/external-game';
import {
  LINK_MESSAGES,
  type CompletionFill,
  type CompletionImportRow,
  type CompletionRowResult,
  type IgdbSuggestion,
} from '../../domain/integrations/types';
import {
  ZERADOS_BATCH_SIZE,
  ZERADOS_FIELDS,
  ZERADOS_MAX_BYTES,
  ZERADOS_TEMPLATE_CSV,
  KIND_LABELS,
  PREVIEW_BUCKET_LABELS,
  booleanColumns,
  guessMapping,
  mapRows,
  parseCsv,
  previewSummary,
  type ColumnMapping,
  type ParsedTable,
  type PreviewBucket,
  summarizeCompletions,
  type ZeradosRow,
} from '../../domain/integrations/zerados';
import { formatRating } from '../../domain/library/rating';
import { formatDuration } from '../../shared/format';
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
  COMPLETABLE: 'Já registrada — completar dados',
  IMPORTED: 'Importada',
  UPDATED: 'Dados completados',
  SKIPPED: 'Não importada',
};

/** Quantas linhas da prévia aparecem de cada vez (300 linhas cabem sem travar a tela). */
const PAGE_SIZE = 100;

function dateText(row: ZeradosRow) {
  if (row.precision === 'UNKNOWN' || !row.date) return 'sem data';
  if (row.precision === 'YEAR') return row.date.slice(0, 4);
  if (row.precision === 'MONTH') return `${row.date.slice(5, 7)}/${row.date.slice(0, 4)}`;
  return `${row.date.slice(8, 10)}/${row.date.slice(5, 7)}/${row.date.slice(0, 4)}`;
}

interface Decision {
  link: boolean;
  create: boolean;
  /** Marcar como Concluído um jogo que já está na biblioteca (declarado aqui). */
  mark: boolean;
  /** Modo escolhido na prévia (companheiros); sem escolha vale o da planilha ou o sugerido. */
  mode?: ZeradosRow['mode'];
}

const FILL_LABELS: Record<CompletionFill, string> = {
  duration: 'tempo',
  rating: 'nota',
  kind: 'tipo',
  mode: 'modo (co-op)',
  platform: 'plataforma',
  note: 'observação',
  partners: 'parceiros',
  difficulty: 'dificuldade',
};

const STATUS_NAMES: Record<string, string> = {
  BACKLOG: 'Na fila',
  PLAYING: 'Jogando',
  ON_HOLD: 'Em pausa',
  DROPPED: 'Abandonado',
  COMPLETED: 'Concluído',
};

type Filter = 'all' | 'suggestion' | 'ready' | 'registered' | 'skipped';

const FILTER_LABELS: Record<Filter, string> = {
  all: 'Todas',
  suggestion: 'Para conferir',
  ready: 'Prontas',
  registered: 'Já registradas',
  skipped: 'Ficam de fora',
};

const nameKey = (name: string) => name.toLocaleLowerCase('pt-BR');

function downloadTemplate() {
  const url = URL.createObjectURL(
    new Blob(['\uFEFF' + ZERADOS_TEMPLATE_CSV], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'modelo-jogos-zerados.csv';
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Planilha de zerados (Fase 12D, ADR-063; planilhas reais na 14.3A, ADR-075): mapeia colunas, mostra a
 * prévia com o resumo por situação e só então grava. Replays (o mesmo jogo em várias linhas) decidem
 * juntos: confirmar o jogo de uma linha vale para as outras do mesmo jogo.
 */
export function ZeradosImport() {
  const { integrations, catalog, library } = useDependencies();
  const queryClient = useQueryClient();
  const [igdbFound, setIgdbFound] = useState<Record<number, IgdbSuggestion>>({});
  const [picked, setPicked] = useState<Record<number, { gameId: string }>>({});
  const [igdbBusy, setIgdbBusy] = useState(false);
  const [igdbMessage, setIgdbMessage] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [table, setTable] = useState<ParsedTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [extras, setExtras] = useState<number[]>([]);
  const [mapped, setMapped] = useState<ReturnType<typeof mapRows> | null>(null);
  const [preview, setPreview] = useState<CompletionRowResult[] | null>(null);
  const [decisions, setDecisions] = useState<Record<number, Decision>>({});
  const [createPlatform, setCreatePlatform] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [done, setDone] = useState<CompletionRowResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const boxes = useMemo(() => (table ? booleanColumns(table.rows) : new Set<number>()), [table]);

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
    setCreatePlatform({});
    setFilter('all');
    setVisible(PAGE_SIZE);
  };

  const readText = (value: string, bytes: number) => {
    reset();
    const parsed = parseCsv(value, bytes);
    setTable(parsed);
    setExtras([]);
    if (!parsed.fatal) setMapping(guessMapping(parsed.headers, parsed.rows));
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
  const repeated = useMemo(
    () => (mapped?.rows ?? []).filter((row) => row.repeatOf !== undefined),
    [mapped],
  );
  /** Plataformas sem par no catálogo: nome → quantas linhas (a prévia oferece criar cada uma). */
  const unknownPlatforms = useMemo(() => {
    const names = new Map<string, { name: string; count: number }>();
    for (const row of mapped?.rows ?? []) {
      if (!row.platformName || row.repeatOf !== undefined) continue;
      const key = nameKey(row.platformName);
      const entry = names.get(key) ?? { name: row.platformName, count: 0 };
      entry.count += 1;
      names.set(key, entry);
    }
    return [...names.entries()];
  }, [mapped]);

  /** Linhas da prévia do mesmo jogo (replays) e com a mesma situação: decidem juntas. */
  const sameGame = (line: number, results: CompletionRowResult[] = preview ?? []) => {
    const key = rowsByLine.get(line)?.groupKey;
    const status = results.find((item) => item.line === line)?.status;
    if (key === undefined) return [line];
    return results
      .filter((item) => item.status === status && rowsByLine.get(item.line)?.groupKey === key)
      .map((item) => item.line);
  };

  /** "Marcar como Concluído" só vale para jogo já na biblioteca que ainda não está Concluído. */
  const willMark = (item: CompletionRowResult) =>
    item.inLibrary && item.statusPending && (decisions[item.line]?.mark ?? true);

  const toImportRows = (
    results: CompletionRowResult[],
    platformIds: Map<string, string>,
  ): CompletionImportRow[] =>
    results.flatMap((result) => {
      const row = rowsByLine.get(result.line);
      if (!row) return [];
      const decision = decisions[result.line];
      const platformId = row.platformName ? platformIds.get(nameKey(row.platformName)) : undefined;
      return [
        {
          ...row,
          mode: decision?.mode ?? row.mode,
          platformId: platformId ?? null,
          gameId: decision?.link ? (picked[result.line]?.gameId ?? result.gameId) : null,
          create: decision?.create ?? false,
          markCompleted: willMark(result),
        },
      ];
    });

  const showPreview = async () => {
    if (!table || table.fatal) return;
    setBusy(true);
    setError(null);
    setFilter('all');
    setVisible(PAGE_SIZE);
    try {
      const result = mapRows(table.rows, mapping, undefined, { headers: table.headers, extras });
      setMapped(result);
      // A linha repetida (mesmo jogo, data e precisão) não vai ao servidor.
      const toSend = result.rows.filter((row) => row.repeatOf === undefined);
      const results: CompletionRowResult[] = [];
      for (let start = 0; start < toSend.length; start += ZERADOS_BATCH_SIZE) {
        results.push(
          ...(await integrations.previewCompletions(
            toSend.slice(start, start + ZERADOS_BATCH_SIZE),
          )),
        );
      }
      setPreview(results);
      setCreatePlatform({});
      // Padrão: jogos novos entram como Concluído (declarado aqui) e os que já estão na biblioteca
      // viram Concluído; sugestões do catálogo esperam o dono.
      setDecisions(
        Object.fromEntries(
          results.map((item) => [
            item.line,
            { link: false, create: item.status === 'NOT_FOUND', mark: true },
          ]),
        ),
      );
      // Antes de oferecer "criar manual", procura no IGDB as linhas não encontradas.
      await searchIgdb(
        results.filter((item) => item.status === 'NOT_FOUND'),
        result.rows,
        results,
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
    if (item.status === 'COMPLETABLE') {
      return item.fills.length > 0 || item.gameRatingWillSet || willMark(item);
    }
    if (item.status === 'SUGGESTED') return decision?.link ?? false;
    if (item.status === 'NOT_FOUND') {
      return (decision?.create ?? false) || ((decision?.link ?? false) && item.line in picked);
    }
    return false;
  };

  const bucketOf = (item: CompletionRowResult): Exclude<PreviewBucket, 'problem'> => {
    if (item.status === 'SUGGESTED' && !(decisions[item.line]?.link ?? false)) return 'suggestion';
    if (item.status === 'NOT_FOUND' && igdbFound[item.line]) return 'suggestion';
    if (willImport(item)) return 'ready';
    if (item.status === 'DUPLICATE' || item.status === 'COMPLETABLE') return 'registered';
    return 'skipped';
  };

  const importCount = (preview ?? []).filter(willImport).length;
  /** Linhas da prévia por situação (filtros); o resumo soma os problemas e as repetidas. */
  const byBucket: Record<Exclude<PreviewBucket, 'problem'>, number> = {
    suggestion: 0,
    ready: 0,
    registered: 0,
    skipped: 0,
  };
  for (const item of preview ?? []) byBucket[bucketOf(item)] += 1;
  const counts: Record<PreviewBucket, number> = {
    ...byBucket,
    problem: mapped?.problems.length ?? 0,
    skipped: byBucket.skipped + repeated.length,
  };
  const filtered = (preview ?? []).filter((item) => filter === 'all' || bucketOf(item) === filter);
  const pendingSuggestions = (preview ?? []).filter(
    (item) => item.status === 'SUGGESTED' && !(decisions[item.line]?.link ?? false),
  );

  // Nomes de "Com quem" que ainda não são companheiros (de linhas que vão ser importadas).
  const newCompanions = [
    ...new Map(
      (preview ?? [])
        .filter(willImport)
        .flatMap((item) => item.newPartners)
        .map((name) => [name.toLowerCase(), name]),
    ).values(),
  ];

  /** Cria (idempotente) as plataformas personalizadas escolhidas na prévia; sem conseguir, fica "Outra". */
  const createPlatforms = async (): Promise<{ ids: Map<string, string>; failed: string[] }> => {
    const ids = new Map<string, string>();
    const failed: string[] = [];
    const usedKeys = new Set(
      (preview ?? []).filter(willImport).flatMap((item) => {
        const name = rowsByLine.get(item.line)?.platformName;
        return name ? [nameKey(name)] : [];
      }),
    );
    for (const [key, { name }] of unknownPlatforms) {
      if (!usedKeys.has(key) || !(createPlatform[key] ?? true)) continue;
      try {
        ids.set(key, await library.createCustomPlatform(uuidv7(), name));
      } catch {
        failed.push(name);
      }
    }
    return { ids, failed };
  };

  const commit = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const { ids, failed } = await createPlatforms();
      const runId = uuidv7();
      const importRows = toImportRows(preview, ids);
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
      if (failed.length > 0) {
        setError(
          `Não consegui criar a plataforma ${failed.join(', ')} (limite de 50 personalizadas?). Essas conclusões entraram como "Outra".`,
        );
      }
      await queryClient.invalidateQueries();
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all });
    } catch {
      setError('Não foi possível importar agora. Confira a prévia e tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  /**
   * Procura no IGDB as linhas indicadas, uma busca por jogo (replays contam uma vez). Só sugere: a sugestão
   * encontrada já vem escolhida para todas as linhas do mesmo jogo e o dono troca.
   */
  const searchIgdb = async (
    list: CompletionRowResult[],
    rows: ZeradosRow[] = mapped?.rows ?? [],
    results: CompletionRowResult[] = preview ?? [],
  ) => {
    if (list.length === 0) return;
    setIgdbBusy(true);
    setIgdbMessage(null);
    try {
      const byLine = new Map(rows.map((row) => [row.line, row]));
      const groupOf = (line: number) => byLine.get(line)?.groupKey ?? `#${String(line)}`;
      const lead = [...new Map(list.map((item) => [groupOf(item.line), item])).values()];
      const found: [number, IgdbSuggestion][] = [];
      for (let start = 0; start < lead.length; start += 10) {
        const chunk = lead.slice(start, start + 10);
        const outcome = await integrations.igdbSuggest(
          chunk.map((item) => ({
            key: String(item.line),
            title: item.title,
            // O ano de lançamento ajuda; a data em que zerou, não.
            year: byLine.get(item.line)?.releaseYear ?? null,
          })),
        );
        if (outcome.status !== 'ok') {
          setIgdbMessage(
            outcome.status === 'rate_limited'
              ? `${LINK_MESSAGES.rate_limited} ${String(start)} de ${String(lead.length)} jogos procurados; o resto você procura linha a linha depois.`
              : LINK_MESSAGES[outcome.reason],
          );
          break;
        }
        const chunkFound = outcome.results.flatMap((result) => {
          if (!result.candidate) return [];
          const candidate = result.candidate;
          const group = groupOf(Number(result.key));
          return results
            .filter((item) => item.status === 'NOT_FOUND' && groupOf(item.line) === group)
            .map((item) => [item.line, candidate] as [number, IgdbSuggestion]);
        });
        found.push(...chunkFound);
        setIgdbFound((current) => ({ ...current, ...Object.fromEntries(chunkFound) }));
      }
      if (found.length === 0) {
        setIgdbMessage((current) => current ?? 'O IGDB não sugeriu nenhum jogo para essas linhas.');
      }
      const seen = new Set<string>();
      for (const [line, candidate] of found) {
        const group = groupOf(line);
        if (seen.has(group)) continue;
        seen.add(group);
        await pickIgdb(line, candidate, true, results);
      }
    } catch {
      setIgdbMessage('Sem conexão agora. Nada foi alterado; tente de novo depois.');
    } finally {
      setIgdbBusy(false);
    }
  };

  const pickIgdb = async (
    line: number,
    candidate: IgdbSuggestion,
    checked: boolean,
    results: CompletionRowResult[] = preview ?? [],
  ) => {
    const lines = sameGame(line, results);
    if (!checked) {
      setPicked((current) =>
        Object.fromEntries(Object.entries(current).filter(([key]) => !lines.includes(Number(key)))),
      );
      setDecision(line, { link: false }, lines);
      return;
    }
    try {
      const { gameId } = await resolveExternalGame(catalog, {
        source: 'IGDB',
        externalId: candidate.id,
      });
      setPicked((current) => ({
        ...current,
        ...Object.fromEntries(lines.map((other) => [other, { gameId }])),
      }));
      setDecision(line, { link: true, create: false }, lines);
    } catch {
      setIgdbMessage(LINK_MESSAGES.unstable);
    }
  };

  /** Muda a decisão da linha; `lines` estende a mudança às outras linhas do mesmo jogo. */
  const setDecision = (line: number, patch: Partial<Decision>, lines: number[] = [line]) => {
    setDecisions((current) => ({
      ...current,
      ...Object.fromEntries(
        lines.map((other) => [
          other,
          { link: false, create: false, mark: true, ...current[other], ...patch },
        ]),
      ),
    }));
  };

  const unmappedColumns = table
    ? table.headers
        .map((header, index) => ({ header, index }))
        .filter(({ index }) => !Object.values(mapping).includes(index))
    : [];

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="font-display text-xl">Planilha de zerados (CSV)</h2>
      <p className="text-sm text-muted">
        Exporte a planilha como CSV (ou cole as linhas). Cada linha vira uma conclusão{' '}
        <em>depois</em> da sua confirmação, sem XP. Jogos que você ainda não tem entram como{' '}
        <strong>Concluído</strong>, e você declara isso aqui. Datas podem ser completas (16/12/2026
        ou 16/12/26), mês/ano ou só o ano.
      </p>
      <details className="rounded-lg border border-border p-3 text-sm">
        <summary className="cursor-pointer font-medium">Quais colunas a planilha pode ter?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>
            <strong>Jogo</strong> (obrigatória) e <strong>Data</strong>: dia, mês/ano ou só o ano.
            Emoji no fim do nome (🔁, ✓) é ignorado.
          </li>
          <li>
            <strong>Lançamento</strong>: o ano do jogo, para achar a versão certa no catálogo.
          </li>
          <li>
            <strong>Plataforma</strong> ou <strong>Console</strong> (PS2, X360, Switch, DSi…) e{' '}
            <strong>Modo</strong> (solo, coop local, coop online).
          </li>
          <li>
            <strong>Nota</strong>: de 1 a 10, aceita meio ponto (7,5). Vai para a conclusão e, se o
            jogo ainda não tiver avaliação, também para &quot;Sua avaliação&quot;.
          </li>
          <li>
            <strong>Tempo para zerar</strong>: 6h20, 0h40m, 6:20, 30h ou 8,5 (horas). Não conta como
            tempo de jogo.
          </li>
          <li>
            <strong>Tipo</strong> ou <strong>Condição</strong>: 100%, platina 🏆, história, extras
            ou desafio. &quot;[feat. Ana, Beto]&quot; no texto vira companheiros.
          </li>
          <li>
            <strong>Dificuldade</strong>: Normal, Hard, Lendário… do jeito que estiver.
          </li>
          <li>
            Caixas de seleção de <strong>100%</strong> e <strong>co-op</strong> (TRUE/FALSE,
            sim/não, ✓) marcam o tipo e o modo.
          </li>
          <li>
            <strong>Com quem</strong>: nomes separados por vírgula, &quot;e&quot; ou +. Depois você
            pode ligar cada nome a um amigo.
          </li>
          <li>
            <strong>Observação</strong>: texto livre. Outras colunas (Publisher…) podem ir junto.
          </li>
        </ul>
        <p className="mt-2 text-muted">
          O mesmo jogo em várias linhas vira um jogo com várias conclusões (replays). Já importou
          antes? Importe o mesmo arquivo de novo: o que já está registrado só é <em>completado</em>{' '}
          (tempo, tipo, parceiros, nota, dificuldade), sem duplicar nem sobrescrever o que você
          editou.
        </p>
        <div className="mt-3">
          <Button variant="secondary" size="sm" onClick={downloadTemplate}>
            Baixar planilha de exemplo
          </Button>
        </div>
      </details>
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
            {ZERADOS_FIELDS.map(({ field, label, required, noBox }) => (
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
                    setExtras((current) => current.filter((index) => index !== Number(value)));
                    setPreview(null);
                  }}
                >
                  <option value="">{required ? 'Escolha a coluna' : 'Não tenho'}</option>
                  {table.headers.map((header, index) => (
                    // Coluna de caixas (TRUE/FALSE) nunca vira nome, texto ou observação.
                    <option
                      key={`${String(index)}-${header}`}
                      value={String(index)}
                      disabled={noBox && boxes.has(index)}
                    >
                      {header || `Coluna ${String(index + 1)}`}
                      {boxes.has(index) ? ' (caixas)' : ''}
                    </option>
                  ))}
                </Select>
              </label>
            ))}
          </div>
          {unmappedColumns.length > 0 && (
            <fieldset className="flex flex-col gap-1 rounded-lg border border-border p-3 text-sm">
              <legend className="px-1 font-medium">Outras colunas</legend>
              <p className="text-muted">
                Ficam de fora. Marque as que quer guardar na observação de cada conclusão (vira
                &quot;Publisher: Creepy Jar&quot;).
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {unmappedColumns.map(({ header, index }) => (
                  <label key={index} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="size-4 accent-accent"
                      checked={extras.includes(index)}
                      onChange={(event) => {
                        setExtras((current) =>
                          event.target.checked
                            ? [...current, index]
                            : current.filter((other) => other !== index),
                        );
                        setPreview(null);
                      }}
                    />
                    Juntar na observação: {header || `Coluna ${String(index + 1)}`}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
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
      {preview && (
        <p role="status" className="rounded-lg bg-surface-raised p-3 text-sm font-medium">
          {previewSummary(counts) || 'Nada para importar.'}
        </p>
      )}
      {mapped && mapped.problems.length > 0 && (
        <div className="text-sm">
          <p>
            {String(mapped.problems.length)}{' '}
            {mapped.problems.length === 1 ? 'linha não entra' : 'linhas não entram'} (corrija na
            planilha e importe de novo; o que já entrou não duplica):
          </p>
          <ul
            aria-label="Linhas com problema"
            className="max-h-48 list-disc overflow-y-auto pl-5 text-muted"
          >
            {mapped.problems.map((problem) => (
              <li key={problem.line}>
                Linha {String(problem.line)}: {problem.reason}
                {problem.title ? ` · ${problem.title}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      {preview && repeated.length > 0 && (
        <div className="text-sm">
          <p>Repetidas na planilha (mesmo jogo e mesma data; ficam de fora):</p>
          <ul aria-label="Linhas repetidas" className="list-disc pl-5 text-muted">
            {repeated.map((row) => (
              <li key={row.line}>
                Linha {String(row.line)}: igual à linha {String(row.repeatOf)} · {row.title}
              </li>
            ))}
          </ul>
        </div>
      )}
      {preview && (
        <div className="flex flex-col gap-3">
          {igdbBusy && (
            <p role="status" className="text-sm text-muted">
              Procurando no IGDB os jogos não encontrados…
            </p>
          )}
          {igdbMessage && (
            <p role="status" className="text-sm text-muted">
              {igdbMessage}
            </p>
          )}
          {unknownPlatforms.length > 0 && (
            <fieldset className="flex flex-col gap-1 rounded-lg border border-border p-3 text-sm">
              <legend className="px-1 font-medium">Plataformas que não estão no catálogo</legend>
              {unknownPlatforms.map(([key, { name, count }]) => (
                <label key={key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-accent"
                    checked={createPlatform[key] ?? true}
                    onChange={(event) => {
                      setCreatePlatform((current) => ({ ...current, [key]: event.target.checked }));
                    }}
                  />
                  Criar a plataforma “{name}” ({count === 1 ? '1 linha' : `${String(count)} linhas`}
                  ). Desmarcada, vai como &quot;Outra&quot;.
                </label>
              ))}
            </fieldset>
          )}
          {newCompanions.length > 0 && (
            <p className="text-sm text-muted">
              Vão virar companheiros no Salão dos Heróis: {newCompanions.join(', ')}. Quem você já
              cadastrou é reconhecido pelo nome (sem diferenciar maiúsculas e acentos).
            </p>
          )}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar a prévia">
            {(Object.keys(FILTER_LABELS) as Filter[]).map((option) => {
              const n = option === 'all' ? preview.length : byBucket[option];
              if (option !== 'all' && n === 0) return null;
              return (
                <Button
                  key={option}
                  size="sm"
                  variant={filter === option ? 'primary' : 'secondary'}
                  aria-pressed={filter === option}
                  onClick={() => {
                    setFilter(option);
                    setVisible(PAGE_SIZE);
                  }}
                >
                  {FILTER_LABELS[option]} ({String(n)})
                </Button>
              );
            })}
            {pendingSuggestions.length > 1 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setDecisions((current) => ({
                    ...current,
                    ...Object.fromEntries(
                      pendingSuggestions.map((item) => [
                        item.line,
                        { create: false, mark: true, ...current[item.line], link: true },
                      ]),
                    ),
                  }));
                }}
              >
                Confirmar as {String(pendingSuggestions.length)} sugestões do catálogo
              </Button>
            )}
          </div>
          <ul aria-label="Prévia das conclusões" className="divide-y divide-border text-sm">
            {filtered.slice(0, visible).map((item) => {
              const row = rowsByLine.get(item.line);
              const bucket = bucketOf(item);
              return (
                <li key={item.line} className="flex flex-col gap-1 py-2">
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">
                      {item.title}
                      {row?.originalTitle && (
                        <span className="font-normal text-muted">
                          {' '}
                          (na planilha: {row.originalTitle})
                        </span>
                      )}
                    </span>
                    <span className="text-muted">
                      {row ? dateText(row) : ''} · {STATUS_TEXT[item.status]}
                      {bucket === 'suggestion' ? ` · ${PREVIEW_BUCKET_LABELS.suggestion[0]}` : ''}
                    </span>
                  </p>
                  {row && (
                    <p className="text-muted">
                      {[
                        row.replayCount > 1
                          ? `${String(row.replayIndex)}ª de ${String(row.replayCount)} vezes na planilha`
                          : null,
                        row.rating !== null ? `nota ${formatRating(row.rating)}` : null,
                        row.durationSeconds !== null
                          ? `tempo ${formatDuration(row.durationSeconds)}`
                          : null,
                        row.kind !== 'MAIN' ? KIND_LABELS[row.kind] : null,
                        row.difficulty ? `dificuldade ${row.difficulty}` : null,
                        row.platformName ? `plataforma ${row.platformName}` : null,
                        row.partners.length > 0 ? `com ${row.partners.join(', ')}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'sem dados extras'}
                    </p>
                  )}
                  {row && (row.partners.length > 0 || row.modeSuggested) && (
                    <label className="flex flex-wrap items-center gap-2">
                      <span>Como jogou</span>
                      <Select
                        aria-label={`Como jogou ${item.title}`}
                        className="h-8 w-auto py-0"
                        value={decisions[item.line]?.mode ?? row.mode}
                        onChange={(event) => {
                          setDecision(item.line, {
                            mode: event.target.value as ZeradosRow['mode'],
                          });
                        }}
                      >
                        <option value="SOLO">Solo</option>
                        <option value="COOP_LOCAL">Co-op local</option>
                        <option value="COOP_ONLINE">Co-op online</option>
                      </Select>
                      {row.modeSuggested && (decisions[item.line]?.mode ?? row.mode) !== 'SOLO' && (
                        <span className="text-muted">
                          {row.partners.length > 0
                            ? 'Sugerido: tem companheiros, então provavelmente foi co-op. Troque se foi local ou solo.'
                            : 'Sugerido: a planilha marca co-op. Troque se foi local.'}
                        </span>
                      )}
                    </label>
                  )}
                  {item.gameRatingWillSet && row?.rating != null && (
                    <p className="text-muted">
                      A nota {formatRating(row.rating)} também vai para &quot;Sua avaliação&quot; do
                      jogo (hoje vazia).
                    </p>
                  )}
                  {item.status === 'DUPLICATE' && (
                    <p className="text-muted">
                      Essa conclusão já está registrada e completa; não será repetida.
                    </p>
                  )}
                  {item.status === 'COMPLETABLE' && item.fills.length > 0 && (
                    <p className="text-muted">
                      Vai completar só o que está vazio:{' '}
                      {item.fills
                        .filter(
                          (fill) =>
                            fill !== 'mode' || (decisions[item.line]?.mode ?? row?.mode) !== 'SOLO',
                        )
                        .map((fill) => FILL_LABELS[fill])
                        .join(', ')}
                      .
                    </p>
                  )}
                  {item.inLibrary && item.statusPending && (
                    <div className="flex flex-col gap-1">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          className="size-4 accent-accent"
                          checked={decisions[item.line]?.mark ?? true}
                          onChange={(event) => {
                            setDecision(
                              item.line,
                              { mark: event.target.checked },
                              sameGame(item.line),
                            );
                          }}
                        />
                        Marcar como Concluído (hoje: {STATUS_NAMES[item.gameStatus ?? ''] ?? '—'})
                      </label>
                      {(item.gameStatus === 'DROPPED' || item.gameStatus === 'ON_HOLD') && (
                        <p className="text-warning">
                          Este jogo está como {STATUS_NAMES[item.gameStatus]}. Marcar como Concluído
                          troca esse status.
                        </p>
                      )}
                    </div>
                  )}
                  {item.status === 'SUGGESTED' && (
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="size-4 accent-accent"
                        checked={decisions[item.line]?.link ?? false}
                        onChange={(event) => {
                          setDecision(
                            item.line,
                            { link: event.target.checked },
                            sameGame(item.line),
                          );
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
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={igdbBusy}
                        aria-label={`Buscar ${item.title} no IGDB`}
                        onClick={() => {
                          void searchIgdb([item]);
                        }}
                      >
                        Buscar no IGDB
                      </Button>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          className="size-4 accent-accent"
                          checked={decisions[item.line]?.create ?? false}
                          onChange={(event) => {
                            const lines = sameGame(item.line);
                            setPicked((current) =>
                              Object.fromEntries(
                                Object.entries(current).filter(
                                  ([key]) => !lines.includes(Number(key)),
                                ),
                              ),
                            );
                            setDecision(
                              item.line,
                              { create: event.target.checked, link: false },
                              lines,
                            );
                          }}
                        />
                        Criar como jogo manual (Concluído)
                      </label>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {filtered.length > visible && (
            <div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setVisible((current) => current + PAGE_SIZE);
                }}
              >
                Mostrar mais {String(Math.min(PAGE_SIZE, filtered.length - visible))} de{' '}
                {String(filtered.length - visible)}
              </Button>
            </div>
          )}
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
          Pronto: {summarizeCompletions(done, rowsByLine)} Veja em Zerados. Dá para desfazer logo
          abaixo o que foi criado agora; dados completados em conclusões que já existiam você ajusta
          à mão. Para corrigir em lote (nota, plataforma, companheiros), use &quot;Revisar o que
          entrou&quot;.
        </p>
      )}
    </Card>
  );
}
