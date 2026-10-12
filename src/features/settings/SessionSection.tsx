import { useMutation } from '@tanstack/react-query';

import { Button } from '../../shared/ui/Button';
import { FormError } from '../../shared/ui/FormError';
import { authErrorMessage } from '../auth/messages';
import { useDependencies } from '../core/dependencies-context';
import { SettingsSection } from './SettingsSection';

export function SessionSection() {
  const { auth } = useDependencies();
  const local = useMutation({ mutationFn: () => auth.signOut('local') });
  const global = useMutation({ mutationFn: () => auth.signOut('global') });
  const error = local.error ?? global.error;

  return (
    <SettingsSection
      title="Sessão"
      description="Saia deste aparelho ou encerre o acesso em todos os lugares onde você entrou."
    >
      <FormError message={error ? authErrorMessage(error) : null} />
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          loading={local.isPending}
          onClick={() => {
            local.mutate();
          }}
        >
          Sair deste dispositivo
        </Button>
        <Button
          variant="danger"
          loading={global.isPending}
          onClick={() => {
            global.mutate();
          }}
        >
          Sair de todos os dispositivos
        </Button>
      </div>
    </SettingsSection>
  );
}
