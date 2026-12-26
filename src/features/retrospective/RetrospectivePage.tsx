import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { yearStyle, type PlayerStyle } from '../../domain/stats/player-style';
import { retroYearFor, type Retrospective } from '../../domain/stats/retrospective';
import { cn } from '../../shared/cn';
import { setEffectsPrefs, useEffectsPrefs } from '../../shared/fx/prefs';
import { playSoundtrack, stopSoundtrack, type Mood } from '../../shared/fx/soundtrack';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Spinner } from '../../shared/ui/Spinner';
import { useAccount } from '../account/account-queries';
import { useCompanions } from '../companions/use-companions';
import { useAchievements } from '../progress/use-progress';
import { useCompletionGames } from '../stats/use-stats';
import { useUserClock } from '../journey/use-journey';
import { useMyLibrary } from '../library/use-library';
import { BACKDROPS, STYLE_BACKDROPS } from './backdrops';
import { GiftScene } from './GiftScene';
import { ShareScene } from './ShareScene';
import {
  ClosingScene,
  CompanionsScene,
  CreditsScene,
  EndlessScene,
  GenreScene,
  MedalsScene,
  MilestoneScene,
  MostPlayedScene,
  OpeningScene,
  PhotosScene,
  PodiumScene,
  RhythmScene,
  ShelfScene,
  StyleScene,
  type SceneGame,
  type YearCompanion,
  type YearMedal,
} from './scenes';
import { useRetrospective } from './use-retrospective';

interface Scene {
  id: string;
  /** Anunciado ao trocar de cena e usado no índice. */
  title: string;
  chapter: string;
  background: string;
  ink: string;
  /** Arte em tela cheia atrás da cena; sem ela, a cena cuida do próprio fundo. */
  art?: string;
  /** Clima da trilha (ADR-101). */
  mood: Mood;
  body: ReactNode;
}

/** O que a Retrospectiva mostra além do que vem em `year_retrospective`. */
interface Extras {
  name: string;
  style: PlayerStyle | null;
  completed: SceneGame[];
  companions: YearCompanion[];
  medals: YearMedal[];
  /** Arte larga dos jogos da biblioteca, por jogo. */
  banners: ReadonlyMap<string, string>;
}

