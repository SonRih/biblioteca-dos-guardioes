import { Link, Navigate } from 'react-router';

import { Spinner } from '../../../shared/ui/Spinner';
import { AuthCard } from '../components/AuthCard';
import { useSessionState } from '../session-context';

/** Erro devolvido pelo Auth no retorno (query ou fragmento), sem expor detalhes. */
function hasCallbackError(): boolean {
  const query = new URLSearchParams(window.location.search);
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  return query.has('error') || fragment.has('error');
}

/**
 * Retorno da confirmação de e-mail e do login com Google. O cliente troca o
 * código pela sessão ao iniciar; aqui só se espera o resultado.
 */
export function AuthCallbackPage() {
  const session = useSessionState();

  if (session.status === 'authenticated') {
    return <Navigate to="/" replace />;
  }

  if (session.status === 'loading' && !hasCallbackError()) {
    return (
      <AuthCard title="Entrando">
        <Spinner label="Confirmando seu acesso" />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Não foi possível entrar">
      <p className="text-muted">
        O link é inválido, expirou ou já foi usado. Tente entrar de novo; se precisar, peça um novo
        link.
      </p>
      <Link
        to="/entrar"
        className="mt-6 inline-block text-accent underline-offset-4 hover:underline"
      >
        Ir para entrar
      </Link>
    </AuthCard>
  );
}
