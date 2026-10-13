import { Link } from 'react-router';

import { cn } from '../../shared/cn';
import { SiteLayout } from './SiteLayout';

function SoonBadge() {
  return (
    <span className="ml-2 inline-block rounded-full border border-accent/40 px-2 py-0.5 align-middle text-xs font-normal text-accent">
      em breve
    </span>
  );
}

/** Prateleira decorativa (só CSS): lombadas de livros em grafite e âmbar. */
function Shelf() {
  // Larguras e alturas variadas e um livro inclinado: estante, não gráfico.
  const spines = [
    'h-40 w-7 bg-accent/80',
    'h-32 w-5 bg-surface-raised',
    'h-44 w-8 bg-[#3a2a12]',
    'h-36 w-6 bg-border-strong',
    'h-28 w-9 bg-accent/40',
    'h-40 w-5 bg-surface-raised',
    'h-48 w-7 bg-[#2a2016]',
    'h-34 w-6 bg-accent/60',
    'h-38 w-6 origin-bottom-left rotate-[14deg] bg-border-strong',
  ];
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-sm">
      <div className="flex items-end justify-center gap-1 px-6">
        {spines.map((style, index) => (
          <div
            key={index}
            className={cn('rounded-t-sm border-x border-t border-black/40 shadow-inner', style)}
          >
            <div className="mx-1 mt-3 h-1 rounded-full bg-black/25" />
            <div className="mx-1 mt-1 h-px bg-black/20" />
          </div>
        ))}
      </div>
      <div className="h-3 rounded-sm bg-gradient-to-b from-border-strong to-surface shadow-lg shadow-black/50" />
    </div>
  );
}

const PILLARS = [
  {
    title: 'Sua biblioteca e o que ela conta',
    text: 'Registre o que você joga, zera, pausa e revisita. Depois, veja padrões, marcos e comparativos da sua própria história como jogador.',
    soon: true,
  },
  {
    title: 'Progresso que é seu',
    text: 'Medalhas, níveis e títulos que nascem do que você realmente fez. Sem moeda, sem loja, sem ranking para te pressionar.',
    soon: true,
  },
  {
    title: 'Amigos, se você quiser',
    text: 'Compartilhe conclusões e conquistas com quem você escolher. O social complementa a sua jornada; não é o centro dela.',
    soon: true,
  },
];

const STEPS = [
  {
    title: 'Crie sua conta',
    text: 'E escolha quem vê o quê. Tudo começa privado.',
    soon: false,
  },
  {
    title: 'Monte sua biblioteca',
    text: 'Adicione seus jogos à mão e registre status, sessões e conclusões, até as que você não lembra a data exata.',
    soon: true,
  },
  {
    title: 'Acompanhe sua jornada',
    text: 'Quanto, como e com quem você jogou, mês a mês e ano a ano.',
    soon: true,
  },
];

const HIGHLIGHTS = [
  {
    title: 'Conclusões e replays',
    text: 'Zerou de novo? Cada conclusão fica guardada, com data (mesmo aproximada), modo e com quem.',
    soon: true,
  },
  {
    title: 'Pausa com contexto',
    text: '"Aguardando a squad" não é abandono. Você declara o status; nada é decidido por inatividade.',
    soon: true,
  },
  {
    title: 'Estatísticas da jornada',
    text: 'Seus gêneros, seu tempo, seus marcos, contados a partir das datas reais dos acontecimentos.',
    soon: true,
  },
  {
    title: 'Medalhas e títulos',
    text: 'Recompensas pessoais em bronze, prata e ouro, para exibir no seu perfil.',
    soon: true,
  },
  {
    title: 'Privacidade por padrão',
    text: 'Nada é público sem você escolher. Exporte seus dados ou exclua sua conta quando quiser.',
    soon: false,
  },
  {
    title: 'Manual primeiro',
    text: 'Funciona sem conectar nenhuma conta. Integrações com lojas virão como sugestão, nunca como dona dos seus dados.',
    soon: false,
  },
];

function SectionTitle({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="font-display text-3xl tracking-tight">
      {children}
    </h2>
  );
}

/** Landing para visitantes (doc 00, doc 17): biblioteca e análise em primeiro plano. */
export function LandingPage() {
  return (
    <SiteLayout>
      <section
        aria-labelledby="titulo-hero"
        className="bg-[radial-gradient(ellipse_at_top,rgba(240,166,58,0.10),transparent_65%)]"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-[1.2fr_1fr] md:py-24">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-accent">
              Biblioteca pessoal de jogos
            </p>
            <h1 id="titulo-hero" className="mt-4 font-display text-4xl leading-tight sm:text-5xl">
              Sua jornada nos jogos, guardada e contada por você.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Registre o que você joga, zera e revisita, e entenda sua história como jogador em
              números, marcos e lembranças. Privado por padrão, sem precisar conectar nenhuma conta.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/cadastrar"
                className="rounded-md bg-accent px-5 py-3 font-medium text-on-accent hover:bg-accent-hover"
              >
                Criar minha conta
              </Link>
              <Link
                to="/entrar"
                className="rounded-md border border-border-strong px-5 py-3 hover:border-accent/60"
              >
                Já tenho conta
              </Link>
            </div>
            <p className="mt-6 max-w-xl rounded-md border border-border bg-surface/60 px-4 py-3 text-sm text-muted">
              <strong className="text-text">Em construção.</strong> Já dá para criar a conta e
              escolher sua privacidade. A biblioteca e as estatísticas abrem nas próximas etapas.
            </p>
          </div>
          <Shelf />
        </div>
      </section>

      <section aria-labelledby="titulo-o-que-e" className="mx-auto max-w-6xl px-4 py-16">
        <SectionTitle id="titulo-o-que-e">O que é</SectionTitle>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {PILLARS.map((pillar, index) => (
            <li key={pillar.title} className="rounded-xl border border-border bg-surface p-6">
              <p className="font-display text-accent">{index + 1}º</p>
              <h3 className="mt-2 text-lg font-medium">
                {pillar.title}
                {pillar.soon && <SoonBadge />}
              </h3>
              <p className="mt-2 text-muted">{pillar.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="titulo-como-funciona"
        className="border-y border-border/60 bg-surface/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-16">
          <SectionTitle id="titulo-como-funciona">Como funciona</SectionTitle>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full border border-accent/50 font-display text-lg text-accent"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-lg font-medium">
                    {step.title}
                    {step.soon && <SoonBadge />}
                  </h3>
                  <p className="mt-1 text-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="titulo-destaques" className="mx-auto max-w-6xl px-4 py-16">
        <SectionTitle id="titulo-destaques">Destaques</SectionTitle>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HIGHLIGHTS.map((item) => (
            <li key={item.title} className="rounded-xl border border-border p-6">
              <h3 className="font-medium">
                {item.title}
                {item.soon && <SoonBadge />}
              </h3>
              <p className="mt-2 text-sm text-muted">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-cta" className="mx-auto max-w-6xl px-4 pb-20">
        <div className="rounded-2xl border border-accent/30 bg-[linear-gradient(135deg,rgba(240,166,58,0.12),transparent)] p-8 text-center sm:p-12">
          <h2 id="titulo-cta" className="font-display text-3xl">
            Comece a guardar a sua história
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted">
            A conta é gratuita e tudo começa privado. Você decide o que mostrar e pode levar seus
            dados embora quando quiser.
          </p>
          <Link
            to="/cadastrar"
            className="mt-6 inline-block rounded-md bg-accent px-5 py-3 font-medium text-on-accent hover:bg-accent-hover"
          >
            Criar minha conta
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
}