/** Capítulos (25/12, ADR-090): jornada, protagonistas, conclusões, companhia, lembranças e você. */
function buildScenes(retro: Retrospective, extras: Extras, replay: () => void): Scene[] {
  const { recap } = retro;
  const year = String(recap.year);
  const scenes: Scene[] = [];
  const add = (chapter: string, when: unknown, scene: Omit<Scene, 'chapter'>) => {
    if (when) scenes.push({ chapter, ...scene });
  };
  const bannerOf = (userGameId: string) => extras.banners.get(userGameId) ?? null;
  const top = recap.year_games[0];
  const topGame =
    top?.user_game_id && top.title
      ? {
          user_game_id: top.user_game_id,
          title: top.title,
          cover_url: top.cover_url ?? null,
        }
      : null;

  add('Abertura', true, {
    id: 'abertura',
    title: `Sua retrospectiva ${year}`,
    background: '#3a160c',
    ink: '#fff1dc',
    mood: 'amanhecer',
    body: <OpeningScene retro={retro} />,
  });
  add('Sua jornada', true, {
    id: 'marco',
    title: 'O marco do ano',
    background: '#8f2a1f',
    ink: '#ffe9d2',
    art: BACKDROPS.marco,
    mood: 'estrada',
    body: <MilestoneScene retro={retro} />,
  });
  add('Sua jornada', true, {
    id: 'ritmo',
    title: 'Seu ritmo',
    background: '#1c2466',
    ink: '#e9ecff',
    art: BACKDROPS.ritmo,
    mood: 'estrada',
    body: <RhythmScene retro={retro} />,
  });
  add('Os protagonistas', recap.year_genres.length > 0, {
    id: 'genero',
    title: 'Seu gênero do ano',
    background: '#3d1d63',
    ink: '#f3e6ff',
    art: BACKDROPS.genero,
    mood: 'estrada',
    body: <GenreScene retro={retro} />,
  });
  add('Os protagonistas', topGame, {
    id: 'mais-jogado',
    title: 'O jogo que mais te prendeu',
    background: '#33212b',
    ink: '#ffffff',
    mood: 'epico',
    body: topGame && (
      <MostPlayedScene retro={retro} game={topGame} banner={bannerOf(topGame.user_game_id)} />
    ),
  });
  add('Os protagonistas', retro.longest_open_ended, {
    id: 'continuo',
    title: 'O jogo sem fim do ano',
    background: '#0b4a47',
    ink: '#e2fff6',
    mood: 'epico',
    body: retro.longest_open_ended && (
      <EndlessScene
        game={retro.longest_open_ended}
        banner={bannerOf(retro.longest_open_ended.user_game_id)}
      />
    ),
  });
  add('O que você terminou', extras.completed.length > 0, {
    id: 'zerados',
    title: 'Os jogos que você zerou',
    background: '#5a3414',
    ink: '#fff0d8',
    art: BACKDROPS.zerados,
    mood: 'epico',
    body: <ShelfScene games={extras.completed} />,
  });
  add('O que você terminou', retro.longest_completion, {
    id: 'maior-final',
    title: 'A maior jornada com final',
    background: '#000000',
    ink: '#f4f1ea',
    mood: 'noite',
    body: retro.longest_completion && (
      <CreditsScene
        game={retro.longest_completion}
        banner={bannerOf(retro.longest_completion.user_game_id)}
      />
    ),
  });
  add('O que você terminou', retro.best_rated.length > 0, {
    id: 'notas',
    title: 'As maiores notas',
    background: '#4a0f2c',
    ink: '#ffe3ec',
    art: BACKDROPS.notas,
    mood: 'epico',
    body: <PodiumScene games={retro.best_rated} />,
  });
  add('Quem foi com você', extras.companions.length > 0, {
    id: 'companheiros',
    title: 'Quem viveu isso com você',
    background: '#123a5c',
    ink: '#e6f3ff',
    art: BACKDROPS.companheiros,
    mood: 'fogueira',
    body: <CompanionsScene companions={extras.companions} />,
  });
  add('O que ficou', retro.captures.total > 0, {
    id: 'capturas',
    title: 'Momentos que você guardou',
    background: '#d9b98a',
    ink: '#2a2013',
    mood: 'fogueira',
    body: <PhotosScene captures={retro.captures} />,
  });
  add('O que ficou', extras.medals.length > 0, {
    id: 'medalhas',
    title: `As medalhas de ${year}`,
    background: '#23180a',
    ink: '#ffe9bf',
    art: BACKDROPS.medalhas,
    mood: 'epico',
    body: <MedalsScene medals={extras.medals} year={recap.year} />,
  });
  add('Você', extras.style, {
    id: 'estilo',
    title: 'Seu estilo do ano',
    background: '#14343a',
    ink: '#e4fbf6',
    ...(extras.style && { art: STYLE_BACKDROPS[extras.style.key] }),
    mood: 'epico',
    body: extras.style && <StyleScene style={extras.style} year={recap.year} />,
  });
  add('Você', true, {
    id: 'cartao',
    title: 'Leve o seu ano com você',
    background: '#2b1145',
    ink: '#f3e6ff',
    mood: 'noite',
    body: <ShareScene data={{ retro, ...extras }} />,
  });
  add('Seu presente', true, {
    id: 'presente',
    title: `Seu presente de ${year}`,
    background: '#0c0c0e',
    ink: '#ececee',
    mood: 'noite',
    body: <GiftScene retro={retro} style={extras.style} />,
  });
  add('Até a próxima', true, {
    id: 'fim',
    title: 'Até a próxima aventura',
    background: '#0d0f2b',
    ink: '#eef0ff',
    mood: 'noite',
    body: <ClosingScene year={recap.year} onReplay={replay} />,
  });
  return scenes;
}

