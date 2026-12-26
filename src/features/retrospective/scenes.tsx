import type { ReactNode } from 'react';
import { Link } from 'react-router';

import type { Companion } from '../../domain/companions/types';
import { TIER_LABELS, type AchievementTier } from '../../domain/progress/achievements';
import type { PlayerStyle } from '../../domain/stats/player-style';
import type { Retrospective } from '../../domain/stats/retrospective';
import amanhecer from '../../shared/arte/amanhecer.webp';
import noite from '../../shared/arte/noite.webp';
import { cn } from '../../shared/cn';
import { setEffectsPrefs, useEffectsPrefs } from '../../shared/fx/prefs';
import { CoverImage } from '../../shared/ui/CoverImage';
import { MasterpieceBadge } from '../../shared/ui/MasterpieceBadge';
import { useAccount } from '../account/account-queries';
import { CompanionPortrait } from '../companions/CompanionAvatar';
import { STYLE_ART } from '../progress/style-art';
import { TrophyBadge } from '../progress/TrophyBadge';
import { formatCount, formatTime, plural, WEEKDAY_LABELS } from '../stats/format';
import { posterSize, useCountUp, vars } from './motion';

/** Cenas da Retrospectiva (ADR-087, emenda de 24/12): uma cor, uma ideia e um desenho por cena. */

export interface SceneGame {
  user_game_id: string;
  title: string;
  cover_url: string | null;
}

const MONTH_LONG = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });
const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const HEADING = 'font-display text-2xl leading-tight text-balance sm:text-3xl lg:text-4xl';
const HUGE = 'font-display leading-[0.85] tracking-[-0.05em] tabular-nums';

