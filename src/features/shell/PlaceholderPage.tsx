import { Link } from 'react-router';

import { EmptyState } from '../../shared/ui/EmptyState';

interface PlaceholderPageProps {
  title: string;
  description: string;
}

/** Área ainda não construída (ADR-033: cada fase entrega só o seu escopo). */
export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <section aria-labelledby="titulo-area">
      <h1 id="titulo-area" className="mb-6 font-display text-3xl">
        {title}
      </h1>
      <EmptyState title="Em construção" description={description} />
    </section>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <EmptyState
        title="Página não encontrada"
        description="Esse caminho não leva a lugar nenhum da biblioteca."
        action={
          <Link to="/" className="text-accent underline-offset-4 hover:underline">
            Voltar ao início
          </Link>
        }
      />
    </div>
  );
}
