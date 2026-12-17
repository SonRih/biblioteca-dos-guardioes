import { Button } from '../../shared/ui/Button';
import { useGuardedSignOut } from '../sync/useGuardedSignOut';
import { SettingsSection } from './SettingsSection';

export function SessionSection() {
  const signOut = useGuardedSignOut();

  return (
    <SettingsSection
      title="Sessão"
      description="Saia deste aparelho ou encerre o acesso em todos os lugares onde você entrou."
    >
      {signOut.dialog}
      <div>
        <Button variant="secondary" loading={signOut.pending} onClick={signOut.start}>
          Sair…
        </Button>
      </div>
    </SettingsSection>
  );
}
