import { useEffect, useMemo, useRef, useState } from 'react';

import { findOwnedByTitle, itemRating, type LibraryItem } from '../../domain/library/library';
import { cn } from '../../shared/cn';
import { useShareImage } from '../../shared/share/use-share-image';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Input } from '../../shared/ui/Input';
import { PageHeader } from '../../shared/ui/PageHeader';
import { useToast } from '../../shared/ui/toast-context';
import { useAccount } from '../account/account-queries';
import { useMyLook } from '../companions/use-companions';
import { useMyLibrary } from '../library/use-library';
import { useXpProgress } from '../progress/use-progress';
import {
  describeMyCard,
  FORMATS,
  renderMyCard,
  SCENES,
  type Format,
  type MyCard,
  type Scene,
} from './my-card';

const MAX_GAMES = 4;

/** O que a pessoa mais gosta primeiro: favoritos, 10+ e nota. */
function favorites(items: readonly LibraryItem[]): LibraryItem[] {
  const weight = (item: LibraryItem) =>
    (item.favorite ? 100 : 0) + (item.masterpiece ? 50 : 0) + (itemRating(item) ?? 0);
  return [...items].sort((a, b) => weight(b) - weight(a) || a.title.localeCompare(b.title));
}

function Pills<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<T, { label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.entries(options) as [T, { label: string }][]).map(([key, option]) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            onClick={() => {
              onChange(key);
            }}
            className={cn(
              'h-10 rounded-full border px-4',
              value === key
                ? 'border-accent bg-accent/15 text-accent'
                : 'border-border-strong hover:border-accent/60',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** "Meu cartão" (26/12): personagem, números e jogos preferidos numa imagem para guardar ou mandar. */
export function MyCardPage() {
  const account = useAccount();
  const look = useMyLook();
  const library = useMyLibrary();
  const level = useXpProgress().data?.level;
  const toast = useToast();
  const [format, setFormat] = useState<Format>('retrato');
  const [scene, setScene] = useState<Scene>('noite');
  const [withLook, setWithLook] = useState(true);
  const [withNumbers, setWithNumbers] = useState(true);
  const [chosen, setChosen] = useState<readonly string[] | null>(null);
  const [term, setTerm] = useState('');
  const view = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState<MyCard | null>(null);
  const { shareable, save } = useShareImage(view, `meu-cartao-${format}.png`);

  const items = useMemo(() => library.data ?? [], [library.data]);
  const ranked = useMemo(() => favorites(items), [items]);
  const picked = useMemo(
    () => chosen ?? ranked.slice(0, MAX_GAMES).map((item) => item.userGameId),
    [chosen, ranked],
  );
  const profile = account.data?.profile;
  const card = useMemo<MyCard | null>(() => {
    if (!profile) return null;
    const finished = items.filter((item) => item.completionCount > 0).length;
    const hours = Math.round(items.reduce((sum, item) => sum + item.playtimeSeconds, 0) / 3600);
    const numbers: [string, string][] = [
      ...(level === undefined ? [] : [['nível', String(level)] as [string, string]]),
      [finished === 1 ? 'jogo zerado' : 'jogos zerados', finished.toLocaleString('pt-BR')],
      ...(hours > 0 ? [['de jogo', `${hours.toLocaleString('pt-BR')} h`] as [string, string]] : []),
    ];
    return {
      format,
      scene,
      name: profile.displayName,
      title: profile.title ?? null,
      look: withLook ? look : null,
      numbers: withNumbers ? numbers : [],
      games: picked.flatMap((id) => {
        const game = items.find((item) => item.userGameId === id);
        return game ? [{ title: game.title, cover_url: game.coverUrl }] : [];
      }),
    };
  }, [profile, items, level, format, scene, withLook, withNumbers, look, picked]);

  useEffect(() => {
    if (!card) return undefined;
    let current = true;
    renderMyCard(card)
      .then((image) => {
        const ctx = view.current?.getContext('2d');
        if (!current || !image || !ctx) return;
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.drawImage(image, 0, 0);
        setReady(card);
      })
      .catch(() => {
        if (current) toast.show({ tone: 'error', title: 'Não foi possível montar o cartão.' });
      });
    return () => {
      current = false;
    };
  }, [card, toast]);

  const { width, height } = FORMATS[format];
  const shown = (term.trim().length >= 2 ? findOwnedByTitle(items, term) : ranked).slice(0, 12);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Meu cartão"
        description="Escolha o que aparece. A imagem é feita no seu aparelho e só sai daqui se você baixar ou compartilhar."
      />
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:gap-14">
        <div className="flex flex-col items-center gap-4 lg:sticky lg:top-24">
          <canvas
            ref={view}
            width={width}
            height={height}
            role="img"
            aria-label={card ? describeMyCard(card) : 'Montando o cartão'}
            className={cn(
              'max-h-[70dvh] max-w-full rounded-2xl bg-surface shadow-2xl transition-opacity',
              ready !== card && 'opacity-50',
            )}
          />
          <div className="flex flex-wrap justify-center gap-3">
            <Button disabled={ready !== card || !card} onClick={() => void save(false)}>
              Baixar imagem
            </Button>
            {shareable && (
              <Button
                variant="secondary"
                disabled={ready !== card || !card}
                onClick={() => void save(true)}
              >
                Compartilhar
              </Button>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-6">
          <Pills label="Formato" options={FORMATS} value={format} onChange={setFormat} />
          <Pills label="Cenário" options={SCENES} value={scene} onChange={setScene} />
          <fieldset>
            <legend className="mb-2 font-medium">Mostrar</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {(
                [
                  ['Meu personagem', withLook, setWithLook],
                  ['Meus números', withNumbers, setWithNumbers],
                ] as const
              ).map(([label, on, change]) => (
                <label key={label} className="flex min-h-10 items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-5 accent-accent"
                    checked={on}
                    onChange={(event) => {
                      change(event.target.checked);
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="mb-1 font-medium">Jogos</legend>
            <p className="mb-3 text-sm text-muted">
              Até quatro, na ordem em que você tocar. {String(picked.length)} de {String(MAX_GAMES)}
              .
            </p>
            <Input
              type="search"
              aria-label="Procurar jogo para o cartão"
              placeholder="Procurar na biblioteca"
              value={term}
              onChange={(event) => {
                setTerm(event.target.value);
              }}
            />
            <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
              {shown.map((item) => {
                const place = picked.indexOf(item.userGameId);
                const on = place >= 0;
                return (
                  <li key={item.userGameId}>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={item.title}
                      title={item.title}
                      disabled={!on && picked.length >= MAX_GAMES}
                      onClick={() => {
                        setChosen(
                          on
                            ? picked.filter((id) => id !== item.userGameId)
                            : [...picked, item.userGameId],
                        );
                      }}
                      className={cn(
                        'relative block w-full overflow-hidden rounded-lg outline-offset-2 disabled:opacity-40',
                        on && 'outline-3 outline-accent',
                      )}
                    >
                      <CoverImage title={item.title} url={item.coverUrl} />
                      {on && (
                        <span
                          aria-hidden="true"
                          className="absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-accent text-sm font-bold text-on-accent"
                        >
                          {String(place + 1)}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        </div>
      </div>
    </div>
  );
}
