import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import {
  buildGameCards,
  nextCards,
  RARITIES,
  RARITY_LABELS,
  sortCards,
  yearCards,
  type CardOrder,
  type GameCard,
  type Rarity,
} from '../../domain/cards/cards';
import type { WardrobeItem } from '../../domain/wardrobe/wardrobe';
import { formatGameRating, formatRating } from '../../domain/library/rating';
import trofeu from '../../shared/arte/trofeu.webp';
import { formatDuration, formatPartialDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Select } from '../../shared/ui/Select';
import { useAccount } from '../account/account-queries';
import { CharacterFigure } from '../characters/CharacterFigure';
import { heroLook } from '../companions/figures';
import { useCompanions, useMyLook } from '../companions/use-companions';
import { keepsakeArt } from '../gifts/gift-art';
import { KeepsakeCard } from '../gifts/KeepsakeCard';
import { participantLabel, PLAY_MODE_LABELS } from '../journey/labels';
import { useHallOfFame, useJourney } from '../journey/use-journey';
import { useMyLibrary } from '../library/use-library';
import { useWardrobe } from '../progress/use-progress';
import { QueryBlock } from '../stats/parts';
import { CardShell, GameCardFace, KeepsakeFace, YearCardFace } from './CardFace';

const ORDERS: Record<CardOrder, string> = {
  raridade: 'Raridade',
  recentes: 'Mais recentes',
  numero: 'Número',
  titulo: 'Título',
};

const GRID =
  'grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] sm:gap-6';

