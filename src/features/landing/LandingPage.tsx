import { Link } from 'react-router';

import { GameShelf } from './GameShelf';
import { SiteLayout } from './SiteLayout';

/** Ícones de traço (2 px), no mesmo estilo do menu do app (Fase 15). */
const ICONS = {
  library: 'M5 4v16M10 4v16M15 5l4 15',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 20h8',
  people:
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c0-3 3-5 6-5s6 2 6 5M16 6a3 3 0 0 1 0 6M18 15c2 .5 3 2 3 5',
  replay: 'M4 12a8 8 0 1 0 3-6.2M4 4v4h4',
  pause: 'M9 6v12M15 6v12',
  chart: 'M5 20V11M12 20V5M19 20v-6',
  medal: 'M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM8 3l2 6M16 3l-2 6',
  lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
  hand: 'M12 3v10M8 7l4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4',
} as const;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-5"
      >
        <path d={ICONS[name]} />
      </svg>
    </span>
  );
}

const PILLARS: { title: string; text: string; icon: keyof typeof ICONS }[] = [
  {
    icon: 'library',
    title: 'Sua biblioteca e o que ela conta',
    text: 'Registre o que você joga, zera, pausa e revisita. Depois, veja padrões, marcos e comparativos da sua própria história como jogador.',
  },
  {
    icon: 'trophy',
    title: 'Progresso que é seu',
    text: 'Medalhas, níveis e títulos que nascem do que você realmente fez. Sem moeda, sem loja, sem ranking para te pressionar.',
  },
  {
    icon: 'people',
    title: 'Amigos, se você quiser',
    text: 'Compartilhe conclusões e conquistas com quem você escolher. O social complementa a sua jornada; não é o centro dela.',
  },
];

const STEPS = [
  {
    title: 'Crie sua conta',
    text: 'E escolha quem vê o quê. Tudo começa privado.',
  },
  {
    title: 'Monte sua biblioteca',
    text: 'Adicione seus jogos à mão e registre status, sessões e conclusões, até as que você não lembra a data exata.',
  },
  {
    title: 'Acompanhe sua jornada',
    text: 'Quanto, como e com quem você jogou, mês a mês e ano a ano.',
  },
];

const HIGHLIGHTS: { title: string; text: string; icon: keyof typeof ICONS }[] = [
  {
    icon: 'replay',
    title: 'Conclusões e replays',
    text: 'Zerou de novo? Cada conclusão fica guardada, com data (mesmo aproximada), modo e com quem.',
  },
  {
    icon: 'pause',
    title: 'Pausa com contexto',
    text: '"Aguardando a squad" não é abandono. Você declara o status; nada é decidido por inatividade.',
  },
  {
    icon: 'chart',
    title: 'Estatísticas da jornada',
    text: 'Seus gêneros, seu tempo, seus marcos, contados a partir das datas reais dos acontecimentos.',
  },
  {
    icon: 'medal',
    title: 'Medalhas e títulos',
    text: 'Recompensas pessoais em bronze, prata e ouro, para exibir no seu perfil.',
  },
  {
    icon: 'lock',
    title: 'Privacidade por padrão',
    text: 'Nada é público sem você escolher. Exporte seus dados ou exclua sua conta quando quiser.',
  },
  {
    icon: 'hand',
    title: 'Manual primeiro',
    text: 'Funciona sem conectar nenhuma conta. Importações e a Steam entram como sugestão, nunca como dona dos seus dados.',
  },
];

function SectionTitle({
  id,
  eyebrow,
  children,
}: {
  id: string;
  eyebrow: string;
  children: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-accent">{eyebrow}</p>
      <h2 id={id} className="font-display text-3xl sm:text-4xl">
        {children}
      </h2>
    </div>
  );
}

/** Cartõezinhos de exemplo em volta da estante: mostram o tipo de coisa que o app guarda. */
function FloatingCard({
  className,
  label,
  value,
}: {
  className: string;
  label: string;
  value: string;
}) {
  return (
    <div
      className={`absolute hidden rounded-xl border border-border-strong bg-surface/95 px-4 py-3 shadow-2xl backdrop-blur sm:block ${className}`}
    >
      <p className="text-xs text-muted">{label}</p>
      <p className="font-display text-lg">{value}</p>
    </div>
  );
}

/**
 * Landing para visitantes (doc 00, doc 17; repaginada na Fase 15): biblioteca e análise em primeiro
 * plano, no mesmo visual do app (Sora/Onest, cartões, âmbar).
 */
