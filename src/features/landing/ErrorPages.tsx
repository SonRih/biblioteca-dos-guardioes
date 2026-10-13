import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

import { SiteLayout } from './SiteLayout';

function Message({ title, text }: { title: string; text: string }) {
  return (
    <section
      aria-labelledby="titulo-erro"
      className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-24 text-center"
    >
      <div aria-hidden="true" className="h-1 w-10 rounded-full bg-accent/70" />
      <h1 id="titulo-erro" className="font-display text-3xl">
        {title}
      </h1>
      <p className="text-muted">{text}</p>
      <Link to="/" className="text-accent underline-offset-4 hover:underline">
        Voltar ao início
      </Link>
    </section>
  );
}

export function NotFoundPage() {
  return (
    <SiteLayout>
      <Message
        title="Página não encontrada"
        text="Esse caminho não leva a nenhuma estante da biblioteca."
      />
    </SiteLayout>
  );
}

/**
 * Erro inesperado numa rota. Nunca mostra detalhes técnicos (doc 05); o erro
 * vai só para o console do navegador.
 */
export function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundPage />;
  }
  console.error(error);
  return (
    <SiteLayout>
      <Message
        title="Algo deu errado"
        text="Não conseguimos abrir esta página agora. Tente de novo em instantes; seus dados estão a salvo."
      />
    </SiteLayout>
  );
}
