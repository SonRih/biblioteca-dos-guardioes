import { Link } from 'react-router';

import { EmptyState } from '../../shared/ui/EmptyState';

/** Biblioteca: a grade de capas e os filtros chegam na Etapa 4B. */
export function LibraryPage() {
  return (
    <section aria-labelledby="titulo-biblioteca" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="titulo-biblioteca" className="font-display text-3xl">
          Biblioteca
        </h1>
        <Link
          to="/biblioteca/adicionar"
          className="rounded-md bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-hover"
        >
          Adicionar jogo
        </Link>
      </div>
      <EmptyState
        title="Sua estante está quase pronta"
        description="Adicione seus jogos: a visualização da biblioteca chega em seguida."
      />
    </section>
  );
}
