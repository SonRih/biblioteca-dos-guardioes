import type { ReactNode } from 'react';
import { Link } from 'react-router';

import estante from '../../shared/arte/estante.webp';
import biblioteca from '../../shared/arte/nivel-biblioteca.webp';
import constelacao from '../../shared/arte/nivel-constelacao.webp';
import cristal from '../../shared/arte/nivel-cristal.webp';
import forja from '../../shared/arte/nivel-forja.webp';
import grafite from '../../shared/arte/nivel-grafite.webp';
import tesouro from '../../shared/arte/nivel-tesouro.webp';
import { cn } from '../../shared/cn';
import parceria from '../companions/arte/amizade-4.webp';
import { Chest } from '../retrospective/Chest';
import { SiteLayout } from './SiteLayout';

const WRAP = 'mx-auto w-full max-w-[100rem] px-4 sm:px-[4%]';
const PRIMARY =
  'inline-flex items-center rounded-xl bg-accent px-6 py-3 font-semibold text-on-accent hover:bg-accent-hover';

const STEPS = [
  { title: 'Crie sua conta', text: 'E escolha quem vê o quê. Tudo começa privado.' },
  {
    title: 'Monte sua biblioteca',
    text: 'Adicione os jogos à mão ou importe do Playnite, da Steam ou de uma planilha.',
  },
  {
    title: 'Acompanhe sua jornada',
    text: 'Quanto, como e com quem você jogou, mês a mês e ano a ano.',
  },
];

/** Os banners de nível (ADR-054), na ordem em que são desbloqueados. */
const LEVEL_BANNERS = [
  { level: 4, name: 'Grafite', art: grafite },
  { level: 8, name: 'Brasa', art: forja },
  { level: 15, name: 'Biblioteca', art: biblioteca },
  { level: 25, name: 'Constelação', art: constelacao },
  { level: 40, name: 'Ouro Antigo', art: tesouro },
  { level: 60, name: 'Aurora', art: cristal },
];

const PROMISES = [
  {
    title: 'Privado por padrão',
    text: 'Nada é público sem você escolher. Exporte seus dados ou exclua sua conta quando quiser.',
  },
  {
    title: 'Manual primeiro',
    text: 'Funciona sem conectar nenhuma conta. Importações entram como sugestão, nunca como dona dos seus dados.',
  },
  {
    title: 'Você declara o status',
    text: 'Pausar para esperar a squad não é abandonar. Nada é decidido por inatividade.',
  },
  {
    title: 'Sem moeda, sem loja, sem ranking',
    text: 'Medalhas, níveis e títulos nascem do que você realmente fez.',
  },
];

/** Uma parte do produto com a arte ao lado; as linhas alternam o lado. */
function Feature({
  id,
  title,
  children,
  art,
  flip = false,
}: {
  id: string;
  title: string;
  children: ReactNode;
  art: ReactNode;
  flip?: boolean;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(WRAP, 'grid items-center gap-8 py-12 md:grid-cols-2 md:gap-16 md:py-16')}
    >
      <div className={cn('max-w-xl', flip && 'md:order-2')}>
        <h2 id={id} className="font-display text-3xl leading-tight text-balance sm:text-4xl">
          {title}
        </h2>
        <div className="mt-4 flex flex-col gap-3 text-lg text-muted">{children}</div>
      </div>
      <div aria-hidden="true" className={cn(flip && 'md:order-1')}>
        {art}
      </div>
    </section>
  );
}

/**
 * Landing para visitantes (doc 00, doc 17; refeita em 25/12): o salão da biblioteca de games na abertura e,
 * depois, o que o app faz, com as mesmas artes que a pessoa encontra lá dentro.
 */
