import { Navigate, Outlet } from 'react-router';

import { Button } from '../../shared/ui/Button';
import { Spinner } from '../../shared/ui/Spinner';
import { useAccount } from '../account/account-queries';
import { accountErrorMessage } from '../account/messages';

export const ONBOARDING_PATH = '/boas-vindas';

/** Área do app só depois do onboarding (doc 03). Só UX: o banco não depende disso. */
export function RequireOnboarding() {
  const account = useAccount();

  if (account.isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-muted">
        <Spinner label="Carregando sua conta" />
      </div>
    );
  }
  if (account.isError) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
        <p role="alert" className="text-danger">
          {accountErrorMessage(account.error)}
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            void account.refetch();
          }}
        >
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (!account.data.settings.onboardingCompletedAt) {
    return <Navigate to={ONBOARDING_PATH} replace />;
  }
  return <Outlet />;
}
