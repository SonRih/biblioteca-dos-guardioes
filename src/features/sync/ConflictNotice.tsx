import type { ConflictField, OutboxItem } from '../../domain/sync/types';
import { Button } from '../../shared/ui/Button';
import { useDependencies } from '../core/dependencies-context';
import { HOLD_REASON_LABELS, STATUS_LABELS, TRACKING_LABELS } from '../library/labels';
import { useOutboxItems } from './use-sync';

const FIELD_NAMES: Record<string, string> = {
  status: 'Status',
  tracking_mode: 'Modo de acompanhamento',
  rating: 'Avaliação',
  progress_percent: 'Progresso',
  review: 'Resenha',
  excluded_playtime_sources: 'Fontes de tempo ignoradas',
  forced_playtime_sources: 'Fontes de tempo forçadas',
};

/** Valor de um campo em conflito, em linguagem do usuário. */
function formatConflictValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'vazio';
  if (field === 'status' && typeof value === 'string') {
    return (STATUS_LABELS as Record<string, string>)[value] ?? value;
  }
  if (field === 'tracking_mode' && typeof value === 'string') {
    return (TRACKING_LABELS as Record<string, { label: string }>)[value]?.label ?? value;
  }
  if (field === 'hold_reason' && typeof value === 'string') {
    return (HOLD_REASON_LABELS as Record<string, string>)[value] ?? value;
  }
  if (Array.isArray(value)) return value.length === 0 ? 'nenhuma' : value.join(', ');
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value);
}

function conflictFieldName(field: ConflictField): string {
  return FIELD_NAMES[field.field] ?? field.field;
}

/** Uma mudança em conflito: as duas versões lado a lado e a escolha do usuário. */
export function ConflictCard({ item }: { item: OutboxItem }) {
  const { sync } = useDependencies();
  if (!item.conflict) return null;
  return (
    <section
      aria-label="Este jogo mudou em outro aparelho"
      className="rounded-xl border border-accent/60 bg-accent/10 p-4"
    >
      <h2 className="text-base font-semibold">Este jogo mudou em outro aparelho</h2>
      <p className="mt-1 text-sm text-muted">
        {item.label}. Você e outro aparelho mudaram o mesmo campo para valores diferentes. Escolha
        qual versão fica; nada foi sobrescrito.
      </p>
      <dl className="mt-3 flex flex-col gap-3">
        {item.conflict.fields.map((field) => (
          <div key={field.field} className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface p-3">
              <dt className="text-xs uppercase tracking-wide text-muted">
                {conflictFieldName(field)} · neste aparelho
              </dt>
              <dd className="mt-1">{formatConflictValue(field.field, field.mine)}</dd>
            </div>
            <div className="rounded-lg border border-border bg-surface p-3">
              <dt className="text-xs uppercase tracking-wide text-muted">
                {conflictFieldName(field)} · no servidor
              </dt>
              <dd className="mt-1">{formatConflictValue(field.field, field.server)}</dd>
            </div>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          onClick={() => {
            void sync.resolveConflict(item.id, 'MINE');
          }}
        >
          Manter a minha
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            void sync.resolveConflict(item.id, 'SERVER');
          }}
        >
          Usar a do servidor
        </Button>
      </div>
    </section>
  );
}

/** Na página do jogo: só os conflitos desse jogo. */
export function GameConflicts({ userGameId }: { userGameId: string }) {
  const items = useOutboxItems().filter(
    (item) => item.state === 'CONFLICT' && item.userGameId === userGameId,
  );
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <ConflictCard key={item.id} item={item} />
      ))}
    </div>
  );
}