export function LandingPage() {
  return (
    <SiteLayout>
      <section aria-labelledby="titulo-hero" className="relative isolate overflow-hidden">
        <img
          src={biblioteca}
          alt=""
          fetchPriority="high"
          className="absolute inset-x-0 top-0 -z-10 h-80 w-full object-cover object-[80%_50%] lg:h-full lg:object-[74%_50%]"
        />
        <div className="absolute inset-x-0 top-0 -z-10 h-80 bg-gradient-to-t from-background via-background/20 via-45% to-transparent lg:h-full lg:bg-gradient-to-r lg:from-background lg:from-12% lg:via-background/80 lg:via-42% lg:to-transparent lg:to-75%" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-24 bg-gradient-to-t from-background to-transparent" />
        <div
          className={cn(
            WRAP,
            'pt-72 pb-14 lg:flex lg:min-h-[min(74vh,38rem)] lg:items-center lg:py-16',
          )}
        >
          <div className="max-w-2xl">
            <h1
              id="titulo-hero"
              className="font-display text-4xl leading-[1.08] text-balance sm:text-5xl xl:text-6xl"
            >
              Sua jornada nos jogos, guardada e contada por você.
            </h1>
            <p className="mt-5 max-w-lg text-lg text-text/85">
              Sua biblioteca de games: registre o que você joga, zera e revisita, e veja a sua
              história como jogador em números, marcos e lembranças.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/cadastrar" className={PRIMARY}>
                Criar minha conta
              </Link>
              <Link
                to="/entrar"
                className="inline-flex items-center rounded-xl border border-border-strong bg-background/60 px-6 py-3 hover:bg-surface-raised"
              >
                Já tenho conta
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Feature
        id="titulo-estante"
        title="Todos os seus games num lugar só"
        art={
          <img
            src={estante}
            alt=""
            width={640}
            height={512}
            loading="lazy"
            className="mx-auto w-full max-w-md"
          />
        }
      >
        <p>
          PC, console, físico ou digital. Zerou de novo? Cada conclusão fica guardada, com a data
          que você lembrar, o modo e quem estava junto.
        </p>
        <p className="text-base">
          <strong className="text-text">O que já funciona:</strong> sua biblioteca, com a busca
          “Tenho esse jogo?”; sessões com pausa; Zerados; estatísticas; wishlist e coleções; uso sem
          internet; medalhas e amigos; importação do Playnite (GOG, Epic e outras lojas),
          sincronização com a Steam e planilha de zerados.
        </p>
      </Feature>

      <Feature
        id="titulo-parceria"
        title="Quem zerou com você também faz parte da história"
        flip
        art={
          <img
            src={parceria}
            alt=""
            width={1600}
            height={608}
            loading="lazy"
            className="aspect-[2/1] w-full rounded-3xl object-cover"
          />
        }
      >
        <p>
          Cada companheiro ganha um herói no seu Salão, e a sala de vocês dois cresce a cada jogo
          zerado em dupla. O social é opcional: você escolhe quem vê.
        </p>
      </Feature>

      <Feature
        id="titulo-retrospectiva"
        title="No fim do ano, um baú para abrir"
        art={
          <div className="grid place-items-center rounded-3xl bg-[radial-gradient(closest-side,#7a2a14,transparent)] py-6">
            <Chest tier={3} state="closed" className="w-56 sm:w-72" />
          </div>
        }
      >
        <p>
          A Retrospectiva conta o seu ano em capítulos e termina com um baú. O seu estilo de jogador
          escolhe os prêmios; quanto mais você jogou e registrou, maior ele fica.
        </p>
      </Feature>

      <section aria-labelledby="titulo-niveis" className={cn(WRAP, 'py-12 md:py-16')}>
        <h2 id="titulo-niveis" className="font-display text-3xl text-balance sm:text-4xl">
          Suba de nível e mude o cenário do seu perfil
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {LEVEL_BANNERS.map((banner) => (
            <li key={banner.level}>
              <img
                src={banner.art}
                alt=""
                width={2400}
                height={600}
                loading="lazy"
                className="aspect-[5/2] w-full rounded-2xl object-cover object-[78%_50%]"
              />
              <p className="mt-2 flex items-baseline justify-between gap-3">
                <span className="font-display text-lg">{banner.name}</span>
                <span className="text-gold">Nível {banner.level}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="titulo-como-funciona"
        className={cn(WRAP, 'grid gap-12 py-12 md:py-16 lg:grid-cols-2 lg:gap-16')}
      >
        <div>
          <h2 id="titulo-como-funciona" className="font-display text-3xl sm:text-4xl">
            Como começar
          </h2>
          <ol className="mt-6 flex flex-col gap-5">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="w-8 shrink-0 font-display text-3xl leading-none text-accent"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-display text-lg">{step.title}</h3>
                  <p className="text-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h2 className="font-display text-3xl sm:text-4xl">O que você pode esperar</h2>
          <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {PROMISES.map((promise) => (
              <div key={promise.title}>
                <dt className="font-display text-lg">{promise.title}</dt>
                <dd className="text-muted">{promise.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="titulo-cta" className={cn(WRAP, 'pt-6 pb-16')}>
        <div className="relative isolate overflow-hidden rounded-3xl px-6 pt-48 pb-8 sm:px-12 sm:py-16">
          <img
            src={forja}
            alt=""
            loading="lazy"
            className="absolute inset-0 -z-10 size-full object-cover object-[78%_50%]"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background/95 from-40% to-transparent sm:bg-gradient-to-r sm:from-background/95 sm:from-20% sm:via-background/60 sm:via-50%" />
          <h2 id="titulo-cta" className="font-display text-3xl sm:text-4xl">
            Comece a guardar a sua história
          </h2>
          <p className="mt-3 max-w-md text-text/85">
            A conta é gratuita, e você pode levar seus dados embora quando quiser.
          </p>
          <Link to="/cadastrar" className={cn(PRIMARY, 'mt-6')}>
            Criar minha conta
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
}
