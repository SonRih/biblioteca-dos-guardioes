import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';

import { Card } from '../../shared/ui/Card';
import { useDependencies } from '../core/dependencies-context';

export function AccountDeletedPage() {
  const { auth } = useDependencies();
  const location = useLocation();
  const deleted = (location.state as { accountDeleted?: boolean } | null)?.accountDeleted === true;

  useEffect(() => {
    // Só depois de uma exclusão real: a conta não existe mais, a sessão local sai junto.
    if (deleted) {
      auth.signOut('local').catch(() => undefined);
    }
  }, [auth, deleted]);

  return (
    <Card className="w-full max-w-md text-center">
      <h1 className="font-display text-2xl">Conta excluída</h1>
      <p className="mt-3 text-muted">
        Sua conta e seus dados foram apagados. Obrigado por ter guardado sua jornada aqui.
      </p>
      <Link
        to="/cadastrar"
        className="mt-6 inline-block text-accent underline-offset-4 hover:underline"
      >
        Criar uma nova conta
      </Link>
    </Card>
  );
}
