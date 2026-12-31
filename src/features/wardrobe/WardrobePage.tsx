import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';

import { AURAS } from '../../domain/characters/catalog';
import {
  collectionStep,
  fullLegend,
  showpiece,
  type CharacterLook,
} from '../../domain/characters/look';
import {
  claimable,
  COLLECTIONS,
  displayLook,
  displaySkin,
  SKIN_MOTTOS,
  skinPiece,
  stageOpen,
  wearSkin,
  type GameEvent,
  type Wardrobe,
  type WardrobeItem,
  type WardrobePiece,
  type WardrobeSkin,
  waitingFor,
} from '../../domain/wardrobe/wardrobe';
import { skinModel } from '../../domain/wardrobe/models';
import { cn } from '../../shared/cn';
import { useLiveEffects } from '../../shared/fx/prefs';
import { formatInstantDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { PageHeader } from '../../shared/ui/PageHeader';
import { useToast } from '../../shared/ui/toast-context';
import { avatarFrameArt } from '../account/components/avatar-borders';
import { CharacterFigure } from '../characters/CharacterFigure';
import { EnteringFigure } from '../characters/Entrance';
import { LEGEND_STANDS } from '../characters/stands';
import { StagePicker } from '../characters/StagePicker';
import { TurnButton } from '../characters/TurnButton';
import { MyCharacterButton } from '../companions/CharacterButtons';
import { useCompanionActions, useMyLook } from '../companions/use-companions';
import { useUserClock } from '../journey/use-journey';
import { ProfileBanner } from '../profile/ProfileBanner';
import { RoomScene } from '../companions/RoomScene';
import { roomDecor } from '../companions/rooms';
import { GiftInvite } from '../gifts/GiftInvite';
import { keepsakeArt } from '../gifts/gift-art';
import { KeepsakeCover } from '../gifts/KeepsakeCard';
import { useClaimSkin, useSetRoomDecor, useWardrobe } from '../progress/use-progress';
import { QueryBlock } from '../stats/parts';
import { eventInfo, eventWhen, questEvents } from './event';
import { PetCard } from './PetCard';
import { Bar, QuestList } from './QuestList';
import { RarityLabel } from './Rarity';
import { SkinReveal, type Revealed } from './SkinReveal';
import { petIn, withPiece } from './wear';

/** Edição única (ADR-095): a festa dela aconteceu uma vez só. Azul de gelo com fio dourado. */
const UNIQUE =
  'border-[#9fdcff]/70 bg-[radial-gradient(circle_at_50%_26%,rgb(120_200_255/0.3),transparent_60%),linear-gradient(160deg,#10263c,#141a2c_60%,#2a2413)]';

/** Peça já ganha: as missões cumpridas ficam no cartão, como as de quem ainda falta (ADR-112). */
function HowEarned({ item }: { item: WardrobeSkin | WardrobePiece }) {
  if (!item.unlockedAt) return null;
  if (item.quests.length > 0) return <QuestList quests={item.quests} />;
  const level = 'unlockLevel' in item ? item.unlockLevel : null;
  const source = 'eventSeries' in item ? eventInfo(item.eventSeries ?? '')?.source : null;
  return (
    <p className="text-sm text-emerald-300">
      {level !== null
        ? `Nível ${String(level)} alcançado`
        : (source ?? `Sua desde ${formatInstantDate(item.unlockedAt)}`)}
    </p>
  );
}

/** Uma skin no corpo da própria pessoa: vestir, resgatar ou o que falta. */
function SkinCard({
  skin,
  level,
  look,
  waiting = null,
  onClaimed,
}: {
  skin: WardrobeSkin;
  level: number;
  look: CharacterLook;
  /** A etapa anterior da coleção, ainda não resgatada. */
  waiting?: WardrobeSkin | null;
  onClaimed: (skin: Revealed) => void;
}) {
  const claim = useClaimSkin();
  const { setLook } = useCompanionActions();
  const toast = useToast();
  const live = useLiveEffects();
  const owned = skin.unlockedAt !== null;
  const worn = look.outfit === skin.piece && look.hat === skin.piece;
  // Só a lendária feita de peças tem estágios; o personagem pronto já vem completo (ADR-120).
  const legend = fullLegend({ outfit: skin.piece, hat: skin.piece }) !== null;
  // Skin de festa também se apresenta (ADR-107): cartão largo e entrada própria.
  const show = showpiece(wearSkin(look, skin.piece)) !== null;
  const wide = skin.legendary || show;
  const [stage, setStage] = useState(worn ? look.stage : null);
  const [play, setPlay] = useState(0);
  const wearing = worn && look.stage === stage;
  const dressed = { ...wearSkin(look, skin.piece), stage };
  // Na vitrine, só a skin; o efeito e o mascote aparecem quando ela está vestida (ADR-119).
  // Na vitrine, a foto de quem apresenta a skin; em 3D, ela aparece em quem vai usar.
  const shown = wearing ? dressed : { ...skinModel(skin.piece), stage };
  let action: ReactNode;
  if (owned && !stageOpen(stage, skin.finished)) {
    action = <p className="text-sm text-muted">Você está vendo como ela vai ficar.</p>;
  } else if (owned) {
    action = (
      <Button
        variant={wearing ? 'secondary' : 'primary'}
        disabled={wearing}
        loading={setLook.isPending}
        onClick={() => {
          setLook.mutate(
            { companionId: null, look: dressed },
            {
              onSuccess: () => {
                setPlay((times) => times + 1);
              },
              onError: () => {
                toast.show({ tone: 'error', title: 'Não foi possível vestir a skin.' });
              },
            },
          );
        }}
      >
        {wearing ? 'Vestindo' : 'Vestir'}
      </Button>
    );
  } else if (waiting) {
    action = (
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">Resgate {waiting.name} para liberar.</p>
        <QuestList quests={skin.quests} />
      </div>
    );
  } else if (claimable(skin)) {
    action = (
      <Button
        loading={claim.isPending}
        onClick={() => {
          claim.mutate(
            { id: skin.id, name: skin.name, quiet: true },
            {
              onSuccess: () => {
                onClaimed({ ...skin, look: dressed });
              },
            },
          );
        }}
      >
        Resgatar
      </Button>
    );
  } else if (skin.unlockLevel !== null) {
    action = (
      <div className="flex flex-col gap-1.5 text-sm">
        <span className="flex flex-wrap justify-between gap-x-3">
          <span>Chegar ao nível {skin.unlockLevel}</span>
          <span className="text-muted">você está no {level}</span>
        </span>
        <Bar value={level} target={skin.unlockLevel} label={`Nível ${String(skin.unlockLevel)}`} />
      </div>
    );
  } else if (skin.eventSeries) {
    action = <p className="text-sm text-muted">{eventInfo(skin.eventSeries)?.source}</p>;
  } else {
    action = <QuestList quests={skin.quests} />;
  }
  return (
    <li
      id={skin.id}
      data-skin={skin.piece}
      className={cn(
        'relative isolate flex flex-col gap-4 overflow-hidden rounded-2xl border p-3 sm:p-5',
        wide && 'sm:flex-row sm:items-center',
        show && !legend && 'col-span-2 4xl:col-span-1',
        skin.legendary
          ? 'border-gold/60 bg-[radial-gradient(circle_at_50%_28%,rgb(233_196_106/0.28),transparent_62%)]'
          : skin.unique && owned
            ? UNIQUE
            : owned
              ? 'border-accent/60 bg-[radial-gradient(circle_at_50%_30%,rgb(240_166_58/0.2),transparent_60%)]'
              : 'border-border bg-surface',
      )}
    >
      <EnteringFigure
        look={shown}
        play={play}
        className={cn(
          'mx-auto w-full',
          wide ? 'max-w-80 shrink-0 sm:w-[48%]' : 'max-w-68',
          !owned && (waiting !== null || !claimable(skin)) && 'opacity-80 saturate-[0.65]',
        )}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h3
          className={cn(
            'font-display text-lg leading-tight sm:text-xl',
            skin.legendary && 'text-gold',
            wide && 'sm:text-2xl',
          )}
        >
          {skin.name}
          <RarityLabel rarity={skin.rarity} className="mt-1" />
        </h3>
        {SKIN_MOTTOS[skin.piece] && (
          <p className="text-sm text-muted">{SKIN_MOTTOS[skin.piece]}.</p>
        )}
        {legend && owned && (
          <StagePicker value={stage} finished={skin.finished} onChange={setStage} />
        )}
        <HowEarned item={skin} />
        {action}
        <div className="mt-auto flex flex-wrap gap-2">
          {live && (show || collectionStep(shown)) && (
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Ver a entrada de ${skin.name}`}
              onClick={() => {
                setPlay((times) => times + 1);
              }}
            >
              Ver a entrada
            </Button>
          )}
          <TurnButton
            look={wearing ? dressed : { ...displaySkin(look, skin.piece), stage }}
            name={skin.name}
            className="flex-1 whitespace-nowrap"
          />
        </div>
      </div>
    </li>
  );
}

/** Um pedaço da sala, com a decoração posta. */
function RoomPreview({
  look,
  decor,
  className,
}: {
  look: CharacterLook;
  decor: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('relative block aspect-[4/5] overflow-hidden rounded-xl', className)}
    >
      <RoomScene
        level={1}
        mine={look}
        decor={decor}
        className="absolute left-[-32%] top-0 h-full"
      />
    </span>
  );
}

/** Só a skin gira; moldura, banner e sala não têm costas. */
function TurnPrize({ prize, look }: { prize: GameEvent['prizes'][number]; look: CharacterLook }) {
  const piece = skinPiece(prize.assetRef);
  return piece ? <TurnButton look={displaySkin(look, piece)} name={prize.name} /> : null;
}

function Prize({ prize, look }: { prize: GameEvent['prizes'][number]; look: CharacterLook }) {
  const piece = skinPiece(prize.assetRef);
  if (piece) {
    return <CharacterFigure look={skinModel(piece)} className="h-44 w-auto" />;
  }
  if (roomDecor(prize.assetRef)) {
    return <RoomPreview look={look} decor={prize.assetRef} className="h-44" />;
  }
  const frame = avatarFrameArt(prize.assetRef);
  if (frame) {
    return <img src={frame} alt="" className="size-36" />;
  }
  return (
    <span className="relative block aspect-[5/2] w-full max-w-72 overflow-hidden rounded-lg">
      <ProfileBanner art={prize.assetRef} shaded={false} />
    </span>
  );
}

/** Efeito, decoração ou lembrança que a pessoa já tem. */
function ItemCard({
  item,
  look,
  decor,
}: {
  item: WardrobeItem;
  look: CharacterLook;
  decor: string | null;
}) {
  const { setLook } = useCompanionActions();
  const setDecor = useSetRoomDecor();
  const toast = useToast();
  let preview: ReactNode;
  let action: ReactNode;
  if (item.type === 'CHARACTER_AURA') {
    const aura = AURAS.find(({ value }) => `aura-${value}` === item.assetRef)?.value;
    if (!aura) return null;
    const on = look.aura === aura;
    preview = (
      <CharacterFigure look={{ ...displayLook(look), aura }} className="mx-auto w-full max-w-52" />
    );
    action = (
      <Button
        variant={on ? 'secondary' : 'primary'}
        loading={setLook.isPending}
        onClick={() => {
          setLook.mutate(
            { companionId: null, look: { ...look, aura: on ? null : aura } },
            {
              onError: () => {
                toast.show({ tone: 'error', title: 'Não foi possível trocar o efeito.' });
              },
            },
          );
        }}
      >
        {on ? 'Tirar o efeito' : 'Usar o efeito'}
      </Button>
    );
  } else if (item.type === 'ROOM_DECOR') {
    if (!roomDecor(item.assetRef)) return null;
    const on = decor === item.assetRef;
    preview = <RoomPreview look={look} decor={item.assetRef} className="mx-auto w-full max-w-52" />;
    action = (
      <Button
        variant={on ? 'secondary' : 'primary'}
        loading={setDecor.isPending}
        onClick={() => {
          setDecor.mutate(on ? null : item.id);
        }}
      >
        {on ? 'Tirar da sala' : 'Pôr na sala'}
      </Button>
    );
  } else {
    if (!keepsakeArt(item.assetRef)) return null;
    preview = (
      <KeepsakeCover
        assetRef={item.assetRef}
        className="mx-auto aspect-[4/5] w-full max-w-52 -rotate-2"
      />
    );
    action = (
      <Link
        to="/cartas"
        className="inline-flex h-10 items-center justify-center rounded-md border border-border-strong bg-surface-raised px-4 font-medium hover:border-accent/60"
      >
        Ler o cartão
      </Link>
    );
  }
  return (
    <li
      data-item={item.assetRef}
      className={cn(
        'relative isolate flex flex-col gap-4 overflow-hidden rounded-2xl border p-3 sm:p-5',
        item.unique ? UNIQUE : 'border-accent/60 bg-surface',
      )}
    >
      {preview}
      <div className="mt-auto flex flex-col gap-3">
        <h3 className="font-display text-lg leading-tight sm:text-xl">
          {item.name}
          {item.unique && <RarityLabel rarity="UNIQUE" className="mt-0.5" />}
        </h3>
        {action}
      </div>
    </li>
  );
}

/** Efeito de missão (ADR-097): usar, resgatar ou o que falta. */
function PieceCard({ piece, look }: { piece: WardrobePiece; look: CharacterLook }) {
  const claim = useClaimSkin();
  const { setLook } = useCompanionActions();
  const toast = useToast();
  const worn = withPiece(displayLook(look), piece.assetRef, true);
  if (!worn) return null;
  const on = worn.aura === look.aura;
  const owned = piece.unlockedAt !== null;
  let action: ReactNode;
  if (owned) {
    action = (
      <Button
        variant={on ? 'secondary' : 'primary'}
        loading={setLook.isPending}
        onClick={() => {
          setLook.mutate(
            { companionId: null, look: withPiece(look, piece.assetRef, !on) },
            {
              onError: () => {
                toast.show({ tone: 'error', title: 'Não foi possível trocar. Nada mudou.' });
              },
            },
          );
        }}
      >
        {on ? 'Tirar' : 'Usar'}
      </Button>
    );
  } else if (claimable(piece)) {
    action = (
      <Button
        loading={claim.isPending}
        onClick={() => {
          claim.mutate({ id: piece.id, name: piece.name });
        }}
      >
        Resgatar
      </Button>
    );
  } else {
    action = <QuestList quests={piece.quests} />;
  }
  return (
    <li
      id={piece.id}
      data-item={piece.assetRef}
      className={cn(
        'relative isolate flex flex-col gap-4 overflow-hidden rounded-2xl border p-3 sm:p-5',
        owned
          ? 'border-accent/60 bg-[radial-gradient(circle_at_50%_30%,rgb(240_166_58/0.2),transparent_60%)]'
          : 'border-border bg-surface',
      )}
    >
      <CharacterFigure
        look={worn}
        className={cn(
          'mx-auto w-full max-w-52',
          !owned && !claimable(piece) && 'opacity-80 saturate-[0.65]',
        )}
      />
      <div className="mt-auto flex flex-col gap-3">
        <h3 className="font-display text-lg leading-tight sm:text-xl">
          {piece.name}
          <RarityLabel rarity={piece.rarity} className="mt-1" />
        </h3>
        <HowEarned item={piece} />
        {action}
      </div>
    </li>
  );
}

/** O evento de agora ou o próximo: missões e o baú com um prêmio para escolher. */
function EventPanel({
  event,
  look,
  onClaimed,
}: {
  event: GameEvent;
  look: CharacterLook;
  onClaimed: (skin: Revealed) => void;
}) {
  const { today } = useUserClock();
  const claim = useClaimSkin();
  const ready = event.open && event.done >= event.needs && event.picked === null;
  const missing = event.needs - event.done;
  const info = eventInfo(event.series);
  const titleId = `titulo-evento-${event.key}`;
  return (
    <section
      id={event.key}
      aria-labelledby={titleId}
      className="relative isolate scroll-mt-24 overflow-hidden rounded-3xl border border-[#c8231c]/60 bg-[#1b0b1f]"
    >
      <img
        src={info?.art}
        alt=""
        className="h-40 w-full object-cover object-[72%_50%] [mask-image:linear-gradient(black_55%,transparent)] sm:h-64 2xl:h-80"
      />
      <div className="flex flex-col gap-6 p-5 pt-0 sm:p-8 sm:pt-0">
        <div className="-mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id={titleId} className="font-display text-3xl sm:text-4xl">
            {event.name}
          </h2>
          <p className="text-[#ffc98a]">{eventWhen(event, today)}</p>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="flex flex-col gap-4">
            <p>
              {event.picked
                ? info?.after
                : ready
                  ? 'Missões cumpridas. Escolha um prêmio.'
                  : event.open
                    ? `Cumpra mais ${missing === 1 ? 'uma missão' : `${String(missing)} missões`} para abrir o baú e escolher um prêmio.`
                    : `Cumpra ${String(event.needs)} das ${String(event.quests.length)} missões durante o evento para abrir o baú e escolher um prêmio.`}
            </p>
            <QuestList quests={event.quests} />
            <p className="text-sm text-muted">
              Vale o que você registrar aqui durante o evento. Importação não conta.
            </p>
          </div>
          <ul aria-label="Prêmios do baú" className="grid gap-4 sm:grid-cols-3">
            {event.prizes.map((prize) => (
              <li
                key={prize.id}
                className={cn(
                  'flex flex-col items-center gap-3 rounded-2xl border bg-black/25 p-4 text-center',
                  prize.owned ? 'border-accent' : 'border-white/10',
                )}
              >
                <span aria-hidden="true" className="grid h-44 w-full place-items-center">
                  <Prize prize={prize} look={look} />
                </span>
                <span className="font-display leading-tight">
                  {prize.name}
                  {prize.unique && (
                    <span className="mt-1 block font-sans text-sm text-[#a9e0ff]">
                      Só nesta edição, não volta
                    </span>
                  )}
                </span>
                <TurnPrize prize={prize} look={look} />
                {prize.owned ? (
                  <span className="mt-auto text-sm text-accent">É seu</span>
                ) : (
                  ready && (
                    <Button
                      size="sm"
                      className="mt-auto"
                      loading={claim.isPending && claim.variables.id === prize.id}
                      disabled={claim.isPending}
                      aria-label={`Escolher ${prize.name}`}
                      onClick={() => {
                        const piece = skinPiece(prize.assetRef);
                        claim.mutate(
                          {
                            id: prize.id,
                            name: prize.name,
                            eventKey: event.key,
                            quiet: piece !== null,
                          },
                          {
                            onSuccess: () => {
                              if (!piece) return;
                              onClaimed({
                                piece,
                                name: prize.name,
                                rarity: prize.unique ? 'UNIQUE' : null,
                                look: wearSkin(look, piece),
                              });
                            },
                          },
                        );
                      }}
                    >
                      Escolher
                    </Button>
                  )
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Onde a pessoa está na coleção e o que falta para a próxima etapa. */
function CollectionPath({ skins }: { skins: readonly WardrobeSkin[] }) {
  const next = skins.find((skin) => !skin.unlockedAt && !waitingFor(skins, skin));
  const missing = next?.quests.filter((quest) => !quest.done).length ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {skins.map((skin, index) => (
          <li
            key={skin.id}
            aria-current={skin === next ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2',
              !skin.unlockedAt && skin !== next && 'opacity-60',
            )}
          >
            {index > 0 && <span aria-hidden="true" className="h-px w-5 bg-border-strong sm:w-10" />}
            <span
              className={cn(
                'rounded-full border px-3 py-1',
                skin.unlockedAt
                  ? 'border-emerald-400/60 bg-emerald-400/10'
                  : skin === next
                    ? 'border-accent'
                    : 'border-border',
              )}
            >
              <RarityLabel rarity={skin.rarity} />
              <span className="sr-only">
                {skin.unlockedAt ? 'conquistada' : skin === next ? 'etapa de agora' : 'bloqueada'}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {next && (
        <p className="text-muted">
          {missing === 0
            ? `${next.name} está pronta para resgatar.`
            : `Próxima: ${next.name}. Falta${missing === 1 ? ' uma missão' : `m ${String(missing)} missões`}.`}
        </p>
      )}
    </div>
  );
}

/** Uma coleção (ADR-106, ADR-112): rara, épica e lendária, nesta ordem, e o pedestal que as três liberam. */
function CollectionShelf({
  collection,
  skins,
  card,
}: {
  collection: (typeof COLLECTIONS)[number];
  skins: readonly WardrobeSkin[];
  card: (skin: WardrobeSkin) => ReactNode;
}) {
  const mine = skins.filter((skin) => skin.collection === collection.key);
  if (mine.length === 0) return null;
  const owned = mine.filter((skin) => skin.unlockedAt).length;
  const complete = owned === mine.length;
  const { stand } = collection;
  const id = `titulo-colecao-${collection.key.toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4 sm:gap-8">
        <div>
          <h2 id={id} className="font-display text-2xl">
            {collection.label}
          </h2>
          <p className="text-muted">
            {stand === null
              ? `${String(owned)} de ${String(mine.length)}. Personagens prontos: vêm com rosto, cabelo e efeito próprios.`
              : complete
                ? 'Coleção completa: o pedestal vale para qualquer roupa.'
                : `${String(owned)} de ${String(mine.length)}. Com as três, o pedestal vale para qualquer roupa.`}
          </p>
          <div className="mt-3">
            <CollectionPath skins={mine} />
          </div>
        </div>
        {stand && (
          <img
            src={LEGEND_STANDS[stand]}
            alt=""
            className={cn('w-28 shrink-0 sm:w-56', !complete && 'opacity-60 saturate-50')}
          />
        )}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 [&>:last-child]:col-span-2">
        {mine.map(card)}
      </ul>
    </section>
  );
}

function Shelf({
  id,
  title,
  text,
  wide = false,
  children,
}: {
  id: string;
  title: string;
  text: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div>
        <h2 id={id} className="font-display text-2xl">
          {title}
        </h2>
        <p className="text-muted">{text}</p>
      </div>
      <ul
        className={cn(
          'grid gap-3 sm:gap-5',
          wide ? 'xl:grid-cols-2' : 'grid-cols-2 xl:grid-cols-4',
        )}
      >
        {children}
      </ul>
    </section>
  );
}

function Closet({ wardrobe }: { wardrobe: Wardrobe }) {
  const look = useMyLook();
  const { skins, items, level, decor } = wardrobe;
  // Fica aqui, e não no cartão: resgatada, a skin pode mudar de seção.
  const [revealed, setRevealed] = useState<Revealed | null>(null);
  const group = revealed && skins.find((skin) => skin.piece === revealed.piece)?.collection;
  const whole =
    group &&
    skins.every(
      (skin) => skin.collection !== group || skin.piece === revealed.piece || skin.unlockedAt,
    );
  const completed = whole ? COLLECTIONS.find(({ key }) => key === group)?.label : undefined;
  const events = questEvents(wardrobe.events);
  const mine = skins.filter((skin) => skin.eventSeries && skin.unlockedAt);
  const card = (skin: WardrobeSkin) => (
    <SkinCard
      key={skin.id}
      skin={skin}
      level={level}
      look={look}
      waiting={waitingFor(skins, skin)}
      onClaimed={setRevealed}
    />
  );
  /** O que veio das festas: primeiro o que não volta, depois o que se repete todo ano. */
  const won = (unique: boolean) => [
    ...mine.filter((skin) => skin.unique === unique).map(card),
    ...items
      .filter((item) => item.unique === unique)
      .map((item) => <ItemCard key={item.id} item={item} look={look} decor={decor} />),
  ];
  // Quem chega pelo Início cai direto no cartão da skin ou da festa.
  const { hash } = useLocation();
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (!target) return;
    target.scrollIntoView({ block: 'center' });
    target.classList.add('outline-2', 'outline-offset-4', 'outline-accent');
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }, [hash]);
  const unique = won(true);
  const yearly = won(false);
  const auras = wardrobe.pieces.filter(({ type }) => type === 'CHARACTER_AURA');
  const pets = wardrobe.pieces.flatMap((piece) => {
    const name = petIn(piece.assetRef);
    return name ? [{ piece, name }] : [];
  });
  return (
    <>
      {revealed && (
        <SkinReveal
          skin={revealed}
          completed={completed}
          onClose={() => {
            setRevealed(null);
          }}
        />
      )}
      <GiftInvite always />
      {unique.length > 0 && (
        <Shelf
          id="titulo-edicao-unica"
          title="Edição única"
          text="Apareceram uma vez só e não voltam. São seus para sempre."
        >
          {unique}
        </Shelf>
      )}
      {yearly.length > 0 && (
        <Shelf
          id="titulo-das-festas"
          title="De eventos"
          text="O que você ganhou nas festas do ano."
        >
          {yearly}
        </Shelf>
      )}
      {events.map((event) => (
        <EventPanel key={event.key} event={event} look={look} onClaimed={setRevealed} />
      ))}
      <Shelf
        id="titulo-skins-nivel"
        title="Por nível"
        text="Uma skin inteira em cada nível marcante."
      >
        {skins.filter((skin) => skin.unlockLevel !== null).map(card)}
      </Shelf>
      <Shelf
        id="titulo-skins-missao"
        title="Pelo que você joga"
        text="Contam todos os jogos que você já zerou."
      >
        {skins
          .filter(
            (skin) =>
              skin.unlockLevel === null && !skin.legendary && !skin.eventSeries && !skin.collection,
          )
          .map(card)}
      </Shelf>
      {COLLECTIONS.map((collection) => (
        <CollectionShelf key={collection.key} collection={collection} skins={skins} card={card} />
      ))}
      <Shelf
        id="titulo-skins-lendarias"
        title="Lendárias"
        text="Contam de 26 de dezembro de 2026 em diante, só com o que você registrar aqui. Sem prazo."
        wide
      >
        {skins.filter((skin) => skin.legendary && !skin.collection).map(card)}
      </Shelf>
      {pets.length > 0 && (
        <Shelf
          id="titulo-mascotes"
          title="Mascotes"
          text="Cada um tem o próprio nível, de 1 a 30, e cresce com o XP que você ganha com ele ao lado. Os maiores levam você nas costas."
          wide
        >
          {pets.map(({ piece, name }) => (
            <PetCard key={piece.id} piece={piece} name={name} look={look} />
          ))}
        </Shelf>
      )}
      {auras.length > 0 && (
        <Shelf
          id="titulo-efeitos"
          title="Efeitos"
          text="Ficam em volta do personagem, com qualquer roupa."
        >
          {auras.map((piece) => (
            <PieceCard key={piece.id} piece={piece} look={look} />
          ))}
        </Shelf>
      )}
    </>
  );
}

/** Guarda-roupa (ADR-094): o que a pessoa já tem, o que falta e como ganhar cada skin. */
export function WardrobePage() {
  const wardrobe = useWardrobe();
  return (
    <section aria-labelledby="titulo-guarda-roupa" className="flex flex-col gap-10">
      <PageHeader
        id="titulo-guarda-roupa"
        title="Guarda-roupa"
        description={
          <>
            Skins para o seu personagem e para os heróis do{' '}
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