/** Junta o que já existe em outras telas; se algo falhar, a cena só não aparece. */
function useExtras(retro: Retrospective | undefined, year: number): Extras | null {
  const account = useAccount();
  const companions = useCompanions();
  const library = useMyLibrary();
  const achievements = useAchievements();
  const completed = useCompletionGames(
    {
      period: { from: `${String(year)}-01-01`, to: `${String(year)}-12-31` },
      platformId: null,
      genreId: null,
      status: null,
      trackingMode: null,
      includeImports: true,
    },
    'total',
    null,
  );
  const pending =
    account.isPending ||
    companions.isPending ||
    achievements.isPending ||
    completed.isPending ||
    library.isPending;
  return useMemo(() => {
    if (!retro || pending) {
      return null;
    }
    return {
      name: account.data?.profile.displayName ?? 'Guardião',
      style: yearStyle(retro.recap),
      completed: completed.data?.items ?? [],
      banners: new Map(
        (library.data ?? []).flatMap((item) =>
          item.bannerUrl ? [[item.userGameId, item.bannerUrl] as const] : [],
        ),
      ),
      companions: retro.recap.completions.companions
        .flatMap(({ companion_id: id, count }) => {
          const companion = companions.data?.find((item) => item.id === id);
          return companion ? [{ companion, count }] : [];
        })
        .sort((a, b) => b.count - a.count),
      medals: (achievements.data ?? []).flatMap((achievement) => {
        const tier = achievement.tiers
          .filter((item) => item.unlockedAt?.startsWith(String(year)))
          .at(-1);
        return tier
          ? [
              {
                key: achievement.key,
                icon: achievement.icon,
                name: achievement.name,
                tier: tier.tier,
              },
            ]
          : [];
      }),
    };
  }, [
    retro,
    pending,
    year,
    account.data?.profile.displayName,
    completed.data,
    library.data,
    companions.data,
    achievements.data,
  ]);
}

/** Índice: rever um capítulo sem passar por todos. */
function ChapterMenu({
  scenes,
  index,
  year,
  onPick,
}: {
  scenes: Scene[];
  year: number;
  index: number;
  onPick: (index: number) => void;
}) {
  const chapters = [...new Set(scenes.map((scene) => scene.chapter))];
  return (
    <nav
      id="indice-retrospectiva"
      aria-label="Capítulos"
      className="pop-in absolute left-3 top-16 z-10 max-h-[calc(100dvh-10rem)] w-[min(22rem,calc(100vw-1.5rem))] origin-top-left overflow-y-auto rounded-2xl bg-[#111114]/95 p-4 text-[#ececee] shadow-2xl shadow-black/60 backdrop-blur sm:left-5"
    >
      <ol className="flex flex-col gap-4">
        {chapters.map((chapter) => (
          <li key={chapter}>
            <p className="px-2 text-sm text-[#f0a63a]">{chapter}</p>
            <ul>
              {scenes.map(
                (scene, position) =>
                  scene.chapter === chapter && (
                    <li key={scene.id}>
                      <button
                        type="button"
                        aria-current={position === index ? 'step' : undefined}
                        onClick={() => {
                          onPick(position);
                        }}
                        className={cn(
                          'w-full rounded-lg px-2 py-1.5 text-left hover:bg-white/10',
                          position === index && 'font-semibold underline underline-offset-4',
                        )}
                      >
                        {scene.title}
                      </button>
                    </li>
                  ),
              )}
            </ul>
          </li>
        ))}
      </ol>
      <Link
        to={`/estatisticas/ano/${String(year)}`}
        className="mt-4 block rounded-lg border border-white/25 px-3 py-2 text-center font-semibold hover:bg-white/10"
      >
        Ver só os números
      </Link>
    </nav>
  );
}

