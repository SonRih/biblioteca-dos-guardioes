import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';

import {
  COLLECTIONS,
  waitingFor,
  type Rarity,
  type Wardrobe,
  type WardrobePiece,
  type WardrobeSkin,
} from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PageHeader } from '../../shared/ui/PageHeader';
import { MyCharacterButton } from '../companions/CharacterButtons';
import { useMyLook } from '../companions/use-companions';
import { GiftInvites } from '../gifts/GiftInvites';
import { useWardrobe } from '../progress/use-progress';
import { QueryBlock } from '../stats/parts';
import { CollectionShelf } from './CollectionShelf';
import { questEvents } from './event';
import { EventPanel } from './EventPanel';
import { ItemCard } from './ItemCard';
import { MissionBoard } from './MissionBoard';
import { PetCard } from './PetCard';
import { PieceCard } from './PieceCard';
import { RarityGuide } from './RarityGuide';
import { revealed } from './reveal';
import { RewardReveal, type Revealed } from './RewardReveal';
import { Shelf } from './Shelf';
import { SkinCard } from './SkinCard';
import { petIn } from './wear';

const TABS = [
  { id: 'skins', label: 'Skins' },
  { id: 'mascotes', label: 'Mascotes' },
  { id: 'efeitos', label: 'Efeitos' },
  { id: 'pedestais', label: 'Pedestais' },
  { id: 'sala', label: 'Sala e cartões' },
] as const;
type TabId = (typeof TABS)[number]['id'];

/** O nome muda com a aba: as skins, os mascotes. */
const FILTERS = [
  { id: null, label: ['Todas', 'Todos'] },
  { id: 'MINE', label: ['Minhas', 'Meus'] },
  { id: 'UNCOMMON', label: ['Incomuns', 'Incomuns'] },
  { id: 'RARE', label: ['Raras', 'Raros'] },
  { id: 'EPIC', label: ['Épicas', 'Épicos'] },
  { id: 'LEGENDARY', label: ['Lendárias', 'Lendários'] },
] as const satisfies readonly { id: Rarity | 'MINE' | null; label: readonly [string, string] }[];
type Filter = (typeof FILTERS)[number]['id'];

const PIECE_TABS: Record<WardrobePiece['type'], TabId> = {
  CHARACTER_PET: 'mascotes',
  CHARACTER_AURA: 'efeitos',
  CHARACTER_STAND: 'pedestais',
};

/** Em que aba está o cartão com este `id`: quem chega pelo Início cai direto nele. */
function tabOf({ skins, pieces, items }: Wardrobe, id: string): TabId | null {
  if (skins.some((skin) => skin.id === id)) return 'skins';
  const piece = pieces.find((candidate) => candidate.id === id);
  if (piece) return PIECE_TABS[piece.type];
  const item = items.find((candidate) => candidate.id === id);
  return item ? (item.type === 'CHARACTER_AURA' ? 'efeitos' : 'sala') : null;
}

const suits = (filter: Filter, item: { rarity: Rarity | null; unlockedAt: string | null }) =>
  filter === null || (filter === 'MINE' ? item.unlockedAt !== null : item.rarity === filter);

/** Skin que veio de festa ou presente: não tem missão, e só aparece para quem ganhou. */
const fromParty = (skin: WardrobeSkin) =>
  skin.unlockedAt !== null && (skin.eventSeries !== null || skin.unique);

/** Todas as skins em prateleiras; com um filtro, uma lista só. */
function Skins({
  skins,
  filter,
  card,
}: {
  skins: readonly WardrobeSkin[];
  filter: Filter;
  card: (skin: WardrobeSkin) => ReactNode;
}) {
  if (filter !== null) {
    const found = skins.filter((skin) => suits(filter, skin));
    return (
      <Shelf
        id="titulo-skins-filtro"
        title={filter === 'MINE' ? 'Suas skins' : 'Skins'}
        text={found.length === 1 ? '1 skin.' : `${String(found.length)} skins.`}
      >
        {found.map(card)}
      </Shelf>
    );
  }
  const party = skins.filter(fromParty);
  const loose = skins.filter((skin) => !skin.collection && !skin.eventSeries && !fromParty(skin));
  return (
    <>
      {party.length > 0 && (
        <Shelf
          id="titulo-das-festas"
          title="De festas e presentes"
          text="A de edição única apareceu uma vez só e não volta: é sua para sempre."
        >
          {party.map(card)}
        </Shelf>
      )}
      <Shelf
        id="titulo-skins-nivel"
        title="Por nível"
        text="A missão de cada uma abre num nível marcante."
        className="grid-cols-2 xl:grid-cols-5"
      >
        {loose.filter((skin) => skin.minLevel !== null).map(card)}
      </Shelf>
      <Shelf
        id="titulo-skins-missao"
        title="Avulsas"
        text="Raras e épicas, sem ordem: escolha a que combina com o que você joga."
      >
        {loose.filter((skin) => skin.minLevel === null && !skin.legendary).map(card)}
      </Shelf>
      {COLLECTIONS.map((collection) => (
        <CollectionShelf key={collection.key} collection={collection} skins={skins} card={card} />
      ))}
      <Shelf
        id="titulo-skins-lendarias"
        title="Lendárias"
        text="As missões mais longas. Sem prazo."
      >
        {loose.filter((skin) => skin.minLevel === null && skin.legendary).map(card)}
      </Shelf>
    </>
  );
}