export function LandingPage() {
  return (
    <SiteLayout>
      <section aria-labelledby="titulo-hero" className="overflow-hidden">
        <div className="mx-auto grid max-w-6xl 3xl:max-w-7xl 4xl:max-w-[96rem] items-center gap-12 px-4 py-14 md:grid-cols-[1fr_1.05fr] md:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-sm font-medium text-accent">
              Biblioteca pessoal de jogos
            </p>
            <h1
              id="titulo-hero"
              className="mt-5 font-display text-4xl leading-[1.08] sm:text-5xl lg:text-6xl"
            >
              Sua jornada nos jogos, guardada e contada por você.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Registre o que você joga, zera e revisita, e entenda sua história como jogador em
              números, marcos e lembranças. Privado por padrão, sem precisar conectar nenhuma conta.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/cadastrar"
                className="rounded-xl bg-accent px-6 py-3 font-semibold text-on-accent hover:bg-accent-hover"
              >
                Criar minha conta
              </Link>
              <Link
                to="/entrar"
                className="rounded-xl border border-border-strong px-6 py-3 hover:bg-surface-raised"
              >
                Já tenho conta
              </Link>
            </div>
            <p className="mt-8 max-w-xl rounded-2xl border border-border bg-surface px-5 py-4 text-sm text-muted">
              <strong className="text-text">O que já funciona:</strong> sua biblioteca, com a busca
              “Tenho esse jogo?”; sessões com pausa; Zerados; estatísticas; wishlist e coleções; uso
              sem internet; medalhas e amigos; importação do Playnite (GOG, Epic e outras lojas),
              sincronização com a Steam e planilha de zerados.
            </p>
          </div>
          <div aria-hidden="true" className="relative">
            <div className="rounded-3xl border border-border bg-surface/60 p-6 sm:p-8">
              <GameShelf />
            </div>
            <FloatingCard className="-left-6 top-6" label="Zerado de novo" value="2ª conclusão" />
            <FloatingCard
              className="-right-4 top-1/2"
              label="Nota do jogo"
              value="10+ · especial"
            />
            <FloatingCard className="-bottom-5 left-10" label="Este mês" value="8 h em 5 sessões" />
          </div>
        </div>
      </section>

      <section
        aria-labelledby="titulo-o-que-e"
        className="mx-auto max-w-6xl 3xl:max-w-7xl 4xl:max-w-[96rem] px-4 py-16"
      >
        <SectionTitle id="titulo-o-que-e" eyebrow="Para quem joga">
          O que é
        </SectionTitle>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {PILLARS.map((pillar) => (
            <li
              key={pillar.title}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-6"
            >
              <Icon name={pillar.icon} />
              <h3 className="font-display text-lg">{pillar.title}</h3>
              <p className="text-muted">{pillar.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="titulo-como-funciona"
        className="mx-auto max-w-6xl 3xl:max-w-7xl 4xl:max-w-[96rem] px-4 py-16"
      >
        <SectionTitle id="titulo-como-funciona" eyebrow="Em três passos">
          Como funciona
        </SectionTitle>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-6"
            >
              <span aria-hidden="true" className="font-display text-4xl text-accent">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="font-display text-lg">{step.title}</h3>
              <p className="text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="titulo-destaques"
        className="mx-auto max-w-6xl 3xl:max-w-7xl 4xl:max-w-[96rem] px-4 py-16"
      >
        <SectionTitle id="titulo-destaques" eyebrow="Feito para a sua história">
          Destaques
        </SectionTitle>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HIGHLIGHTS.map((item) => (
            <li
              key={item.title}
              className="flex gap-4 rounded-2xl border border-border bg-surface p-5"
            >
              <Icon name={item.icon} />
              <div>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1 text-sm text-muted">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="titulo-cta"
        className="mx-auto max-w-6xl 3xl:max-w-7xl 4xl:max-w-[96rem] px-4 pb-20 pt-4"
      >
        <div className="flex flex-col items-start gap-6 rounded-3xl border border-accent/30 bg-surface p-8 sm:flex-row sm:items-center sm:justify-between sm:p-12">
          <div>
            <h2 id="titulo-cta" className="font-display text-3xl">
              Comece a guardar a sua história
            </h2>
            <p className="mt-3 max-w-xl text-muted">
              A conta é gratuita e tudo começa privado. Você decide o que mostrar e pode levar seus
              dados embora quando quiser.
            </p>
          </div>
          <Link
            to="/cadastrar"
            className="shrink-0 rounded-xl bg-accent px-6 py-3 font-semibold text-on-accent hover:bg-accent-hover"
          >
            Criar minha conta
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
}