/** Número que conta até o valor; leitor de tela recebe só o valor final. */
function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const current = useCountUp(value);
  return (
    <>
      <span aria-hidden="true">{format(current)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

const wholeNumber = (value: number) => formatCount(Math.round(value));
/** Em contagem, a partir de 10 h só horas cheias (os minutos fariam o texto pular). */
const hoursOf = (total: number) => (value: number) =>
  total >= 36_000 ? `${formatCount(Math.floor(value / 3600))} h` : formatTime(value);

function Split({
  text,
  visual,
  visualFirst = false,
}: {
  text: ReactNode;
  visual: ReactNode;
  /** No celular, o desenho vem antes do texto. */
  visualFirst?: boolean;
}) {
  return (
    <div className="retro-split m-auto grid w-full max-w-[100rem] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
      <div className="flex min-w-0 flex-col gap-4 sm:gap-6">{text}</div>
      <div className={cn('min-w-0', visualFirst && 'max-lg:-order-1')}>{visual}</div>
    </div>
  );
}

function GameTitle({ game, width = 44 }: { game: SceneGame; width?: number }) {
  return (
    <Link
      to={`/biblioteca/jogo/${game.user_game_id}`}
      className="retro-rise block font-display leading-[0.95] tracking-tight text-balance underline-offset-8 hover:underline max-lg:!text-[clamp(1.75rem,8vw,4rem)]"
      style={{ ...posterSize(game.title, width, 6), ...vars({ '--d': '120ms' }) }}
    >
      {game.title}
    </Link>
  );
}

/** Paisagem própria em 3D atrás do texto, com aproximação lenta. */
function Landscape({ src, tint }: { src: string; tint: string }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
      <img
        src={src}
        alt=""
        className="retro-dolly absolute inset-x-0 bottom-0 h-[74%] w-full object-cover object-[91%_50%] [mask-image:linear-gradient(transparent,black_35%)] lg:h-full lg:object-right lg:[mask-image:none]"
      />
      <div className={cn('absolute inset-0', tint)} />
    </div>
  );
}

/** Some quando a música já está ligada; dali em diante, o botão do alto liga e desliga. */
function MusicInvite() {
  const { sound } = useEffectsPrefs();
  if (sound) return null;
  return (
    <button
      type="button"
      onClick={() => {
        setEffectsPrefs({ sound: true });
      }}
      className="retro-rise inline-flex h-12 items-center gap-2 self-start rounded-full bg-[#ffd27a] px-6 font-semibold text-[#2a0f08] focus-visible:outline-current"
      style={vars({ '--d': '760ms' })}
    >
      Ligar a música
    </button>
  );
}

/** Abertura (25/12, ADR-090): uma paisagem, o nome e o ano. Os números vêm depois. */
export function OpeningScene({ retro }: { retro: Retrospective }) {
  const account = useAccount();
  const name = account.data?.profile.displayName;
  return (
    <>
      <Landscape
        src={amanhecer}
        tint="bg-gradient-to-b from-[#3a160c] via-[#3a160c]/30 via-45% to-transparent lg:bg-gradient-to-r lg:from-[#2a0f08]/90 lg:via-[#2a0f08]/45 lg:via-40%"
      />
      <div className="flex w-full max-w-[100rem] flex-col gap-3 lg:mx-auto lg:my-auto lg:gap-5">
        {name && (
          <p className="retro-rise font-display text-lg text-[#ffd27a] sm:text-2xl">{name}</p>
        )}
        <h1 className="font-display text-2xl sm:text-4xl">
          <span className="retro-rise block" style={vars({ '--d': '120ms' })}>
            Sua retrospectiva
          </span>{' '}
          <span
            className={cn(
              HUGE,
              'retro-rise -ml-[0.04em] block text-[clamp(6rem,min(23vw,40vh),20rem)]',
            )}
            style={vars({ '--d': '240ms' })}
          >
            {retro.recap.year}
          </span>
        </h1>
        <p
          className="retro-rise max-w-md text-lg text-balance sm:text-2xl"
          style={vars({ '--d': '520ms' })}
        >
          Você passou {plural(retro.recap.activity.active_days, 'dia', 'dias')} deste ano em outros
          mundos. Vamos voltar a eles.
        </p>
        <MusicInvite />
      </div>
    </>
  );
}

/** Todas as capas zeradas no ano, na maior grade que cabe na tela. */
export function ShelfScene({ games }: { games: SceneGame[] }) {
  const shown = games.slice(0, 40);
  return (
    <div className="m-auto flex w-full max-w-[100rem] flex-col items-center gap-6 lg:gap-10">
      <h1 className={cn(HEADING, 'text-center')}>
        {games.length === 1 ? 'O jogo que você zerou' : 'Os jogos que você zerou'}
      </h1>
      <ul className="flex flex-wrap justify-center gap-2 sm:gap-3 lg:gap-4">
        {shown.map((game, index) => (
          <li
            key={game.user_game_id}
            className={cn(
              'retro-toss',
              shown.length <= 3
                ? 'w-[min(27vw,26vh)]'
                : shown.length <= 8
                  ? 'w-[min(20vw,17vh)]'
                  : shown.length <= 18
                    ? 'w-[min(15vw,12vh)]'
                    : 'w-[min(14vw,8.5vh)]',
            )}
            style={vars({ '--tilt': '0deg', '--d': `${String(Math.min(index, 24) * 60)}ms` })}
          >
            <Link
              to={`/biblioteca/jogo/${game.user_game_id}`}
              aria-label={game.title}
              title={game.title}
              className="block overflow-hidden rounded-md shadow-[0_18px_30px_-12px_rgb(0_0_0/0.8)] transition-transform duration-200 hover:-translate-y-1.5 focus-visible:outline-current"
            >
              <CoverImage title={game.title} url={game.cover_url} eager bare />
            </Link>
          </li>
        ))}
      </ul>
      {games.length > shown.length && (
        <p className="text-lg">e mais {formatCount(games.length - shown.length)}</p>
      )}
    </div>
  );
}

export interface YearCompanion {
  companion: Companion;
  /** Conclusões juntos no ano. */
  count: number;
}

/** Quem zerou jogos com a pessoa no ano, com o boneco ou a foto do Salão dos Heróis. */
export function CompanionsScene({ companions }: { companions: YearCompanion[] }) {
  const [first, ...rest] = companions;
  if (!first) {
    return null;
  }
  return (
    <Split
      visualFirst
      text={
        <>
          <h1 className={HEADING}>Quem viveu isso com você</h1>
          <p
            className="retro-rise font-display leading-[0.95] tracking-tight text-[#ffd27a] max-lg:!text-[clamp(2.25rem,12vw,4rem)]"
            style={posterSize(first.companion.name, 44, 7)}
          >
            {first.companion.name}
          </p>
          <p className="retro-rise text-lg sm:text-2xl" style={vars({ '--d': '220ms' })}>
            {first.count === 1
              ? 'Uma jornada terminada lado a lado.'
              : `${formatCount(first.count)} jornadas terminadas lado a lado.`}
          </p>
          {rest.length > 0 && (
            <ul className="flex flex-wrap gap-x-8 gap-y-3">
              {rest.slice(0, 4).map(({ companion, count }, index) => (
                <li
                  key={companion.id}
                  className="retro-rise flex items-center gap-3"
                  style={vars({ '--d': `${String(380 + index * 110)}ms` })}
                >
                  <CompanionPortrait companion={companion} className="!w-14 sm:!w-20" />
                  <span>
                    <span className="block font-display text-lg">{companion.name}</span>
                    <span className="text-sm opacity-85">
                      {plural(count, 'conclusão', 'conclusões')}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      }
      visual={
        <div className="retro-rise mx-auto w-[min(50vw,28vh)] lg:w-[min(34vw,52vh)]">
          <CompanionPortrait companion={first.companion} />
        </div>
      }
    />
  );
}

export interface YearMedal {
  key: string;
  icon: string;
  name: string;
  tier: AchievementTier;
}

/** Medalhas desbloqueadas no ano, só o maior nível de cada uma. */
export function MedalsScene({ medals, year }: { medals: YearMedal[]; year: number }) {
  return (
    <div className="m-auto flex w-full max-w-6xl flex-col items-center gap-8 text-center lg:gap-12">
      <h1 className={HEADING}>
        {medals.length === 1 ? 'A medalha' : 'As medalhas'} de {year}
      </h1>
      <ul className="flex flex-wrap justify-center gap-x-6 gap-y-6 sm:gap-x-12 sm:gap-y-10">
        {medals.slice(0, 8).map((medal, index) => (
          <li
            key={medal.key}
            className="retro-stamp flex w-24 flex-col [&_svg]:h-auto [&_svg]:max-w-full items-center gap-3 sm:w-44"
            style={{ animationDelay: `${String(150 + index * 130)}ms` }}
          >
            <TrophyBadge icon={medal.icon} tier={medal.tier} size={176} />
            <span className="font-display text-sm leading-tight sm:text-lg">
              {medal.name} {TIER_LABELS[medal.tier]}
            </span>
          </li>
        ))}
      </ul>
      {medals.length > 8 && <p className="text-lg">e mais {formatCount(medals.length - 8)}</p>}
    </div>
  );
}

/** O estilo do ano, com o emblema e o dado que levou a ele. */
export function StyleScene({ style, year }: { style: PlayerStyle; year: number }) {
  return (
    <div className="m-auto flex w-full max-w-5xl flex-col items-center gap-3 text-center">
      <h1 className={HEADING}>Em {year}, você foi</h1>
      <img
        src={STYLE_ART[style.key]}
        alt=""
        width={640}
        height={512}
        className="retro-turn h-[min(38vh,26rem)] w-auto"
      />
      <p
        className="retro-stamp font-display leading-[0.95] tracking-[-0.03em] text-[#ffd27a]"
        style={posterSize(style.name, 62, 9)}
      >
        {style.name}
      </p>
      <p className="retro-rise text-lg sm:text-2xl" style={vars({ '--d': '500ms' })}>
        {style.motto}
      </p>
      <p className="retro-rise max-w-xl text-balance opacity-85" style={vars({ '--d': '650ms' })}>
        {style.reason}
      </p>
    </div>
  );
}

/** Despedida, com a mesma paisagem à noite. */
export function ClosingScene({ year, onReplay }: { year: number; onReplay: () => void }) {
  return (
    <>
      <Landscape
        src={noite}
        tint="bg-gradient-to-b from-[#0d0f2b] via-[#0d0f2b]/30 via-45% to-transparent lg:bg-gradient-to-r lg:from-[#080a1f]/85 lg:via-[#080a1f]/30 lg:via-45%"
      />
      <div className="flex w-full max-w-[100rem] flex-col items-start gap-5 lg:mx-auto lg:my-auto lg:gap-8">
        <h1 className="retro-rise max-w-3xl font-display text-4xl leading-[1.02] tracking-tight text-balance sm:text-6xl lg:text-7xl">
          Até a próxima aventura
        </h1>
        <p
          className="retro-rise max-w-md text-lg text-balance sm:text-2xl"
          style={vars({ '--d': '220ms' })}
        >
          {year} fica guardado na sua biblioteca. {year + 1} ainda está em branco.
        </p>
        <button
          type="button"
          onClick={onReplay}
          className="h-11 rounded-full border-2 border-current px-5 font-semibold focus-visible:outline-current"
        >
          Rever do começo
        </button>
      </div>
    </>
  );
}

/** Cada conclusão é um bloco que cai no seu mês. */
export function MilestoneScene({ retro }: { retro: Retrospective }) {
  const { recap } = retro;
  const done = recap.overview.completions;
  const before = recap.previous.completions.unique_games;
  const months = MONTH_INITIALS.map((_, index) => {
    const key = String(index + 1).padStart(2, '0');
    return recap.completions.series
      .filter((item) => item.start.slice(5, 7) === key)
      .reduce((sum, item) => sum + item.total, 0);
  });
  const tallest = Math.max(...months);
  const placed = months.reduce((sum, value) => sum + value, 0);
  return (
    <Split
      text={
        <>
          <h1 className={HEADING}>O marco do ano</h1>
          <p className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <span className={cn(HUGE, 'text-[clamp(7rem,min(24vw,40vh),18rem)]')}>
              <CountUp value={done.total} format={wholeNumber} />
            </span>
            <span className="pb-2 font-display text-2xl sm:text-3xl">
              {done.total === 1 ? 'conclusão' : 'conclusões'}
            </span>
          </p>
          <p className="retro-rise max-w-lg text-lg" style={vars({ '--d': '300ms' })}>
            {plural(done.first, 'primeira vez', 'primeiras vezes')},{' '}
            {plural(done.replays, 'replay', 'replays')} e {formatCount(done.coop)} em co{'\u2011'}
            op. {/* Sem registro no ano anterior não há comparação honesta a fazer. */}
            {before === 0
              ? null
              : done.unique_games > before
                ? `Foram ${plural(done.unique_games - before, 'jogo', 'jogos')} a mais que em ${String(recap.year - 1)}.`
                : done.unique_games === before
                  ? `O mesmo número de jogos de ${String(recap.year - 1)}.`
                  : `Em ${String(recap.year - 1)} foram ${formatCount(before)}.`}
          </p>
        </>
      }
      visual={
        placed > 0 && (
          <figure className="flex flex-col gap-3">
            <div
              role="img"
              aria-label={`Conclusões por mês: ${months
                .map((total, index) => ({ total, index }))
                .filter(({ total }) => total > 0)
                .map(
                  ({ total, index }) =>
                    `${MONTH_LONG.format(new Date(Date.UTC(recap.year, index, 1)))}, ${String(total)}`,
                )
                .join('; ')}`}
              className="grid h-[min(16rem,28vh)] grid-cols-12 gap-1 border-b-4 border-current sm:gap-2 lg:h-[min(28rem,52vh)]"
            >
              {months.map((total, month) => (
                <div key={month} className="flex h-full flex-col-reverse">
                  {Array.from({ length: total }, (_, block) => {
                    const order =
                      months.slice(0, month).reduce((sum, value) => sum + value, 0) + block + 1;
                    return (
                      <span
                        key={block}
                        className="retro-drop w-full p-px"
                        style={{
                          height: `min(4rem, ${String(100 / Math.max(tallest, 4))}%)`,
                          ...vars({ '--d': `${String(200 + Math.min(order, 40) * 70)}ms` }),
                        }}
                      >
                        <span className="block size-full rounded-[3px] bg-[#ffb35c] shadow-[inset_0_-5px_0_rgb(0_0_0/0.18),inset_0_3px_0_rgb(255_255_255/0.35)]" />
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
            <div
              aria-hidden="true"
              className="grid grid-cols-12 gap-1 text-center font-display sm:gap-2"
            >
              {MONTH_INITIALS.map((letter, month) => (
                <span key={month} className={months[month] ? undefined : 'opacity-50'}>
                  {letter}
                </span>
              ))}
            </div>
            {done.total > placed && (
              <figcaption className="text-sm opacity-85">
                {plural(done.total - placed, 'conclusão', 'conclusões')} sem mês exato fora do
                gráfico.
              </figcaption>
            )}
          </figure>
        )
      }
    />
  );
}

export function GenreScene({ retro }: { retro: Retrospective }) {
  const genres = retro.recap.year_genres;
  const top = genres[0];
  if (!top) {
    return null;
  }
  const max = Math.max(1, ...genres.map((item) => item.value ?? 0));
  const name = top.label ?? 'Sem gênero';
  return (
    <div className="m-auto flex w-full max-w-[100rem] flex-col gap-6 lg:gap-10">
      <h1 className={HEADING}>Seu gênero do ano</h1>
      <p
        className="retro-stamp origin-left font-display leading-[0.9] tracking-[-0.04em] text-[#ffb84d]"
        style={posterSize(name, 78, 13)}
      >
        {name}
      </p>
      {genres.length === 1 && (
        <p className="retro-rise font-display text-3xl sm:text-5xl">{formatTime(max)} nele</p>
      )}
      <ol className={cn('flex flex-col gap-3', genres.length === 1 && 'hidden')}>
        {genres.slice(0, 5).map((item, index) => (
          <li
            key={item.key ?? String(index)}
            className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]"
          >
            <span className={cn('truncate text-lg', index === 0 && 'font-display')}>
              {item.label ?? 'Sem gênero'}
            </span>
            <span className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  'retro-grow h-7 origin-left rounded-r-full sm:h-9',
                  index === 0 ? 'bg-[#ffb84d]' : 'bg-[#a777e3]',
                )}
                style={{
                  width: `${String(Math.max(2, ((item.value ?? 0) / max) * 78))}%`,
                  ...vars({ '--d': `${String(250 + index * 120)}ms` }),
                }}
              />
              <span className="shrink-0 font-display">{formatTime(item.value ?? 0)}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A capa do jogo desfocada preenche a tela inteira. */
export function CoverBackdrop({
  url,
  banner = null,
}: {
  url: string | null;
  /** Arte larga do jogo: quando existe, aparece nítida, encostada à direita (ADR-101). */
  banner?: string | null;
}) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
      {url && (
        <img
          src={url}
          alt=""
          referrerPolicy="no-referrer"
          className="retro-breathe absolute inset-0 size-full object-cover blur-3xl saturate-150"
        />
      )}
      {banner && (
        <img
          src={banner}
          alt=""
          referrerPolicy="no-referrer"
          className="retro-dolly absolute right-0 top-0 h-[58%] w-full object-cover [mask-image:linear-gradient(black_45%,transparent)] lg:h-full lg:w-[82%] lg:[mask-image:linear-gradient(90deg,transparent,black_45%)]"
        />
      )}
      <div
        className={cn(
          'absolute inset-0',
          banner
            ? 'bg-gradient-to-t from-black/90 via-black/60 via-50% to-black/15 lg:bg-gradient-to-r lg:from-black/85 lg:via-black/50'
            : 'bg-gradient-to-tr from-black/85 via-black/55 to-black/25',
        )}
      />
    </div>
  );
}

/**
 * A trilha do próprio jogo tem dono e não pode tocar daqui: o botão leva à busca dela no YouTube, em
 * outra aba.
 */
function GameSoundtrack({ title }: { title: string }) {
  return (
    <a
      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} soundtrack`)}`}
      target="_blank"
      rel="noreferrer"
      className="retro-rise inline-flex h-11 items-center gap-2 self-start rounded-full border-2 border-current px-5 font-semibold focus-visible:outline-current"
      style={vars({ '--d': '520ms' })}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 fill-current">
        <path d="M5 3.2v13.6L16.5 10z" />
      </svg>
      Ouvir a trilha do jogo
    </a>
  );
}

export function MostPlayedScene({
  retro,
  game,
  banner,
}: {
  retro: Retrospective;
  game: SceneGame;
  banner: string | null;
}) {
  const [top, ...rest] = retro.recap.year_games;
  const seconds = top?.value ?? 0;
  return (
    <>
      <CoverBackdrop url={game.cover_url} banner={banner} />
      <Split
        text={
          <>
            <h1 className={HEADING}>O jogo que mais te prendeu</h1>
            <GameTitle game={game} />
            <p className="retro-rise text-lg" style={vars({ '--d': '240ms' })}>
              <span className="font-display text-6xl tracking-tight sm:text-8xl">
                <CountUp value={seconds} format={hoursOf(seconds)} />
              </span>{' '}
              no ano
            </p>
            {rest.length > 0 && (
              <ol className="retro-rise flex flex-col gap-2" style={vars({ '--d': '420ms' })}>
                {rest.slice(0, 3).map((item, index) => (
                  <li key={item.user_game_id ?? String(index)} className="flex items-center gap-3">
                    <CoverImage
                      title={item.title ?? ''}
                      url={item.cover_url}
                      eager
                      bare
                      className="w-9 shrink-0 rounded [&_span]:hidden"
                    />
                    <span className="min-w-0 truncate">{item.title}</span>
                    <span className="shrink-0 font-display">{formatTime(item.value ?? 0)}</span>
                  </li>
                ))}
              </ol>
            )}
            <GameSoundtrack title={game.title} />
          </>
        }
        visualFirst
        visual={<HeroCover game={game} />}
      />
    </>
  );
}

function HeroCover({ game }: { game: SceneGame }) {
  return (
    <div className="retro-turn mx-auto w-[min(40vw,18vh)] lg:w-[min(28vw,38vh)]">
      <CoverImage
        title={game.title}
        url={game.cover_url}
        eager
        className="w-full border-0 shadow-[0_40px_90px_-10px_rgb(0_0_0/0.9)]"
      />
    </div>
  );
}

/** Créditos finais: quem jogou, o quê e quanto tempo levou. */
export function CreditsScene({
  game,
  banner,
}: {
  game: NonNullable<Retrospective['longest_completion']>;
  banner: string | null;
}) {
  const account = useAccount();
  const days = game.seconds / 86_400;
  const lines: [string, ReactNode][] = [
    ['No papel principal', account.data?.profile.displayName ?? 'Você'],
    ['Até os créditos', formatTime(game.seconds)],
  ];
  if (days >= 1) {
    lines.push([
      'Sem pausa, seriam',
      `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(days)} dias seguidos`,
    ]);
  }
  return (
    <div className="m-auto flex w-full max-w-4xl flex-col items-center gap-8 text-center">
      {banner && (
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <img
            src={banner}
            alt=""
            referrerPolicy="no-referrer"
            className="retro-dolly absolute inset-0 size-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(0_0_0/0.62),rgb(0_0_0/0.9))]" />
        </div>
      )}
      <h1 className={HEADING}>A maior jornada com final</h1>
      <div className="retro-credits flex w-full flex-col items-center gap-8 sm:gap-10">
        <CoverImage
          title={game.title}
          url={game.cover_url}
          eager
          className="w-[min(38vw,24vh)] border-0"
        />
        <Link
          to={`/biblioteca/jogo/${game.user_game_id}`}
          className="font-display text-4xl leading-none tracking-tight text-balance underline-offset-8 hover:underline sm:text-6xl lg:text-7xl"
        >
          {game.title}
        </Link>
        <dl className="grid w-full gap-y-3 text-base sm:text-xl">
          {lines.map(([label, value]) => (
            <div key={label} className="grid grid-cols-2 items-baseline gap-4 sm:gap-8">
              <dt className="text-right opacity-75">{label}</dt>
              <dd className="text-left font-display">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

const INFINITY =
  'M300 150C240 60 180 20 120 20C50 20 10 80 10 150S50 280 120 280C180 280 240 240 300 150S420 20 480 20C550 20 590 80 590 150S550 280 480 280C420 280 360 240 300 150Z';

export function EndlessScene({
  game,
  banner,
}: {
  game: SceneGame & { value: number };
  banner: string | null;
}) {
  return (
    <>
      {banner && (
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <img
            src={banner}
            alt=""
            referrerPolicy="no-referrer"
            className="retro-dolly absolute inset-0 size-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0b4a47] via-[#0b4a47]/85 to-[#0b4a47]/60" />
        </div>
      )}
      <Split
        text={
          <>
            <h1 className={HEADING}>O jogo sem fim do ano</h1>
            <GameTitle game={game} />
            <p className="retro-rise text-lg" style={vars({ '--d': '240ms' })}>
              <span className="font-display text-6xl tracking-tight text-[#8ff0d2] sm:text-8xl">
                <CountUp value={game.value} format={hoursOf(game.value)} />
              </span>{' '}
              num jogo que não termina
            </p>
          </>
        }
        visual={
          <div className="relative mx-auto flex w-full max-w-3xl items-center justify-center max-lg:max-w-md">
            <svg viewBox="-10 0 620 300" aria-hidden="true" className="w-full overflow-visible">
              <path d={INFINITY} fill="none" stroke="#0f6b65" strokeWidth="34" />
              <path
                d={INFINITY}
                pathLength={100}
                fill="none"
                stroke="#8ff0d2"
                strokeWidth="34"
                strokeLinecap="round"
                strokeDasharray="22 78"
                className="retro-loop"
              />
            </svg>
            <div className="absolute w-[26%]">
              <CoverImage
                title={game.title}
                url={game.cover_url}
                eager
                className="w-full border-0 shadow-[0_24px_60px_-8px_rgb(0_0_0/0.7)]"
              />
            </div>
          </div>
        }
      />
    </>
  );
}

const PODIUM = [
  { order: 'order-2', height: 'h-[min(13rem,24vh)] sm:h-[min(18rem,30vh)]', delay: 500 },
  { order: 'order-1', height: 'h-[min(9rem,17vh)] sm:h-[min(13rem,21vh)]', delay: 250 },
  { order: 'order-3', height: 'h-[min(6rem,12vh)] sm:h-[min(9rem,14vh)]', delay: 0 },
];

export function PodiumScene({ games }: { games: Retrospective['best_rated'] }) {
  return (
    <div className="m-auto flex w-full max-w-5xl flex-col gap-8">
      <h1 className={cn(HEADING, 'text-center')}>As maiores notas</h1>
      <ol className="flex items-end justify-center gap-2 sm:gap-5">
        {games.slice(0, 3).map((game, index) => {
          const step = PODIUM[index];
          return (
            <li
              key={game.user_game_id}
              className={cn('flex w-1/3 max-w-72 flex-col items-center gap-3', step?.order)}
            >
              <div
                className="retro-rise flex w-full flex-col items-center gap-3 text-center"
                style={vars({ '--d': `${String((step?.delay ?? 0) + 350)}ms` })}
              >
                <CoverImage
                  title={game.title}
                  url={game.cover_url}
                  eager
                  className={cn(
                    'border-0',
                    index === 0 ? 'w-[min(80%,22vh)]' : 'w-[min(66%,17vh)]',
                    game.masterpiece &&
                      'shadow-[0_0_60px_-4px_rgb(233_196_106/0.8)] ring-2 ring-gold',
                  )}
                />
                <Link
                  to={`/biblioteca/jogo/${game.user_game_id}`}
                  className="line-clamp-2 min-h-[2lh] text-sm font-semibold underline-offset-4 hover:underline sm:text-lg"
                >
                  {game.title}
                </Link>
              </div>
              <div
                className={cn(
                  'retro-raise flex w-full origin-bottom items-start justify-center rounded-t-lg pt-3 sm:pt-5',
                  index === 0 ? 'bg-gold text-[#2a0a19]' : 'bg-[#8a2a55] text-[#ffe3ec]',
                  step?.height,
                )}
                style={vars({ '--d': `${String(step?.delay ?? 0)}ms` })}
              >
                <span className="flex items-center gap-1.5 font-display text-4xl sm:text-6xl">
                  {game.masterpiece ? '10+' : new Intl.NumberFormat('pt-BR').format(game.rating)}
                  {game.masterpiece && index > 0 && <MasterpieceBadge />}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const TILTS = ['-3deg', '2.5deg', '-1.5deg', '3deg', '-2.5deg', '1.5deg'];

/** Capturas como fotos reveladas, jogadas sobre a mesa. */
export function PhotosScene({ captures }: { captures: Retrospective['captures'] }) {
  const single = captures.items.length === 1;
  return (
    <div className="m-auto flex w-full max-w-[90rem] flex-col gap-6 lg:max-w-[min(90rem,150vh)] lg:gap-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className={HEADING}>Momentos que você guardou</h1>
        <p className="text-lg">
          {plural(captures.total, 'captura de tela', 'capturas de tela')} no ano
        </p>
      </div>
      <ul
        className={cn(
          'grid gap-3 sm:gap-6',
          !single && 'retro-fotos',
          single ? 'mx-auto w-full max-w-3xl' : 'grid-cols-2 lg:grid-cols-3',
        )}
      >
        {captures.items.map((capture, index) => (
          <li
            key={capture.id}
            className="retro-toss rounded-sm bg-white p-2 pb-1 text-[#2a2013] shadow-[0_14px_30px_-10px_rgb(60_35_10/0.55)] sm:p-3 sm:pb-2"
            style={vars({
              '--tilt': TILTS[index % TILTS.length] ?? '0deg',
              '--d': `${String(index * 130)}ms`,
            })}
          >
            {capture.url ? (
              <img
                src={capture.url}
                alt={capture.caption ?? `Captura de ${capture.title}`}
                className="aspect-video w-full object-cover"
              />
            ) : (
              <div className="aspect-video w-full bg-[#cdbb98]" />
            )}
            <p className="truncate pt-1.5 text-xs font-medium sm:text-base">
              {capture.caption ?? capture.title}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HourClock({ hours }: { hours: Retrospective['recap']['playtime']['by_hour'] }) {
  const max = Math.max(1, ...hours.map((item) => item.seconds));
  return (
    <svg
      viewBox="-130 -130 260 260"
      aria-hidden="true"
      className="mx-auto w-[min(68vw,34vh)] lg:w-[min(36vw,62vh)]"
    >
      {Array.from({ length: 24 }, (_, hour) => {
        const value = hours.find((item) => item.hour === hour)?.seconds ?? 0;
        const length = value > 0 ? 8 + (value / max) * 56 : 3;
        return (
          <g key={hour} transform={`rotate(${String(hour * 15)})`}>
            <rect
              x="-5"
              y={-42 - length}
              width="10"
              height={length}
              rx="3"
              fill={value === max ? '#ffd27a' : value > 0 ? '#8d9bff' : '#38418a'}
              className="retro-spoke"
              style={vars({ '--d': `${String(hour * 35)}ms` })}
            />
          </g>
        );
      })}
      {[0, 6, 12, 18].map((hour) => {
        const angle = (hour * 15 - 90) * (Math.PI / 180);
        return (
          <text
            key={hour}
            x={Math.cos(angle) * 118}
            y={Math.sin(angle) * 118 + 4}
            textAnchor="middle"
            fontSize="12"
            fontWeight="600"
            fill="currentColor"
          >
            {hour} h
          </text>
        );
      })}
    </svg>
  );
}

export function RhythmScene({ retro }: { retro: Retrospective }) {
  const { playtime, activity } = retro.recap;
  const month = [...playtime.series].sort((a, b) => b.seconds - a.seconds)[0];
  const hour = [...playtime.by_hour].sort((a, b) => b.seconds - a.seconds)[0];
  const weekdays = WEEKDAY_LABELS.map(
    (_, index) => playtime.by_weekday.find((item) => item.weekday === index + 1)?.seconds ?? 0,
  );
  const busiestDay = Math.max(...weekdays);
  const hasClock = Boolean(hour && hour.seconds > 0);
  const facts: [string, string][] = [];
  if (month && month.seconds > 0) {
    facts.push([
      'Mês mais jogado',
      MONTH_LONG.format(new Date(`${month.start.slice(0, 7)}-01T00:00:00Z`)),
    ]);
  }
  if (hour && hasClock) {
    facts.push(['Horário de pico', `${String(hour.hour)} h`]);
  }
  facts.push(['Dias ativos', formatCount(activity.active_days)]);
  facts.push(['Maior sequência', plural(activity.longest_streak, 'dia', 'dias')]);
  const week = busiestDay > 0 && (
    <div
      role="img"
      aria-label={`Tempo por dia da semana: ${WEEKDAY_LABELS.map((label, index) => `${label}, ${formatTime(weekdays[index] ?? 0)}`).join('; ')}`}
      className="grid h-24 max-w-xl grid-cols-7 gap-1.5 sm:h-32 sm:gap-2"
    >
      {weekdays.map((value, index) => (
        <div key={index} className="flex h-full min-w-0 flex-col justify-end gap-1 text-center">
          <span
            className={cn(
              'retro-raise block origin-bottom rounded-t',
              value === busiestDay ? 'bg-[#ffd27a]' : 'bg-[#5b69d6]',
            )}
            style={{
              height: `${String(Math.max(4, (value / busiestDay) * 100))}%`,
              ...vars({ '--d': `${String(300 + index * 60)}ms` }),
            }}
          />
          <span className="text-xs sm:text-sm">{WEEKDAY_LABELS[index]?.slice(0, 3)}</span>
        </div>
      ))}
    </div>
  );
  const list = (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:gap-y-6">
      {facts.map(([label, value], index) => (
        <div
          key={label}
          className="retro-rise"
          style={vars({ '--d': `${String(120 + index * 110)}ms` })}
        >
          <dt className="opacity-80">{label}</dt>
          <dd className="font-display text-3xl tracking-tight first-letter:uppercase sm:text-5xl">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
  return (
    <Split
      text={
        <>
          <h1 className={HEADING}>Seu ritmo</h1>
          {list}
          {hasClock && week}
        </>
      }
      visual={hasClock ? <HourClock hours={playtime.by_hour} /> : week}
    />
  );
}