function Closet({ wardrobe }: { wardrobe: Wardrobe }) {
  const look = useMyLook();
  const { skins, pieces, items, decor } = wardrobe;
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const target = hash.slice(1);
  const tab =
    TABS.find(({ id }) => id === params.get('aba'))?.id ?? tabOf(wardrobe, target) ?? 'skins';
  const [filter, setFilter] = useState<Filter>(null);
  // Fica aqui, e não no cartão: resgatada, a peça pode mudar de lugar.
  const [shown, setShown] = useState<{ reward: Revealed; collection: string | null } | null>(null);
  const reveal = (reward: Parameters<typeof revealed>[0], collection: string | null = null) => {
    const next = revealed(reward, look);
    if (next) setShown({ reward: next, collection });
  };
  useEffect(() => {
    const card = target ? document.getElementById(target) : null;
    if (!card) return;
    card.scrollIntoView({ block: 'center' });
    card.classList.add('outline-2', 'outline-offset-4', 'outline-accent');
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
  }, [target]);

  const skinCard = (skin: WardrobeSkin) => (
    <SkinCard
      key={skin.id}
      skin={skin}
      look={look}
      waiting={waitingFor(skins, skin)}
      onClaimed={() => {
        const { collection } = skin;
        const whole =
          collection !== null &&
          skins.every(
            (other) => other.collection !== collection || other === skin || other.unlockedAt,
          );
        reveal(
          { ...skin, skin: skin.piece, assetRef: null },
          whole ? (COLLECTIONS.find(({ key }) => key === collection)?.label ?? null) : null,
        );
      }}
    />
  );
  const claimed = (piece: WardrobePiece) => () => {
    reveal({ ...piece, skin: null });
  };
  const ofType = (type: WardrobePiece['type']) => pieces.filter((piece) => piece.type === type);
  const pets = ofType('CHARACTER_PET').flatMap((piece) => {
    const name = petIn(piece.assetRef);
    return name ? [{ piece, name }] : [];
  });
  const auras = ofType('CHARACTER_AURA');
  const stands = ofType('CHARACTER_STAND');
  const gifts = items.filter((item) => item.type === 'CHARACTER_AURA');
  const things = items.filter((item) => item.type !== 'CHARACTER_AURA');
  const owned = (list: readonly { unlockedAt: string | null }[]) =>
    `${String(list.filter((item) => item.unlockedAt).length)} de ${String(list.length)}`;
  const counts: Record<TabId, string> = {
    skins: owned(skins),
    mascotes: owned(pets.map(({ piece }) => piece)),
    efeitos: owned([...gifts, ...auras]),
    pedestais: owned(stands),
    sala: String(things.length),
  };
  let content: ReactNode;
  if (tab === 'skins') {
    content = <Skins skins={skins} filter={filter} card={skinCard} />;
  } else if (tab === 'mascotes') {
    content = (
      <Shelf
        id="titulo-mascotes"
        title="Mascotes"
        text="Cada um tem o próprio nível, de 1 a 30, e cresce com o XP que você ganha com ele ao lado. Os maiores levam você nas costas."
        className="xl:grid-cols-2"
      >
        {pets
          .filter(({ piece }) => suits(filter, piece))
          .map(({ piece, name }) => (
            <PetCard
              key={piece.id}
              piece={piece}
              name={name}
              look={look}
              onClaimed={claimed(piece)}
            />
          ))}
      </Shelf>
    );
  } else if (tab === 'sala') {
    content =
      things.length > 0 ? (
        <Shelf
          id="titulo-sala"
          title="Sala e cartões"
          text="O que você ganhou nas festas e nos presentes para a sala do Salão e para as suas cartas."
        >
          {things.map((item) => (
            <ItemCard key={item.id} item={item} look={look} decor={decor} />
          ))}
        </Shelf>
      ) : (
        <EmptyState
          title="Nada por aqui ainda"
          description="Decorações para a sala e cartões vêm nas festas e nos presentes ao longo do ano."
        />
      );
  } else {
    const list = tab === 'efeitos' ? auras : stands;
    content = (
      <Shelf
        id={`titulo-${tab}`}
        title={tab === 'efeitos' ? 'Efeitos' : 'Pedestais'}
        text={
          tab === 'efeitos'
            ? 'Ficam em volta do personagem, com qualquer roupa.'
            : 'Ficam debaixo do personagem, com qualquer roupa.'
        }
      >
        {tab === 'efeitos' &&
          (filter === null || filter === 'MINE') &&
          gifts.map((item) => <ItemCard key={item.id} item={item} look={look} decor={decor} />)}
        {list
          .filter((piece) => suits(filter, piece))
          .map((piece) => (
            <PieceCard key={piece.id} piece={piece} look={look} onClaimed={claimed(piece)} />
          ))}
      </Shelf>
    );
  }
  return (
    <>
      {shown && (
        <RewardReveal
          reward={shown.reward}
          completed={shown.collection ?? undefined}
          onClose={() => {
            setShown(null);
          }}
        />
      )}
      <GiftInvites always />
      {wardrobe.choosing && <MissionBoard wardrobe={wardrobe} look={look} onClaimed={reveal} />}
      {questEvents(wardrobe.events).map((event) => (
        <EventPanel
          key={event.key}
          event={event}
          look={look}
          onClaimed={(prize) => {
            const skin = skins.find(({ id }) => id === prize.id);
            if (skin) reveal({ ...prize, skin: skin.piece });
          }}
        />
      ))}
      <div className="flex flex-col gap-4">
        <nav
          aria-label="Partes do guarda-roupa"
          className="-mx-4 flex gap-1.5 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0"
        >
          {TABS.map(({ id, label }) => (
            <Link
              key={id}
              to={`?aba=${id}`}
              replace
              preventScrollReset
              aria-current={tab === id ? 'page' : undefined}
              className={cn(
                'flex shrink-0 items-baseline gap-2 border-b-2 px-3 py-3 whitespace-nowrap sm:px-4 sm:text-lg',
                tab === id
                  ? 'border-accent text-text'
                  : 'border-transparent text-muted hover:text-text',
              )}
            >
              {label}
              <span className="text-sm text-muted tabular-nums">{counts[id]}</span>
            </Link>
          ))}
        </nav>
        {tab !== 'sala' && (
          <div role="group" aria-label="Mostrar" className="flex flex-wrap gap-2">
            {FILTERS.map(({ id, label }) => (
              <button
                key={label[0]}
                type="button"
                aria-pressed={filter === id}
                onClick={() => {
                  setFilter(id);
                }}
                className={cn(
                  'h-9 rounded-full border px-4 text-sm',
                  filter === id
                    ? 'border-accent bg-accent/15 text-text'
                    : 'border-border-strong text-muted hover:text-text',
                )}
              >
                {label[tab === 'skins' ? 0 : 1]}
              </button>
            ))}
          </div>
        )}
      </div>
      {tab === 'skins' && filter === null && <RarityGuide />}
      {content}
    </>
  );
}

/** Guarda-roupa (ADR-094, ADR-125): as missões de agora, o que a pessoa já tem, o que falta e como ganhar. */
export function WardrobePage() {
  const wardrobe = useWardrobe();
  return (
    <section aria-labelledby="titulo-guarda-roupa" className="flex flex-col gap-10">
      <PageHeader
        id="titulo-guarda-roupa"
        title="Guarda-roupa"
        description={
          <>
            Skins, mascotes, efeitos e pedestais para o seu personagem e para os heróis do{' '}
            <Link to="/companheiros" className="text-accent underline">
              Salão
            </Link>
            .
          </>
        }
      >
        <MyCharacterButton />
      </PageHeader>
      <QueryBlock query={wardrobe} label="o guarda-roupa" className="h-96">
        {(data) => <Closet wardrobe={data} />}
      </QueryBlock>
    </section>
  );
}
