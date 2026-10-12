import { useMutation } from '@tanstack/react-query';

import { signInWithGoogle } from '../../../application/auth/auth-use-cases';
import { Button } from '../../../shared/ui/Button';
import { useDependencies } from '../../core/dependencies-context';
import { authErrorMessage } from '../messages';

/** Só aparece quando o provedor Google está configurado no ambiente. */
export function GoogleSignInButton() {
  const { auth, features } = useDependencies();
  const mutation = useMutation({
    mutationFn: () => signInWithGoogle(auth, window.location.origin),
  });

  if (!features.googleAuth) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="secondary"
        className="w-full"
        loading={mutation.isPending}
        onClick={() => {
          mutation.mutate();
        }}
      >
        Continuar com Google
      </Button>
      {mutation.isError && (
        <p role="alert" className="text-sm text-danger">
          {authErrorMessage(mutation.error)}
        </p>
      )}
    </div>
  );
}
