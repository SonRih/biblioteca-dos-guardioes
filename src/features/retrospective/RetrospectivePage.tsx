import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { retroYearFor, type Retrospective } from '../../domain/stats/retrospective';
import { cn } from '../../shared/cn';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Spinner } from '../../shared/ui/Spinner';
import { useUserClock } from '../journey/use-journey';
import { GiftScene } from './GiftScene';
import {
  CreditsScene,
  EndlessScene,
  GenreScene,
  MilestoneScene,
  MostPlayedScene,
  OpeningScene,
  PhotosScene,
  PodiumScene,
  PosterScene,
  RhythmScene,
} from './scenes';
import { useRetrospective } from './use-retrospective';

interface Scene {
  id: string;
  /** Anunciado ao trocar de cena. */
  title: string;
  background: string;
  ink: string;
  body: ReactNode;
}

function buildScenes(retro: Retrospective): Scene[] {
  const { recap } = retro;
  const year = String(recap.year);
  const scenes: Scene[] = [
    {
      id: 'abertura',
      title: `Sua retrospectiva ${year}`,
      background: '#f0a63a',
      ink: '#1a1204',
      body: <OpeningScene retro={retro} />,
    },
    {
      id: 'marco',
      title: 'O marco do ano',
      background: '#8f2a1f',
      ink: '#ffe9d2',
      body: <MilestoneScene retro={retro} />,
    },
  ];
  if (recap.top_genres.length > 0) {
    scenes.push({
      id: 'genero',
      title: 'Seu gênero do ano',
      background: '#3d1d63',
      ink: '#f3e6ff',
      body: <GenreScene retro={retro} />,
    });
  }
  const top = recap.top_games[0];
  if (top?.user_game_id && top.title) {
    scenes.push({
      id: 'mais-jogado',
      title: 'O jogo que mais te prendeu',
      background: '#33212b',
      ink: '#ffffff',
      body: (
        <MostPlayedScene
          retro={retro}
          game={{
            user_game_id: top.user_game_id,
            title: top.title,
            cover_url: top.cover_url ?? null,
          }}
        />
      ),
    });
  }
  if (retro.longest_completion) {
    scenes.push({
      id: 'maior-final',
      title: 'A maior jornada com final',
      background: '#000000',
      ink: '#f4f1ea',
      body: <CreditsScene game={retro.longest_completion} />,
    });
  }
  if (retro.longest_open_ended) {
    scenes.push({
      id: 'continuo',
      title: 'O jogo sem fim do ano',
      background: '#0b4a47',
      ink: '#e2fff6',
      body: <EndlessScene game={retro.longest_open_ended} />,
    });
  }
  if (retro.best_rated.length > 0) {
    scenes.push({
      id: 'notas',
      title: 'As maiores notas',
      background: '#4a0f2c',
      ink: '#ffe3ec',
      body: <PodiumScene games={retro.best_rated} />,
    });
  }
  if (retro.captures.total > 0) {
    scenes.push({
      id: 'capturas',
      title: 'Momentos que você guardou',
      background: '#d9b98a',
      ink: '#2a2013',
      body: <PhotosScene captures={retro.captures} />,
    });
  }
  scenes.push(
    {
      id: 'ritmo',
      title: 'Seu ritmo',
      background: '#1c2466',
      ink: '#e9ecff',
      body: <RhythmScene retro={retro} />,
    },
    {
      id: 'cartao',
      title: 'O ano inteiro num cartão',
      background: '#2b1145',
      ink: '#f3e6ff',
      body: <PosterScene retro={retro} />,
    },
    {
      id: 'presente',
      title: `Seu presente de ${year}`,
      background: '#0c0c0e',
      ink: '#ececee',
      body: <GiftScene gift={retro.gift} />,
    },
  );
  return scenes;
}

const NAV_BUTTON =
  'inline-flex h-11 items-center rounded-full px-5 font-semibold transition-[scale,opacity] duration-150 active:not-disabled:scale-[0.97] focus-visible:outline-current';

function Stories({ retro }: { retro: Retrospective }) {
  const navigate = useNavigate();
  const scenes = buildScenes(retro);
  const last = scenes.length - 1;
  const [{ index, from }, setPosition] = useState({ index: 0, from: 0 });
  const touch = useRef<{ x: number; y: number } | null>(null);
  const scene = scenes[Math.min(index, last)];
  const previous = scenes[Math.min(from, last)];

  const go = useCallback(
    (delta: number) => {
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
      if (event.key === 'Escape') void navigate('/');
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [go, navigate]);

  if (!scene || !previous) {
    return null;
  }

  /** Como nos stories: tocar à esquerda volta, no resto avança. Links e botões seguem normais. */
  const onTap = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest('a, button')) return;
    if (window.getSelection()?.toString()) return;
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
        <div className="flex retro-stage mb-20 mt-16 min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-5 py-3 sm:px-10 lg:px-[8%]">
          {scene.body}
        </div>
      </div>

      <div className="absolute inset-x-0 top-0 p-4 sm:px-6" style={{ color: scene.ink }}>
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
        <Link
          to="/"
          aria-label="Fechar"
          className="ml-auto mt-2 flex size-10 items-center justify-center rounded-full text-3xl leading-none focus-visible:outline-current"
        >
          ×
        </Link>
      </div>
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-4 sm:p-6 [&>*]:pointer-events-auto"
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
            Próximo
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

  // Fora do shell (tela cheia), a página cuida do próprio título na aba.
  useEffect(() => {
    document.title = `Retrospectiva ${String(year)} — Biblioteca dos Guardiões`;
  }, [year]);

  if (retro.isPending) {
    return (
      <main className="flex h-dvh items-center justify-center bg-accent text-on-accent">
        <Spinner label="Montando a retrospectiva" className="size-8" />
      </main>
    );
  }
  if (retro.isError) {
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
  return <Stories key={year} retro={retro.data} />;
}
