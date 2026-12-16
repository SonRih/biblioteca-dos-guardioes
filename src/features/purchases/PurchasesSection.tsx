import { useState } from 'react';

import {
  partialDateFromParts,
  partsFromPartialDate,
  todayParts,
  type PartialDateParts,
} from '../../domain/journey/dates';
import {
  ownershipNotice,
  ownedPlatformNames,
  type LibraryItem,
} from '../../domain/library/library';
import {
  costPerHour,
  formatCostPerHour,
  formatMoney,
  parseAmount,
  PURCHASE_NOTE_MAX,
  PURCHASE_STORE_MAX,
  totalSpent,
  type Purchase,
} from '../../domain/purchases/purchases';
import { formatDuration, formatPartialDate } from '../../shared/format';
import { uuidv7 } from '../../shared/id';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { Field } from '../../shared/ui/Field';
import { Input } from '../../shared/ui/Input';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import { PartialDateField } from '../journey/components/PartialDateField';
import { useUserClock } from '../journey/use-journey';
import { usePlatforms } from '../library/library-queries';
import { useGamePurchases, usePurchaseMutations } from './use-purchases';

interface FormState {
  amount: string;
  store: string;
  platformId: string;
  date: PartialDateParts;
  note: string;
}

function PurchaseDialog({
  item,
  purchase,
  onClose,
}: {
  item: LibraryItem;
  purchase: Purchase | null;
  onClose: () => void;
}) {
  const { today } = useUserClock();
  const platforms = usePlatforms();
  const { save } = usePurchaseMutations(item.userGameId);
  const [state, setState] = useState<FormState>(() => ({
    amount: purchase ? String(purchase.amount).replace('.', ',') : '',
    store: purchase?.store ?? '',
    platformId: purchase?.platformId ?? '',
    date: purchase ? partsFromPartialDate(purchase.purchasedOn, today) : todayParts(today),
    note: purchase?.note ?? '',
  }));
  const [errors, setErrors] = useState<{ amount?: string; date?: string }>({});
  const [confirmedRepeat, setConfirmedRepeat] = useState(false);
  // Aviso de repetido (11C): nova compra na plataforma em que o jogo já está.
  const repeated =
    !purchase && state.platformId !== '' && item.platformIds.includes(state.platformId);
  const repeatedName = ownedPlatformNames(
    { platformIds: [state.platformId] },
    new Map((platforms.data ?? []).map((platform) => [platform.id, platform.name])),
  );
  const set = (changes: Partial<FormState>) => {
    setState({ ...state, ...changes });
    setErrors({});
    if ('platformId' in changes) {
      setConfirmedRepeat(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={purchase ? 'Editar compra' : 'Registrar compra'}
      description={item.title}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const amount = parseAmount(state.amount);
          const date = partialDateFromParts(state.date, today);
          if (amount === null || !date.ok) {
            setErrors({
              amount:
                amount === null
                  ? 'Informe o valor, por exemplo 49,90 (0 se foi grátis).'
                  : undefined,
              date: date.ok ? undefined : date.error,
            });
            return;
          }
          if (repeated && !confirmedRepeat) {
            setConfirmedRepeat(true);
            return;
          }
          save.mutate(
            {
              purchaseId: purchase?.id ?? uuidv7(),
              isNew: !purchase,
              input: {
                amount,
                currency: purchase?.currency ?? 'BRL',
                store: state.store.trim() || null,
                platformId: state.platformId || null,
                purchasedOn: date.value,
                note: state.note.trim() || null,
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <Field
          label="Quanto você pagou (R$)"
          hint="0 se foi grátis ou presente. Só você vê."
          error={errors.amount}
        >
          {(control) => (
            <Input
              {...control}
              inputMode="decimal"
              value={state.amount}
              onChange={(event) => {
                set({ amount: event.target.value });
              }}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Loja (opcional)">
            {(control) => (
              <Input
                {...control}
                maxLength={PURCHASE_STORE_MAX}
                placeholder="Steam, Epic, PS Store…"
                value={state.store}
                onChange={(event) => {
                  set({ store: event.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Plataforma (opcional)">
            {(control) => (
              <Select
                {...control}
                value={state.platformId}
                onChange={(event) => {
                  set({ platformId: event.target.value });
                }}
              >
                <option value="">Não informar</option>
                {(platforms.data ?? []).map((platform) => (
                  <option key={platform.id} value={platform.id}>
                    {platform.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {repeated && confirmedRepeat && (
          <p role="alert" className="rounded-lg border border-accent/50 bg-accent/10 p-3 text-sm">
            {ownershipNotice(repeatedName)} Clique em “Registrar mesmo assim” para confirmar, ou
            escolha outra loja.
          </p>
        )}
        <PartialDateField
          label="Quando comprou?"
          value={state.date}
          today={today}
          error={errors.date}
          onChange={(date) => {
            set({ date });
          }}
        />
        <Field label="Nota curta (opcional)">
          {(control) => (
            <Input
              {...control}
              maxLength={PURCHASE_NOTE_MAX}
              placeholder="Na promoção, edição completa…"
              value={state.note}
              onChange={(event) => {
                set({ note: event.target.value });
              }}
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={save.isPending}>
            {purchase
              ? 'Salvar compra'
              : repeated && confirmedRepeat
                ? 'Registrar mesmo assim'
                : 'Registrar compra'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** "Você pagou R$ 49,90 · 37 h · R$ 1,35/h" (doc 18 regras 14–15). */
function costSummary(purchases: Purchase[], playtimeSeconds: number): string | null {
  const spent = totalSpent(purchases);
  if (spent === null) {
    return null;
  }
  const cost = costPerHour(spent, playtimeSeconds);
  const parts = [spent === 0 ? 'Foi grátis' : `Você pagou ${formatMoney(spent)}`];
  if (playtimeSeconds > 0) {
    parts.push(formatDuration(playtimeSeconds));
  }
  if (cost.kind !== 'FREE') {
    parts.push(formatCostPerHour(cost));
  }
  return parts.join(' · ');
}

/**
 * Compras do jogo (Fase 8.5C, ADR-053): uma por cópia, privadas. O cartão
 * mostra quanto pagou, as horas e o custo por hora.
 */
export function PurchasesSection({ item }: { item: LibraryItem }) {
  const list = useGamePurchases(item.userGameId);
  const { trash } = usePurchaseMutations(item.userGameId);
  const [editing, setEditing] = useState<Purchase | null | 'new'>(null);
  const purchases = list.data ?? [];
  const summary = costSummary(purchases, item.playtimeSeconds);

  return (
    <section aria-labelledby="titulo-compras" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titulo-compras" className="font-display text-xl">
          Compras
        </h2>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setEditing('new');
          }}
        >
          Registrar compra
        </Button>
      </div>
      {list.isPending ? (
        <Skeleton className="h-16" />
      ) : purchases.length === 0 ? (
        <p className="text-sm text-muted">
          Sem preço informado. Registre quanto pagou (só você vê) para saber o custo por hora.
        </p>
      ) : (
        <>
          {summary && (
            <p className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 font-medium">
              {summary}
            </p>
          )}
          <ul className="divide-y divide-border">
            {purchases.map((purchase) => (
              <li
                key={purchase.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span>
                  {purchase.amount === 0
                    ? 'Grátis'
                    : formatMoney(purchase.amount, purchase.currency)}
                  {purchase.store && ` · ${purchase.store}`}
                  <span className="block text-xs text-muted">
                    {formatPartialDate(purchase.purchasedOn)}
                    {purchase.note && ` · ${purchase.note}`}
                  </span>
                </span>
                <span className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Editar compra de ${formatMoney(purchase.amount, purchase.currency)}`}
                    onClick={() => {
                      setEditing(purchase);
                    }}
                  >
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remover compra de ${formatMoney(purchase.amount, purchase.currency)}`}
                    onClick={() => {
                      trash.mutate(purchase.id);
                    }}
                  >
                    Remover
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {editing !== null && (
        <PurchaseDialog
          item={item}
          purchase={editing === 'new' ? null : editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}
