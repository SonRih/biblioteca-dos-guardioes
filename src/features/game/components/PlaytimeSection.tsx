import { useId, useState } from 'react';

import {
  hasDoubleCountRisk,
  parseDuration,
  playtimeTotal,
  toggleSource,
} from '../../../domain/game/playtime';
import type { GameDetail, PlaytimeEntry } from '../../../domain/game/types';
import { cn } from '../../../shared/cn';
import { formatDuration, formatNumericDate } from '../../../shared/format';
import { Button } from '../../../shared/ui/Button';
import { TextField } from '../../../shared/ui/Field';
import { SOURCE_LABELS } from '../labels';
import {
  STORE_LABELS,
  SOURCE_LABELS as IMPORT_SOURCE_LABELS,
} from '../../../domain/integrations/types';
import { useGameSources } from '../../integrations/integration-queries';
import { useManualPlaytime, useUpdateGame } from '../use-game';

const ORDER: PlaytimeEntry['source'][] = [
  'MANUAL',
  'SESSIONS',
  'STEAM',
  'EPIC',
  'GOG',
  'OTHER',
  'PLAYNITE',
];

/** Uma cor por fonte, na barra e na lista. */
const SOURCE_COLORS: Record<PlaytimeEntry['source'], string> = {
  MANUAL: '#e9c46a',
  SESSIONS: '#f0a63a',
  STEAM: '#6fa8ff',
  EPIC: '#b7bcc8',
  GOG: '#b48cff',
  OTHER: '#5ad1c0',
  PLAYNITE: '#ff8f6b',
};

function ManualTotalForm({ userGameId, current }: { userGameId: string; current: number }) {
  const [open, setOpen] = useState(false);
  const [hours, setHours] = useState('');
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState<string>();
  const save = useManualPlaytime(userGameId);

  if (!open) {
    return (
      <Button
        size="sm"
        variant="secondary"
        className="self-start"
        onClick={() => {
          setHours(current > 0 ? String(Math.floor(current / 3600)) : '');
          setMinutes(current > 0 ? String(Math.round((current % 3600) / 60)) : '');
          setOpen(true);
        }}
      >
        {current > 0 ? 'Editar total declarado' : 'Declarar total jogado'}
      </Button>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-3 rounded-lg border border-border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const total = parseDuration(hours, minutes);
        if (total === null) {
          setError('Use números inteiros: horas e minutos (0–59).');
          return;
        }
        save.mutate(total, {
          onSuccess: () => {
            setOpen(false);
          },
        });
      }}
    >
      <p className="text-sm text-muted">
        Quanto você jogou no total, do seu jeito. Corrigir no mesmo dia substitui o valor; em outro
        dia, fica no histórico.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Horas"
          name="horas"
          inputMode="numeric"
          value={hours}
          error={error}
          onChange={(event) => {
            setHours(event.target.value);
            setError(undefined);
          }}
        />
        <TextField
          label="Minutos"
          name="minutos"
          inputMode="numeric"
          value={minutes}
          onChange={(event) => {
            setMinutes(event.target.value);
            setError(undefined);
          }}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            setOpen(false);
          }}
        >
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          Salvar total
        </Button>
      </div>
    </form>
  );
}

/** Detalhe por loja do que veio de importação (Fase 12): "Playnite · Steam 40 h · Epic 10 h". */
function ImportedStoreTimes({ userGameId }: { userGameId: string }) {
  const sources = useGameSources(userGameId);
  const rows = (sources.data ?? []).filter((row) => row.playtimeSeconds > 0);
  if (rows.length === 0) return null;
  return (
    <ul aria-label="Tempo por loja importada" className="flex flex-col gap-1 text-sm text-muted">
      {rows.map((row) => (
        <li key={`${row.source}-${row.store}`}>
          <strong className="font-medium text-text">{STORE_LABELS[row.store] ?? row.store}:</strong>{' '}
          <span className="tabular-nums">{formatDuration(row.playtimeSeconds)}</span>
          {row.syncedAt && <> · sincronizado em {formatNumericDate(row.syncedAt)}</>}
          {row.lastPlayedAt && (
            <>
              {' '}
              · <strong className="font-medium text-text">última vez jogado:</strong>{' '}
              {formatNumericDate(row.lastPlayedAt)}
            </>
          )}
          {row.playtime2WeeksSeconds !== null && row.playtime2WeeksSeconds > 0 && (
            <> · últimas 2 semanas: {formatDuration(row.playtime2WeeksSeconds)}</>
          )}
          <span className="sr-only"> (via {IMPORT_SOURCE_LABELS[row.source]})</span>
        </li>
      ))}
    </ul>
  );
}