/** A arte da cena em tela cheia, com a cor do capítulo por cima para o texto ficar legível. */
function SceneArt({ src, background }: { src: string; background: string }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
      <img
        src={src}
        alt=""
        className="retro-dolly absolute inset-0 size-full object-cover object-[70%_50%]"
      />
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(to top, ${background} 2%, transparent 42%), linear-gradient(100deg, color-mix(in srgb, ${background} 82%, transparent), color-mix(in srgb, ${background} 34%, transparent))`,
        }}
      />
    </div>
  );
}

const NAV_BUTTON =
  'inline-flex h-11 items-center whitespace-nowrap rounded-full px-4 sm:px-5 font-semibold transition-[scale,opacity] duration-150 active:not-disabled:scale-[0.97] focus-visible:outline-current';

function Stories({ retro, extras }: { retro: Retrospective; extras: Extras }) {
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  // `?cena=cartao` abre direto naquela cena; cena que este ano não tem começa do início.
  const wanted = useSearchParams()[0].get('cena');
  const [{ index, from }, setPosition] = useState(() => {
    const start = Math.max(
      0,
      buildScenes(retro, extras, () => undefined).findIndex((scene) => scene.id === wanted),
    );
    return { index: start, from: start };
  });
  const jump = useCallback((next: number) => {
    setMenu(false);
    setPosition((current) =>
      current.index === next ? current : { index: next, from: current.index },
    );
  }, []);
  const scenes = useMemo(
    () =>
      buildScenes(retro, extras, () => {
        jump(0);
      }),
    [retro, extras, jump],
  );
  const last = scenes.length - 1;
  const touch = useRef<{ x: number; y: number } | null>(null);
  const scene = scenes[Math.min(index, last)];
  const previous = scenes[Math.min(from, last)];

  const go = useCallback(
    (delta: number) => {
      setMenu(false);
      setPosition((current) => {
        const next = Math.min(last, Math.max(0, current.index + delta));
        return next === current.index ? current : { index: next, from: current.index };
      });
    },
    [last],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === 'Escape') {
        if (menu) setMenu(false);
        else void navigate('/');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [go, menu, navigate]);

  // Trilha: segue o capítulo, cala ao sair e com a aba escondida (para ouvir a trilha do jogo em outra).
  const { sound } = useEffectsPrefs();
  const mood = scene?.mood;
  useEffect(() => {
    const follow = () => {
      if (sound && mood && document.visibilityState === 'visible') playSoundtrack(mood);
      else stopSoundtrack();
    };
    follow();
    document.addEventListener('visibilitychange', follow);
    return () => {
      document.removeEventListener('visibilitychange', follow);
    };
  }, [sound, mood]);
  useEffect(() => stopSoundtrack, []);

  if (!scene || !previous) {
    return null;
  }

  /** Como nos stories: tocar à esquerda volta, no resto avança. Links e botões seguem normais. */
  const onTap = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest('a, button')) return;
    if (window.getSelection()?.toString()) return;
    if (menu) {
      setMenu(false);
      return;
    }
    go(event.clientX < window.innerWidth * 0.3 ? -1 : 1);
  };
  const onTouchStart = (event: TouchEvent) => {
    const point = event.touches[0];
    touch.current = point ? { x: point.clientX, y: point.clientY } : null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const point = event.changedTouches[0];
    if (!touch.current || !point) return;
    const dx = point.clientX - touch.current.x;
    const dy = point.clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  return (
    <main
      aria-label={`Retrospectiva ${String(retro.recap.year)}`}
      className="relative isolate h-dvh overflow-hidden"
      style={{ backgroundColor: previous.background }}
    >
      <p aria-live="polite" className="sr-only">
        {scene.title}, {index + 1} de {scenes.length}
      </p>
      <div
        key={scene.id}
        className={cn(
          'absolute inset-0 isolate flex flex-col',
          index !== from && (index > from ? 'retro-wipe-next' : 'retro-wipe-back'),
        )}
        style={{ backgroundColor: scene.background, color: scene.ink }}
        onClick={onTap}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {scene.art && <SceneArt src={scene.art} background={scene.background} />}
        <div
          className={cn(
            'flex retro-stage mb-20 mt-16 min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-5 py-3 sm:px-10 lg:px-[8%]',
            scene.art && '[text-shadow:0_1px_12px_rgb(0_0_0/0.55)]',
          )}
        >
          {scene.body}
        </div>
      </div>

      <div className="retro-nav absolute inset-x-0 top-0 p-4 sm:px-6" style={{ color: scene.ink }}>
        <div className="flex gap-1.5" aria-hidden="true">
          {scenes.map((item, position) => (
            <span
              key={item.id}
              className={cn(
                'h-1 flex-1 rounded-full bg-current transition-opacity duration-300',
                position > index && 'opacity-30',
              )}
            />
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <button
            type="button"
            aria-expanded={menu}
            aria-controls="indice-retrospectiva"
            aria-label={`Capítulos: ${scene.chapter}`}
            onClick={() => {
              setMenu((open) => !open);
            }}
            className="flex h-10 items-center gap-2.5 rounded-full px-2 text-sm font-semibold focus-visible:outline-current sm:text-base"
          >
            <svg
              viewBox="0 0 20 20"
              aria-hidden="true"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M3 5h14M3 10h14M3 15h9" />
            </svg>
            {scene.chapter}
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-pressed={sound}
              onClick={() => {
                setEffectsPrefs({ sound: !sound });
              }}
              className="flex h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold focus-visible:outline-current sm:text-base"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
              >
                <path d="M9 18V6l10-2v11" />
                <circle cx="6.5" cy="18" r="2.5" />
                <circle cx="16.5" cy="15" r="2.5" />
                {!sound && <path d="M3 3l18 18" />}
              </svg>
              Música
            </button>
            <Link
              to="/"
              aria-label="Fechar"
              className="flex size-10 items-center justify-center rounded-full text-3xl leading-none focus-visible:outline-current"
            >
              ×
            </Link>
          </div>
        </div>
      </div>
      {menu && <ChapterMenu scenes={scenes} index={index} year={retro.recap.year} onPick={jump} />}
      <div
        className="retro-nav pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-4 sm:p-6 [&>*]:pointer-events-auto"
        style={{ color: scene.ink }}
      >
        <button
          type="button"
          disabled={index === 0}
          className={cn(NAV_BUTTON, 'border-2 border-current disabled:invisible')}
          style={{ backgroundColor: scene.background }}
          onClick={() => {
            go(-1);
          }}
        >
          Anterior
        </button>
        {index < last ? (
          <button
            type="button"
            className={NAV_BUTTON}
            style={{ backgroundColor: scene.ink, color: scene.background }}
            onClick={() => {
              go(1);
            }}
          >
            {index === 0 ? 'Reviver minha jornada' : 'Próximo'}
          </button>
        ) : (
          <Link
            to={`/estatisticas/ano/${String(retro.recap.year)}`}
            className={NAV_BUTTON}
            style={{ backgroundColor: scene.ink, color: scene.background }}
          >
            Ver o resumo completo
          </Link>
        )}
      </div>
    </main>
  );
}

/**
 * Retrospectiva do ano (Fase 15.1, ADR-087): tela cheia, uma cena de cada vez, do marco do ano ao
 * presente exclusivo no final. Toque, arraste, setas ou botões; nada passa sozinho.
 */
export function RetrospectivePage() {
  const { today } = useUserClock();
  const params = useParams();
  const fromUrl = Number(params.ano);
  const year =
    Number.isInteger(fromUrl) && fromUrl >= 1970 && fromUrl <= Number(today.slice(0, 4))
      ? fromUrl
      : retroYearFor(today);
  const retro = useRetrospective(year);
  const extras = useExtras(retro.data, year);

  // Fora do shell (tela cheia), a página cuida do próprio título na aba.
  useEffect(() => {
    document.title = `Retrospectiva ${String(year)} — Biblioteca dos Guardiões`;
  }, [year]);

  if (retro.isPending || (retro.data && !extras)) {
    return (
      <main className="flex h-dvh items-center justify-center bg-accent text-on-accent">
        <Spinner label="Montando a retrospectiva" className="size-8" />
      </main>
    );
  }
  if (retro.isError || !extras) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
        <EmptyState
          title="Não foi possível carregar a retrospectiva"
          description="Verifique a conexão e recarregue a página."
        />
        <Link to="/" className="text-accent hover:underline">
          Voltar ao Início
        </Link>
      </main>
    );
  }
  return <Stories key={year} retro={retro.data} extras={extras} />;
}
