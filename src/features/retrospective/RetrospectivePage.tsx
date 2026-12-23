import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import {
  retroWindowOpen,
  retroYearFor,
  type Retrospective,
  type YearGift,
} from '../../domain/stats/retrospective';
import { cn } from '../../shared/cn';
import { formatLocalDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { MasterpieceBadge } from '../../shared/ui/MasterpieceBadge';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useAccount } from '../account/account-queries';
import { Avatar } from '../account/components/Avatar';
import { useUserClock } from '../journey/use-journey';
import { ProfileBanner } from '../profile/ProfileBanner';
import { formatCount, formatTime, plural } from '../stats/format';
import { useClaimYearGift, useRetrospective } from './use-retrospective';

interface Slide {
  id: string;
  /** Título do cartão (anunciado ao trocar). */
  title: string;
  body: ReactNode;
}

const MONTHS = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });

function Big({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="font-display text-4xl text-accent tabular-nums sm:text-5xl">{value}</span>
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}

function GameSpot({
  game,
  caption,
  extra,
}: {
  game: { user_game_id: string; title: string; cover_url: string | null };
  caption: string;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <CoverImage
        title={game.title}
        url={game.cover_url}
        eager
        className="w-36 shadow-[0_0_48px_-8px_rgb(240_166_58/0.6)] ring-1 ring-accent/40 sm:w-44"
      />
      <Link
        to={`/biblioteca/jogo/${game.user_game_id}`}
        className="font-display text-2xl hover:text-accent sm:text-3xl"
      >
        {game.title}
      </Link>
      <p className="text-muted">{caption}</p>
      {extra}
    </div>
  );
}

function GiftItemPreview({ item }: { item: YearGift['items'][number] }) {
  const account = useAccount();
  const profile = account.data?.profile;
  if (item.type === 'PROFILE_BANNER') {
    return (
      <div className="relative h-20 w-full overflow-hidden rounded-xl border border-border">
        <ProfileBanner art={item.asset_ref} />
      </div>
    );
  }
  if (item.type === 'AVATAR_BORDER') {
    return (
      <div className="flex h-20 items-center justify-center">
        <Avatar
          displayName={profile?.displayName ?? 'Você'}
          path={profile?.avatarPath ?? null}
          border={item.asset_ref}
          size="lg"
        />
      </div>
    );
  }
  return (
    <div className="flex h-20 items-center justify-center">
      <span className="rounded-full border border-gold/60 bg-gold/10 px-3 py-1 font-display text-gold">
        {item.name}
      </span>
    </div>
  );
}

const GIFT_TYPE_LABELS: Record<YearGift['items'][number]['type'], string> = {
  TITLE: 'Título',
  AVATAR_BORDER: 'Moldura da foto',
  PROFILE_BANNER: 'Banner do perfil',
};

function GiftSlide({ gift }: { gift: YearGift }) {
  const claim = useClaimYearGift(gift.year);
  const { today } = useUserClock();
  const [revealed, setRevealed] = useState(gift.claimed);
  const closes = formatLocalDate(gift.closes_on, 'long');

  if (!gift.claimed && !gift.window_open) {
    return (
      <p className="max-w-md text-center text-muted">
        {gift.opens_on > today
          ? `O presente de ${String(gift.year)} abre em ${formatLocalDate(gift.opens_on, 'long')}.`
          : `A janela do presente de ${String(gift.year)} fechou em ${closes}. Cada ano tem o seu, e ele não volta.`}
      </p>
    );
  }
  if (!gift.claimed && !gift.eligible) {
    return (
      <p className="max-w-md text-center text-muted">
        O presente de {gift.year} é de quem zerou pelo menos um jogo no ano. Registre uma conclusão
        de {gift.year} até {closes} e volte aqui para abrir o seu.
      </p>
    );
  }
  if (!revealed) {
    return (
      <div className="flex flex-col items-center gap-6 text-center">
        <div
          aria-hidden="true"
          className="retro-eclipse flex size-28 items-center justify-center rounded-3xl border border-accent/60 bg-gradient-to-br from-accent/30 to-gold/10"
        >
          <svg viewBox="0 0 24 24" className="size-14 text-accent">
            <path
              fill="currentColor"
              d="M20 7h-2.2A3 3 0 0 0 12 4.8 3 3 0 0 0 6.2 7H4a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h1v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7h1a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1Zm-6-1a1 1 0 1 1 0 2h-1V7a1 1 0 0 1 1-1Zm-5 1a1 1 0 0 1 2 0v1h-1a1 1 0 0 1-1-1Zm-4 3V9h6v1Zm2 2h4v7H7Zm10 7h-4v-7h4Zm2-9h-6V9h6Z"
            />
          </svg>
        </div>
        <p className="max-w-md text-muted">
          Um kit exclusivo de {gift.year}: título, moldura e banner. Ele só pode ser aberto até{' '}
          {closes} e não se repete nos próximos anos.
        </p>
        <Button
          loading={claim.isPending}
          onClick={() => {
            claim.mutate(undefined, {
              onSuccess: () => {
                setRevealed(true);
              },
            });
          }}
        >
          Abrir o presente
        </Button>
      </div>
    );
  }
  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-6 text-center">
      <p className="text-muted">É seu, para sempre. Edição {gift.year}, que não volta.</p>
      <ul className="grid w-full gap-3 sm:grid-cols-3">
        {gift.items.map((item) => (
          <li
            key={item.id}
            className="flex flex-col gap-3 rounded-2xl border border-gold/40 bg-surface/80 p-4"
          >
            <GiftItemPreview item={item} />
            <div>
              <p className="text-xs uppercase tracking-wider text-muted">
                {GIFT_TYPE_LABELS[item.type]}
              </p>
              <p className="font-display">{item.name}</p>
            </div>
          </li>
        ))}
      </ul>
      <Link
        to="/configuracoes/perfil"
        className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover"
      >
        Equipar no perfil
      </Link>
    </div>
  );
}