/** Quem estava junto, com o personagem de cada um quando a pessoa é do Salão. */
function Party({ userGameId }: { userGameId: string }) {
  const journey = useJourney(userGameId);
  const companions = useCompanions();
  const heroes = companions.data ?? [];
  const names = [
    ...new Set(
      (journey.data?.completions ?? []).flatMap((item) => item.participants.map(participantLabel)),
    ),
  ];
  if (names.length === 0) {
    return null;
  }
  return (
    <div>
      <h3 className="mb-2 font-semibold">Quem zerou com você</h3>
      <ul className="flex flex-wrap gap-4">
        {names.map((name) => {
          const hero = heroes.find((item) => item.name === name || item.nickname === name);
          return (
            <li key={name} className="flex w-20 flex-col items-center text-center text-sm">
              {hero && (
                <CharacterFigure look={heroLook(hero, heroes)} scale={0.5} className="w-20" />
              )}
              {name}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A carta de perto: grande, inclinável, com a história dela ao lado. */
function CardDetail({ card }: { card: GameCard }) {
  const { hall } = card;
  const facts: [string, string][] = [
    ['Zerado', hall.count === 1 ? '1 vez' : `${String(hall.count)} vezes`],
    [hall.count === 1 ? 'Quando' : 'Primeira vez', formatPartialDate(hall.first)],
    ...(hall.count > 1 ? [['Última vez', formatPartialDate(hall.last)] as [string, string]] : []),
    ['Modo', hall.modes.map((mode) => PLAY_MODE_LABELS[mode]).join(', ')],
    ...(hall.rating !== null
      ? [
          [
            'Sua nota',
            hall.masterpiece ? formatGameRating(10, true) : formatRating(hall.rating),
          ] as [string, string],
        ]
      : []),
    ...(hall.lastDurationSeconds
      ? [['Tempo para zerar', formatDuration(hall.lastDurationSeconds)] as [string, string]]
      : []),
  ];
  return (
    <div className="grid items-center gap-8 sm:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
      <GameCardFace card={card} className="mx-auto w-full max-w-76" />
      <div className="flex flex-col gap-5">
        <div>
          <h3 className="font-semibold">
            Por que é {RARITY_LABELS[card.rarity].one.toLowerCase()}
          </h3>
          {card.reasons.length > 0 ? (
            <ul className="mt-1 list-disc pl-5">
              {card.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted">
              Zerar de novo, zerar em co-op ou dar uma nota alta deixa esta carta mais rara.
            </p>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="font-display text-lg">{value}</dd>
            </div>
          ))}
        </dl>
        <Party userGameId={hall.userGameId} />
        <Link
          to={`/biblioteca/jogo/${hall.userGameId}`}
          className="self-start text-accent hover:underline"
        >
          Abrir a página do jogo
        </Link>
      </div>
    </div>
  );
}

/** Valor do filtro dos cartões ganhos em festas, ao lado das raridades. */
const UNIQUE = 'UNICA';

function Album({
  cards,
  keepsakes,
  name,
}: {
  cards: GameCard[];
  keepsakes: WardrobeItem[];
  name: string;
}) {
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<GameCard | WardrobeItem | null>(null);
  const rarity = RARITIES.find((item) => item === params.get('raridade')) ?? null;
  const onlyUnique = params.get('raridade') === UNIQUE;
  const orderParam = params.get('ordem');
  const order: CardOrder =
    orderParam && orderParam in ORDERS ? (orderParam as CardOrder) : 'raridade';
  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const count = (item: Rarity) => cards.filter((card) => card.rarity === item).length;
  const shown = onlyUnique
    ? []
    : sortCards(rarity ? cards.filter((card) => card.rarity === rarity) : cards, order);
  return (
    <section aria-labelledby="titulo-album" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-3">
          <h2 id="titulo-album" className="font-display text-2xl">
            Seu álbum
          </h2>
          <div role="group" aria-label="Raridade" className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={rarity === null && !onlyUnique ? 'primary' : 'secondary'}
              aria-pressed={rarity === null && !onlyUnique}
              onClick={() => {
                set('raridade', null);
              }}
            >
              Todas ({cards.length + keepsakes.length})
            </Button>
            {keepsakes.length > 0 && (
              <Button
                size="sm"
                variant={onlyUnique ? 'primary' : 'secondary'}
                aria-pressed={onlyUnique}
                onClick={() => {
                  set('raridade', UNIQUE);
                }}
              >
                Edição única ({keepsakes.length})
              </Button>
            )}
            {[...RARITIES].reverse().map((item) => (
              <Button
                key={item}
                size="sm"
                variant={rarity === item ? 'primary' : 'secondary'}
                aria-pressed={rarity === item}
                disabled={count(item) === 0}
                onClick={() => {
                  set('raridade', item);
                }}
              >
                {RARITY_LABELS[item].many} ({count(item)})
              </Button>
            ))}
          </div>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Ordenar por</span>
          <Select
            value={order}
            onChange={(event) => {
              set('ordem', event.target.value === 'raridade' ? null : event.target.value);
            }}
          >
            {(Object.keys(ORDERS) as CardOrder[]).map((value) => (
              <option key={value} value={value}>
                {ORDERS[value]}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <ul aria-label="Cartas" className={GRID}>
        {rarity === null &&
          keepsakes.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  setOpen(item);
                }}
                className="block w-full rounded-2xl p-1"
              >
                <KeepsakeFace assetRef={item.assetRef} />
              </button>
            </li>
          ))}
        {shown.map((card) => (
          <li key={card.hall.userGameId}>
            <button
              type="button"
              onClick={() => {
                setOpen(card);
              }}
              className="block w-full rounded-2xl p-1"
            >
              <GameCardFace card={card} />
            </button>
          </li>
        ))}
      </ul>
      <Dialog
        open={open !== null}
        onClose={() => {
          setOpen(null);
        }}
        title={open === null ? '' : 'hall' in open ? open.hall.title : open.name}
        className="max-w-3xl"
      >
        {open &&
          ('hall' in open ? (
            <CardDetail card={open} />
          ) : (
            <KeepsakeCard assetRef={open.assetRef} keepsake={open.keepsake} name={name} />
          ))}
      </Dialog>
    </section>
  );
}

function Next() {
  const items = nextCards(useMyLibrary().data ?? []);
  if (items.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="titulo-proximas" className="flex flex-col gap-4">
      <div>
        <h2 id="titulo-proximas" className="font-display text-2xl">
          Próximas cartas
        </h2>
        <p className="text-muted">O que você está jogando. Zere para a carta entrar no álbum.</p>
      </div>
      <ul className={GRID}>
        {items.map((item) => (
          <li key={item.userGameId} className="p-1">
            <Link to={`/biblioteca/jogo/${item.userGameId}`} className="block rounded-2xl">
              <CardShell
                rarity="COMUM"
                art={
                  item.coverUrl && (
                    <img
                      src={item.coverUrl}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 size-full object-cover opacity-45 grayscale"
                    />
                  )
                }
              >
                <span className="absolute inset-0 grid place-items-center pb-[20cqw] font-display text-[40cqw] text-white/60">
                  ?
                </span>
                <span className="absolute inset-x-[6cqw] bottom-[6cqw] line-clamp-3 text-left font-display text-[8cqw] leading-tight text-white">
                  {item.title}
                </span>
              </CardShell>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Minhas cartas (ADR-093): uma carta por jogo zerado, a de cada ano e as próximas. Tudo é derivado do
 * que a pessoa registrou; só ela vê.
 */
export function CardsPage() {
  const hall = useHallOfFame();
  const look = useMyLook();
  const name = useAccount().data?.profile.displayName ?? '';
  const keepsakes = (useWardrobe().data?.items ?? []).filter(
    (item) => item.type === 'KEEPSAKE' && keepsakeArt(item.assetRef),
  );
  return (
    <section aria-labelledby="titulo-cartas" className="flex flex-col gap-10">
      <PageHeader
        id="titulo-cartas"
        title="Minhas cartas"
        description="Cada jogo zerado vira uma carta, e a raridade vem do que você fez com ele. Só você vê."
      >
        <Link
          to="/cartao"
          className="inline-flex h-10 items-center rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover"
        >
          Fazer meu cartão
        </Link>
      </PageHeader>
      <QueryBlock query={hall} label="as cartas">
        {(games) => {
          if (games.length === 0) {
            return keepsakes.length > 0 ? (
              <Album cards={[]} keepsakes={keepsakes} name={name} />
            ) : (
              <EmptyState
                art={trofeu}
                title="Seu álbum começa no primeiro jogo zerado"
                description="Registre uma conclusão, mesmo antiga e sem data exata, e a carta aparece aqui."
              />
            );
          }
          return (
            <>
              <Album cards={buildGameCards(games)} keepsakes={keepsakes} name={name} />
              <section aria-labelledby="titulo-anos" className="flex flex-col gap-4">
                <h2 id="titulo-anos" className="font-display text-2xl">
                  Cartas do ano
                </h2>
                <ul className={GRID}>
                  {yearCards(games).map((card) => (
                    <li key={card.year} className="p-1">
                      <YearCardFace card={card} name={name} look={look} />
                    </li>
                  ))}
                </ul>
              </section>
            </>
          );
        }}
      </QueryBlock>
      <Next />
    </section>
  );
}