/** Tempo de jogo (ADR-016): total somado com o detalhamento por fonte logo abaixo. */
export function PlaytimeSection({ detail }: { detail: GameDetail }) {
  const headingId = useId();
  const update = useUpdateGame(detail.userGameId);
  const entries = [...detail.playtime].sort(
    (a, b) => ORDER.indexOf(a.source) - ORDER.indexOf(b.source),
  );
  const total = playtimeTotal(entries);
  const manual = entries.find((entry) => entry.source === 'MANUAL')?.totalSeconds ?? 0;
  const included = entries.filter((entry) => entry.included && entry.totalSeconds > 0);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="font-display text-xl">
        Tempo de jogo
      </h2>
      <div>
        <p
          className={cn(
            'font-display leading-none',
            total > 0 ? 'text-4xl text-accent' : 'text-2xl text-muted',
          )}
          aria-label={`Total: ${formatDuration(total)}`}
        >
          {total > 0 ? formatDuration(total) : 'Sem tempo ainda'}
        </p>
        {total > 0 && (
          <div
            aria-hidden="true"
            className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-black/30"
          >
            {included.map((entry) => (
              <span
                key={entry.source}
                style={{
                  flexGrow: entry.totalSeconds,
                  backgroundColor: SOURCE_COLORS[entry.source],
                }}
              />
            ))}
          </div>
        )}
        {included.length > 1 && (
          <p className="mt-2 text-sm text-muted">
            {included
              .map(
                (entry) => `${SOURCE_LABELS[entry.source]} ${formatDuration(entry.totalSeconds)}`,
              )
              .join(' · ')}
          </p>
        )}
      </div>

      <details className="text-sm text-muted">
        <summary className="cursor-pointer hover:text-text">Como o tempo é contado</summary>
        <p className="mt-2">
          <strong className="font-medium text-text">Tempo real</strong> é a soma das sessões que
          você registrou aqui. <strong className="font-medium text-text">Tempo do save/loja</strong>{' '}
          é o total que você declara ou que vem de uma loja; pode incluir horas de antes de usar a
          Biblioteca.
        </p>
      </details>

      {hasDoubleCountRisk(entries) && (
        <p role="note" className="rounded-lg border border-accent/50 bg-accent/10 p-3 text-sm">
          Possível dupla contagem: uma loja e o seu total declarado (ou as sessões) podem estar
          contando as mesmas horas. Se for o caso, desmarque uma das fontes. Nada é desmarcado
          sozinho.
        </p>
      )}

      {entries.length > 0 ? (
        <ul aria-label="Fontes de tempo" className="flex flex-col divide-y divide-border">
          {entries.map((entry) => (
            <li key={entry.source} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className={entry.included ? '' : 'text-muted line-through'}>
                  <span
                    aria-hidden="true"
                    className="mr-2 inline-block size-2.5 rounded-full"
                    style={{ backgroundColor: SOURCE_COLORS[entry.source] }}
                  />
                  {SOURCE_LABELS[entry.source]}{' '}
                  <span className="tabular-nums">{formatDuration(entry.totalSeconds)}</span>
                </p>
                <p className="text-xs text-muted">
                  {entry.autoExcluded && !entry.included
                    ? 'Fora do total: agrega outras lojas que já aparecem aqui.'
                    : entry.asOf
                      ? `${entry.source === 'MANUAL' ? 'Declarado' : 'Sincronizado'} em ${formatNumericDate(entry.asOf)}`
                      : ''}
                </p>
              </div>
              {entry.source !== 'SESSIONS' && (
                <label className="flex shrink-0 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-accent"
                    checked={entry.included}
                    disabled={update.isPending}
                    onChange={() => {
                      const next = toggleSource(
                        entry,
                        detail.excludedSources,
                        detail.forcedSources,
                      );
                      update.mutate({
                        changes: { excludedSources: next.excluded, forcedSources: next.forced },
                        message: entry.included
                          ? `${SOURCE_LABELS[entry.source]} fora do total.`
                          : `${SOURCE_LABELS[entry.source]} no total.`,
                      });
                    }}
                  />
                  Contar no total
                </label>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">
          Inicie uma sessão ou declare um total, se quiser: não é obrigatório.
        </p>
      )}

      <ImportedStoreTimes userGameId={detail.userGameId} />
      <ManualTotalForm userGameId={detail.userGameId} current={manual} />
    </section>
  );
}