function buildSlides(retro: Retrospective): Slide[] {
  const { recap } = retro;
  const year = recap.year;
  const seconds = recap.overview.playtime.sessions_seconds + recap.overview.playtime.approx_seconds;
  const done = recap.overview.completions;
  const before = recap.previous.completions.unique_games;
  const slides: Slide[] = [];

  slides.push({
    id: 'abertura',
    title: `Sua retrospectiva ${String(year)}`,
    body: (
      <div className="grid w-full max-w-2xl grid-cols-1 gap-8 sm:grid-cols-3">
        <Big value={seconds > 0 ? formatTime(seconds) : '—'} label="jogados no ano" />
        <Big value={formatCount(done.unique_games)} label="jogos zerados" />
        <Big value={formatCount(recap.activity.active_days)} label="dias de jornada" />
      </div>
    ),
  });

  slides.push({
    id: 'marco',
    title: 'O marco do ano',
    body: (
      <div className="flex flex-col items-center gap-6 text-center">
        <Big
          value={formatCount(done.total)}
          label={done.total === 1 ? 'conclusão' : 'conclusões'}
        />
        <p className="max-w-md text-muted">
          {plural(done.first, 'primeira vez', 'primeiras vezes')},{' '}
          {plural(done.replays, 'replay', 'replays')} e {formatCount(done.coop)} em co-op.{' '}
          {done.unique_games > before
            ? `Foram ${formatCount(done.unique_games - before)} jogos a mais que em ${String(year - 1)}.`
            : done.unique_games === before
              ? `O mesmo número de ${String(year - 1)}.`
              : `Em ${String(year - 1)} foram ${formatCount(before)}.`}
        </p>
      </div>
    ),
  });

  const genre = recap.top_genres[0];
  if (genre) {
    slides.push({
      id: 'genero',
      title: 'Seu gênero do ano',
      body: (
        <div className="flex flex-col items-center gap-6 text-center">
          <p className="font-display text-4xl text-accent sm:text-6xl">
            {genre.label ?? 'Sem gênero'}
          </p>
          <p className="text-muted">{formatTime(genre.value ?? 0)} nele.</p>
          {recap.top_genres.length > 1 && (
            <ol className="flex flex-wrap justify-center gap-2 text-sm">
              {recap.top_genres.slice(1).map((item, index) => (
                <li
                  key={item.key ?? String(index)}
                  className="rounded-full border border-border px-3 py-1 text-muted"
                >
                  {index + 2}. {item.label ?? 'Sem gênero'}
                </li>
              ))}
            </ol>
          )}
        </div>
      ),
    });
  }

  const top = recap.top_games[0];
  if (top?.user_game_id && top.title) {
    slides.push({
      id: 'mais-jogado',
      title: 'O jogo que mais te prendeu',
      body: (
        <GameSpot
          game={{
            user_game_id: top.user_game_id,
            title: top.title,
            cover_url: top.cover_url ?? null,
          }}
          caption={`${formatTime(top.value ?? 0)} jogados no ano.`}
        />
      ),
    });
  }

  if (retro.longest_completion) {
    slides.push({
      id: 'maior-final',
      title: 'A maior jornada com final',
      body: (
        <GameSpot
          game={retro.longest_completion}
          caption={`${formatTime(retro.longest_completion.seconds)} até os créditos.`}
        />
      ),
    });
  }

  if (retro.longest_open_ended) {
    slides.push({
      id: 'continuo',
      title: 'O jogo sem fim do ano',
      body: (
        <GameSpot
          game={retro.longest_open_ended}
          caption={`${formatTime(retro.longest_open_ended.value)} num jogo que não termina.`}
        />
      ),
    });
  }

  if (retro.best_rated.length > 0) {
    slides.push({
      id: 'notas',
      title: 'As maiores notas',
      body: (
        <ol className="grid w-full max-w-2xl gap-4 sm:grid-cols-3">
          {retro.best_rated.map((game, index) => (
            <li key={game.user_game_id} className="flex flex-col items-center gap-2 text-center">
              <CoverImage
                title={game.title}
                url={game.cover_url}
                className={cn(
                  'w-28',
                  game.masterpiece &&
                    'ring-2 ring-gold shadow-[0_0_32px_-6px_rgb(233_196_106/0.7)]',
                )}
              />
              <span className="text-xs text-muted">{index + 1}º</span>
              <Link
                to={`/biblioteca/jogo/${game.user_game_id}`}
                className="font-display hover:text-accent"
              >
                {game.title}
              </Link>
              <span className="flex items-center gap-1.5 font-display text-2xl text-accent">
                {game.masterpiece ? '10+' : String(game.rating)}
                {game.masterpiece && <MasterpieceBadge />}
              </span>
            </li>
          ))}
        </ol>
      ),
    });
  }

  if (retro.captures.total > 0) {
    slides.push({
      id: 'capturas',
      title: 'Momentos que você guardou',
      body: (
        <div className="flex w-full max-w-3xl flex-col items-center gap-4">
          <p className="text-muted">
            {plural(retro.captures.total, 'captura de tela', 'capturas de tela')} no ano.
          </p>
          <ul className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3">
            {retro.captures.items.map((capture) => (
              <li
                key={capture.id}
                className="overflow-hidden rounded-xl border border-border bg-surface"
              >
                {capture.url ? (
                  <img
                    src={capture.url}
                    alt={capture.caption ?? `Captura de ${capture.title}`}
                    className="aspect-video w-full object-cover"
                  />
                ) : (
                  <div className="aspect-video w-full bg-surface-raised" />
                )}
                <p className="truncate px-2 py-1.5 text-xs text-muted">{capture.title}</p>
              </li>
            ))}
          </ul>
        </div>
      ),
    });
  }

  const busiest = [...recap.playtime.series].sort((a, b) => b.seconds - a.seconds)[0];
  slides.push({
    id: 'ritmo',
    title: 'Seu ritmo',
    body: (
      <div className="grid w-full max-w-2xl grid-cols-1 gap-8 sm:grid-cols-3">
        <Big value={formatCount(recap.activity.active_days)} label="dias ativos" />
        <Big value={plural(recap.activity.longest_streak, 'dia', 'dias')} label="maior sequência" />
        <Big
          value={
            busiest && busiest.seconds > 0
              ? MONTHS.format(new Date(`${busiest.start.slice(0, 7)}-01T00:00:00Z`))
              : '—'
          }
          label="mês mais jogado"
        />
      </div>
    ),
  });

  slides.push({
    id: 'presente',
    title: `Seu presente de ${String(year)}`,
    body: <GiftSlide gift={retro.gift} />,
  });
  return slides;
}

