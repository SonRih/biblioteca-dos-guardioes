import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import {
  formatMoney,
  parseAmount,
  PURCHASE_AMOUNT_MAX,
  type PurchaseInput,
} from '../../domain/purchases/purchases';
import type { MissingPriceItem } from '../../domain/prices/types';
import { uuidv7 } from '../../shared/id';
import { formatDuration } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Input } from '../../shared/ui/Input';
import { Select } from '../../shared/ui/Select';
import { PlatformOptions } from '../library/components/PlatformOptions';
import { usePlatforms } from '../library/library-queries';
import { useCurrentUserId } from '../account/account-queries';
import { usePurchaseMutations } from '../purchases/use-purchases';
import { QueryBlock } from '../stats/parts';
import { PriceAttribution } from './PriceAttribution';
import { useMissingPrices } from './use-prices';

const PAGE = 50;

function input(currency: string, amount: number, store: string | null): PurchaseInput {
  return {
    platformId: null,
    store,
    amount,
    currency,
    purchasedOn: { date: null, precision: 'UNKNOWN' },
    note: null,
  };
}

function Row({ item, currency }: { item: MissingPriceItem; currency: string }) {
  const { save } = usePurchaseMutations(item.userGameId);
  const queryClient = useQueryClient();
  const userId = useCurrentUserId();
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = (amount: number, store: string | null) => {
    save.mutate(
      { purchaseId: uuidv7(), input: input(currency, amount, store), isNew: true },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: ['prices', userId] });
        },
      },
    );
  };

  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <Link
        to={`/biblioteca/jogo/${item.userGameId}`}
        className="flex min-w-0 items-center gap-3 text-accent hover:text-accent-hover"
      >
        <CoverImage title={item.title} url={item.coverUrl} className="w-8 shrink-0" />
        <span className="min-w-0">
          <span className="block truncate">{item.title}</span>
          <span className="block text-xs text-muted">
            {item.platforms.join(', ') || 'sem loja'} · {formatDuration(item.seconds)}
            {item.isFree ? ' · grátis na loja' : ''}
          </span>
        </span>
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1 text-sm">
          <span className="sr-only">{`Quanto paguei em ${item.title}`}</span>
          <Input
            inputMode="decimal"
            placeholder="R$ 0,00"
            className="h-9 w-28"
            value={text}
            aria-invalid={invalid}
            onChange={(event) => {
              setText(event.target.value);
              setInvalid(false);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                const amount = parseAmount(text);
                if (amount === null || amount > PURCHASE_AMOUNT_MAX) {
                  setInvalid(true);
                } else {
                  submit(amount, null);
                }
              }
            }}
          />
        </label>
        <Button
          size="sm"
          loading={save.isPending}
          onClick={() => {
            const amount = parseAmount(text);
            if (amount === null || amount > PURCHASE_AMOUNT_MAX) {
              setInvalid(true);
            } else {
              submit(amount, null);
            }
          }}
        >
          Salvar
        </Button>
        {item.suggested !== null && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setText(String(item.suggested).replace('.', ','));
              setInvalid(false);
            }}
          >
            {`Usar ${formatMoney(item.suggested, currency)} (${
              item.suggestedBasis === 'LOW' ? 'menor preço' : 'preço atual'
            })`}
          </Button>
        )}
        <Button
          size="sm"
          variant="secondary"
          disabled={save.isPending}
          onClick={() => {
            submit(0, 'Grátis');
          }}
        >
          Grátis
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={save.isPending}
          onClick={() => {
            submit(0, 'Presente');
          }}
        >
          Presente
        </Button>
      </div>
      {invalid && (
        <p role="alert" className="text-sm text-danger sm:basis-full">
          Informe um valor como 49,90.
        </p>
      )}
    </li>
  );
}

/**
 * "Quanto paguei?" (Fase 14B): lista os jogos sem preço pago, com edição rápida em linha e atalhos
 * "grátis" e "presente" (compra de R$ 0). A sugestão do preço de tabela é só ponto de partida: nada é
 * gravado sem o dono confirmar.
 */
export function PaidPricesPage() {
  const [params, setParams] = useSearchParams();
  const platformId = params.get('plataforma');
  const [limit, setLimit] = useState(PAGE);
  const platforms = usePlatforms();
  const missing = useMissingPrices(platformId, limit);
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <Link
          to="/estatisticas?visao=valor"
          className="text-sm text-accent hover:text-accent-hover"
        >
          ← Valor da biblioteca
        </Link>
        <h1 className="font-display text-3xl sm:text-4xl">Quanto paguei?</h1>
        <p className="text-muted">
          Informe o que você pagou em cada jogo. Presentes e jogos grátis valem R$ 0. O preço que
          você pagou sempre vence o preço de tabela; sem ele, o valor é estimado.
        </p>
      </header>
      <label className="flex max-w-xs flex-col gap-1 text-sm">
        <span className="text-muted">Loja ou plataforma</span>
        <Select
          value={platformId ?? ''}
          onChange={(event) => {
            const next = new URLSearchParams(params);
            if (event.target.value) {
              next.set('plataforma', event.target.value);
            } else {
              next.delete('plataforma');
            }
            setParams(next, { replace: true });
          }}
        >
          <option value="">Todas</option>
          <PlatformOptions platforms={platforms.data ?? []} scope="filter" />
        </Select>
      </label>
      <QueryBlock query={missing} label="os jogos sem preço">
        {(data) =>
          data.items.length === 0 ? (
            <p className="rounded-xl border border-border bg-surface p-4 text-sm">
              Nenhum jogo sem preço informado. Tudo certo por aqui.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted">
                {data.total === 1 ? '1 jogo' : `${String(data.total)} jogos`} sem preço informado,
                dos mais jogados para os menos jogados.
              </p>
              <ul aria-label="Jogos sem preço" className="divide-y divide-border">
                {data.items.map((item) => (
                  <Row key={item.userGameId} item={item} currency={data.currency} />
                ))}
              </ul>
              {data.items.length < data.total && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setLimit((value) => Math.min(value + PAGE, 200));
                  }}
                >
                  Mostrar mais
                </Button>
              )}
            </div>
          )
        }
      </QueryBlock>
      <PriceAttribution />
    </div>
  );
}
