import { useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';

import type { PricedWishlistItem } from '../../domain/prices/wishlist-prices';
import {
  formatMoney,
  formValuesOf,
  formatRange,
  inRange,
  isUpcoming,
  PRIORITY_LABELS,
  wishlistFormSchema,
  type WishlistFormValues,
  type WishlistInput,
  type WishlistItem,
} from '../../domain/wishlist/wishlist';
import { formatInstantDate, formatLocalDate, formatPartialDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Dialog } from '../../shared/ui/Dialog';
import { Field, TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { SegmentedControl } from '../../shared/ui/SegmentedControl';
import { Select } from '../../shared/ui/Select';
import { Textarea } from '../../shared/ui/Textarea';
import { usePlatforms } from '../library/library-queries';
import { PlatformOptions } from '../library/components/PlatformOptions';
import {
  useAddToWishlist,
  useConvertWishlistItem,
  useTrashWishlistItem,
  useWishlist,
  wishlistErrorMessage,
} from './use-wishlist';

/** Faixa aceita, prioridade, plataforma e nota (ADR-034); preços vêm da integração (Fase 14C). */
export function WishlistForm({
  initial,
  submitLabel,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  initial: WishlistFormValues;
  submitLabel: string;
  pending: boolean;
  error: unknown;
  onSubmit: (input: WishlistInput, values: WishlistFormValues) => void;
  onCancel: () => void;
}) {
  const platforms = usePlatforms();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof WishlistFormValues, string>>>({});
  const set = (key: keyof WishlistFormValues) => (value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const parsed = wishlistFormSchema.safeParse(values);
    if (!parsed.success) {
      const next: Partial<Record<keyof WishlistFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof WishlistFormValues;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    onSubmit(parsed.data, values);
  };
  const money = (key: keyof WishlistFormValues, label: string, hint?: string) => (
    <TextField
      label={label}
      hint={hint}
      inputMode="decimal"
      placeholder="0,00"
      value={values[key]}
      error={errors[key]}
      onChange={(event) => {
        set(key)(event.target.value);
      }}
    />
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 font-medium">Faixa que você aceita pagar</legend>
        {money('acceptMin', 'Mínimo (R$)')}
        {money('acceptMax', 'Máximo (R$)')}
      </fieldset>
      {/* Preços vêm da integração (23/12, pedido do dono): Steam para o preço atual e
          IsThereAnyDeal para o menor histórico, atualizados sozinhos na Wishlist. Anotar à mão
          fica só para quando não há preço automático (ex.: jogo só de console). */}
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface-raised/50 p-4 text-sm">
        <p className="font-medium">Preços automáticos</p>
        <p className="text-muted">
          O preço atual vem da Steam e o menor preço histórico (com a loja) do IsThereAnyDeal,
          quando disponíveis. Eles atualizam sozinhos na Wishlist; você não precisa digitar.
        </p>
        <details>
          <summary className="cursor-pointer text-accent">
            Sem preço automático? Anotar o preço atual à mão
          </summary>
          <div className="mt-3 max-w-xs">
            {money('currentPrice', 'Preço atual (R$)', 'A data da verificação é salva junto.')}
          </div>
        </details>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Prioridade">
          {(control) => (
            <Select
              {...control}
              value={values.priority}
              onChange={(event) => {
                set('priority')(event.target.value);
              }}
            >
              <option value="">Sem prioridade</option>
              <option value="1">Alta</option>
              <option value="2">Média</option>
              <option value="3">Baixa</option>
            </Select>
          )}
        </Field>
        <Field label="Plataforma desejada">
          {(control) => (
            <Select
              {...control}
              value={values.platformId}
              onChange={(event) => {
                set('platformId')(event.target.value);
              }}
            >
              <option value="">Qualquer uma</option>
              <PlatformOptions platforms={platforms.data ?? []} />
            </Select>
          )}
        </Field>
      </div>
      <Field label="Nota (opcional)" error={errors.note}>
        {(control) => (
          <Textarea
            {...control}
            rows={2}
            maxLength={1000}
            value={values.note}
            onChange={(event) => {
              set('note')(event.target.value);
            }}
          />
        )}
      </Field>
      <FormError message={error ? wishlistErrorMessage(error) : null} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

/** "Comprei": status inicial, plataforma e quanto pagou (opcional). */
export function ConvertDialog({
  item,
  open,
  onClose,
}: {
  item: WishlistItem;
  open: boolean;
  onClose: () => void;
}) {
  const platforms = usePlatforms();
  const convert = useConvertWishlistItem();
  const [status, setStatus] = useState<'BACKLOG' | 'PLAYING'>('BACKLOG');
  const [platformId, setPlatformId] = useState(item.platformId ?? '');
  const [paid, setPaid] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Comprei ${item.title}`}
      description="O jogo vai para a sua biblioteca e fica registrado como comprado aqui."
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const value = paid.trim() === '' ? null : Number(paid.replace(',', '.'));
          if (value !== null && (!Number.isFinite(value) || value < 0)) {
            setError('Use um valor como 19,90.');
            return;
          }
          convert.mutate(
            {
              itemId: item.id,
              title: item.title,
              status,
              platformId: platformId || null,
              paidAmount: value === null ? null : Math.round(value * 100) / 100,
            },
            { onSuccess: onClose },
          );
        }}
      >
        <SegmentedControl
          label="Começa como"
          options={[
            { value: 'BACKLOG', label: 'Na fila' },
            { value: 'PLAYING', label: 'Jogando' },
          ]}
          value={status}
          onChange={setStatus}
        />
        <Field label="Plataforma">
          {(control) => (
            <Select
              {...control}
              value={platformId}
              onChange={(event) => {
                setPlatformId(event.target.value);
              }}
            >
              <option value="">Não informar</option>
              <PlatformOptions platforms={platforms.data ?? []} />
            </Select>
          )}
        </Field>
        <TextField
          label="Quanto pagou (R$, opcional)"
          inputMode="decimal"
          placeholder="0,00"
          value={paid}
          error={error ?? undefined}
          onChange={(event) => {
            setPaid(event.target.value);
          }}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={convert.isPending}>
            Mandar para a biblioteca
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Card da wishlist: capa, faixa, menor histórico, preço atual e o selo "Na sua faixa!". */
export function WishlistCard({
  item,
  today,
  onEdit,
}: {
  item: PricedWishlistItem;
  today: string;
  onEdit: () => void;
}) {
  const [buying, setBuying] = useState(false);
  const trash = useTrashWishlistItem();
  const range = formatRange(item);
  const matches = inRange(item);
  const upcoming = isUpcoming(item.firstRelease, today);
  // O menor histórico automático vale quando existe e não é maior que o que o dono anotou.
  const autoLow =
    item.auto?.low && (!item.lowestPrice || item.auto.low.amount <= item.lowestPrice.amount)
      ? item.auto.low
      : null;
  const low = autoLow ?? item.lowestPrice;
  return (
    <article
      aria-label={item.title}
      className="flex gap-4 rounded-xl border border-border bg-surface p-4"
    >
      <CoverImage title={item.title} url={item.coverUrl} className="w-20 shrink-0 sm:w-24" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="font-display text-lg">{item.title}</h3>
          {matches && (
            <span className="rounded-full bg-success/15 px-3 py-0.5 text-sm font-medium text-success ring-1 ring-success/40">
              ✓ Na sua faixa!
            </span>
          )}
        </div>
        <dl className="flex flex-col gap-1 text-sm">
          {upcoming && (
            <div>
              <dt className="sr-only">Lançamento</dt>
              <dd className="text-accent">Lança em {formatPartialDate(item.firstRelease)}</dd>
            </div>
          )}
          {item.priority && (
            <div className="flex gap-1">
              <dt className="text-muted">Prioridade:</dt>
              <dd>{PRIORITY_LABELS[item.priority]}</dd>
            </div>
          )}
          <div className="flex gap-1">
            <dt className="text-muted">Aceito pagar:</dt>
            <dd>{range ?? 'não definido'}</dd>
          </div>
          {item.auto?.current ? (
            <div className="flex flex-wrap items-center gap-1">
              <dt className="text-muted">Melhor preço:</dt>
              <dd>
                <span className="tabular-nums">
                  {formatMoney(item.auto.current.amount, item.currency)}
                </span>{' '}
                na {item.auto.current.store}
                {(item.auto.current.discount ?? 0) > 0 && (
                  <span className="ml-1 rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent">
                    −{String(item.auto.current.discount)}%
                  </span>
                )}
                <span className="text-muted">
                  {' '}
                  (visto em {formatInstantDate(item.auto.current.observedAt)})
                </span>
                {item.auto.current.url && (
                  <>
                    {' · '}
                    <a
                      href={item.auto.current.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent underline"
                      aria-label={`Abrir ${item.title} na loja`}
                    >
                      Ver na loja
                    </a>
                  </>
                )}
              </dd>
            </div>
          ) : (
            item.currentPrice && (
              <div className="flex flex-wrap gap-1">
                <dt className="text-muted">Preço atual:</dt>
                <dd>
                  <span className="tabular-nums">
                    {formatMoney(item.currentPrice.amount, item.currency)}
                  </span>
                  {item.currentPrice.checkedAt && (
                    <span className="text-muted">
                      {' '}
                      (visto em {formatInstantDate(item.currentPrice.checkedAt)})
                    </span>
                  )}
                </dd>
              </div>
            )
          )}
          {low && (
            <div className="flex flex-wrap gap-1">
              <dt className="text-muted">Menor histórico:</dt>
              <dd>
                <span className="tabular-nums">{formatMoney(low.amount, item.currency)}</span>
                {low.on && ` em ${formatLocalDate(low.on, 'long')}`}
                {low.store && ` · ${low.store}`}
              </dd>
            </div>
          )}
        </dl>
        {item.note && <p className="text-sm text-muted">{item.note}</p>}
        <div className="mt-1 flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => {
              setBuying(true);
            }}
          >
            Comprei
          </Button>
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Editar ${item.title}`}
            onClick={onEdit}
          >
            Editar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Tirar ${item.title} da wishlist`}
            onClick={() => {
              trash.mutate({ itemId: item.id, title: item.title });
            }}
          >
            Remover
          </Button>
        </div>
      </div>
      {buying && (
        <ConvertDialog
          item={item}
          open
          onClose={() => {
            setBuying(false);
          }}
        />
      )}
    </article>
  );
}

/** Item já comprado: quando e quanto pagou, com link para o jogo na biblioteca. */
export function PurchasedRow({ item }: { item: WishlistItem }) {
  const converted = item.converted;
  if (!converted) {
    return null;
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 text-sm">
      {converted.userGameId ? (
        <Link to={`/biblioteca/jogo/${converted.userGameId}`} className="hover:text-accent">
          {item.title}
        </Link>
      ) : (
        <span>{item.title}</span>
      )}
      <span className="text-muted">
        Comprado em {formatInstantDate(converted.at)}
        {converted.paidAmount !== null &&
          ` por ${formatMoney(converted.paidAmount, item.currency)}`}
      </span>
    </li>
  );
}

/** Página do jogo: já está na wishlist? Senão, adicionar (outra plataforma, edição…). */
export function GameWishlistSection({ gameId, title }: { gameId: string; title: string }) {
  const wishlist = useWishlist();
  const add = useAddToWishlist();
  const [open, setOpen] = useState(false);
  const item = (wishlist.data ?? []).find(
    (candidate) => candidate.gameId === gameId && !candidate.converted,
  );
  return (
    <section aria-labelledby="titulo-wishlist-jogo" className="flex flex-col gap-2">
      <h2 id="titulo-wishlist-jogo" className="font-display text-xl">
        Wishlist
      </h2>
      {item ? (
        <p className="text-sm">
          Na sua wishlist{formatRange(item) ? ` · aceita pagar ${formatRange(item) ?? ''}` : ''}
          {inRange(item) && ' · ✓ Na sua faixa!'}.{' '}
          <Link to="/wishlist" className="text-accent hover:underline">
            Ver wishlist
          </Link>
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <span>Quer em outra plataforma ou edição?</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setOpen(true);
            }}
          >
            Adicionar à wishlist
          </Button>
        </div>
      )}
      {open && (
        <Dialog
          open
          onClose={() => {
            setOpen(false);
          }}
          title={`${title} na wishlist`}
        >
          <WishlistForm
            initial={formValuesOf()}
            submitLabel="Adicionar à wishlist"
            pending={add.isPending}
            error={add.error}
            onCancel={() => {
              setOpen(false);
            }}
            onSubmit={(input) => {
              add.mutate(
                { gameId: () => Promise.resolve(gameId), title, input },
                {
                  onSuccess: () => {
                    setOpen(false);
                  },
                },
              );
            }}
          />
        </Dialog>
      )}
    </section>
  );
}