function Stories({ retro }: { retro: Retrospective }) {
  const navigate = useNavigate();
  const slides = buildSlides(retro);
  const [index, setIndex] = useState(0);
  const slide = slides[Math.min(index, slides.length - 1)];
  const go = useCallback(
    (delta: number) => {
      setIndex((value) => Math.min(slides.length - 1, Math.max(0, value + delta)));
    },
    [slides.length],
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

  if (!slide) {
    return null;
  }
  return (
    <section
      aria-label={`Retrospectiva ${String(retro.recap.year)}`}
      className="relative isolate flex min-h-[calc(100dvh-10rem)] flex-col overflow-hidden rounded-3xl border border-accent/30 bg-background shadow-[0_0_80px_-20px_rgb(240_166_58/0.45)]"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="absolute -left-32 -top-32 size-[30rem] rounded-full bg-accent/15 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 size-[28rem] rounded-full bg-[#9085e9]/15 blur-3xl" />
      </div>
      <div className="flex gap-1.5 p-4" aria-hidden="true">
        {slides.map((item, position) => (
          <span
            key={item.id}
            className={cn('h-1 flex-1 rounded-full', position <= index ? 'bg-accent' : 'bg-border')}
          />
        ))}
      </div>
      <div className="flex items-center justify-between px-5 text-sm text-muted">
        <span>
          {index + 1} de {slides.length}
        </span>
        <Link to="/" className="hover:text-text">
          Fechar
        </Link>
      </div>
      <div
        key={slide.id}
        className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-10 motion-safe:animate-[retro-in_400ms_ease-out]"
      >
        <h1 aria-live="polite" className="text-center font-display text-3xl sm:text-5xl">
          {slide.title}
        </h1>
        {slide.body}
      </div>
      <div className="flex items-center justify-between gap-3 p-5">
        <Button
          variant="secondary"
          disabled={index === 0}
          onClick={() => {
            go(-1);
          }}
        >
          Anterior
        </Button>
        {index < slides.length - 1 ? (
          <Button
            onClick={() => {
              go(1);
            }}
          >
            Próximo
          </Button>
        ) : (
          <Link
            to={`/estatisticas/ano/${String(retro.recap.year)}`}
            className="text-sm text-accent hover:underline"
          >
            Ver o resumo completo
          </Link>
        )}
      </div>
    </section>
  );
}

/**
 * Retrospectiva do ano (Fase 15.1, ADR-087): cartões um de cada vez, do marco do ano ao presente
 * exclusivo no final. Setas do teclado ou botões; nada passa sozinho.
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

  if (retro.isPending) {
    return <Skeleton className="h-[70dvh] w-full rounded-3xl" />;
  }
  if (retro.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar a retrospectiva"
        description="Verifique a conexão e recarregue a página."
      />
    );
  }
  return <Stories key={year} retro={retro.data} />;
}

/** Convite do Início durante a janela do presente (15/12 a 31/01). */
export function RetrospectiveInvite() {
  const { today } = useUserClock();
  const year = retroYearFor(today);
  if (!retroWindowOpen(year, today)) {
    return null;
  }
  return (
    <Link
      to={`/retrospectiva/${String(year)}`}
      className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-2xl border border-accent/40 bg-gradient-to-r from-accent/20 via-surface to-[#9085e9]/15 p-5 shadow-[0_0_40px_-14px_rgb(240_166_58/0.6)] hover:border-accent"
    >
      <span className="flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-accent">
          Chegou a hora
        </span>
        <span className="font-display text-xl sm:text-2xl">Sua retrospectiva {year}</span>
        <span className="text-sm text-muted">
          O ano em cartões e um presente exclusivo no final.
        </span>
      </span>
      <span
        aria-hidden="true"
        className="text-2xl text-accent transition-transform group-hover:translate-x-1"
      >
        →
      </span>
    </Link>
  );
}
