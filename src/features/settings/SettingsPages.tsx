import type { ReactNode } from 'react';

import type { Account } from '../../domain/account/types';
import { FormError } from '../../shared/ui/FormError';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useAccount } from '../account/account-queries';
import { accountErrorMessage } from '../account/messages';
import { useSessionState } from '../auth/session-context';
import { DeleteAccountSection } from '../data/DeleteAccountSection';
import { ExportSection } from '../data/ExportSection';
import { TrashSection } from '../data/TrashSection';
import { ImportPage } from '../integrations/ImportPage';
import { PublicVisibilityPanel } from '../profile/PublicVisibilityPanel';
import { RewardsSection } from '../progress/RewardsSection';
import { SyncSection } from '../sync/SyncSection';
import { ConnectionsSection } from './ConnectionsSection';
import { EffectsSection } from './EffectsSection';
import { FeedSection } from './FeedSection';
import { PasswordSection } from './PasswordSection';
import { PrivacySection } from './PrivacySection';
import { ProfileEditSection } from './ProfileEditSection';
import { SessionReminderSection } from './SessionReminderSection';
import { SessionSection } from './SessionSection';
import { SettingsSection } from './SettingsSection';
import { SETTINGS_SECTIONS } from './sections';
import { TimezoneSection } from './TimezoneSection';

function PageShell({ path, children }: { path: string; children: ReactNode }) {
  const label = SETTINGS_SECTIONS.find((section) => section.path === path)?.label ?? '';
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl sm:text-4xl">{label}</h1>
      {children}
    </div>
  );
}

/** Seções que precisam da conta carregada: cuida do carregando e do erro. */
function WithAccount({
  path,
  children,
}: {
  path: string;
  children: (account: Account) => ReactNode;
}) {
  const account = useAccount();
  return (
    <PageShell path={path}>
      {account.isPending && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <p className="sr-only">Carregando suas configurações</p>
          <Skeleton className="h-64" />
          <Skeleton className="h-32" />
        </div>
      )}
      {account.isError && <FormError message={accountErrorMessage(account.error)} />}
      {account.data && children(account.data)}
    </PageShell>
  );
}

export function SettingsAccountPage() {
  const session = useSessionState();
  const email = session.status === 'authenticated' ? session.session.email : null;
  const viaGoogle =
    session.status === 'authenticated' && !session.session.providers.includes('email');
  return (
    <PageShell path="conta">
      <SettingsSection
        title="E-mail"
        description={
          viaGoogle
            ? 'O e-mail da sua conta Google, usado para entrar.'
            : 'O e-mail que você usa para entrar e receber avisos de segurança.'
        }
      >
        <p>{email ?? 'Não disponível'}</p>
      </SettingsSection>
      <PasswordSection />
      <SessionSection />
    </PageShell>
  );
}

export function SettingsProfilePage() {
  return (
    <WithAccount path="perfil">
      {(account) => (
        <>
          <ProfileEditSection account={account} />
          <RewardsSection />
        </>
      )}
    </WithAccount>
  );
}

export function SettingsPrivacyPage() {
  return (
    <WithAccount path="privacidade">
      {(account) => (
        <>
          <PrivacySection settings={account.settings} />
          <PublicVisibilityPanel
            username={account.profile.username}
            profileVisibility={account.settings.profileVisibility}
          />
        </>
      )}
    </WithAccount>
  );
}

export function SettingsPreferencesPage() {
  return (
    <WithAccount path="preferencias">
      {(account) => (
        <>
          <TimezoneSection settings={account.settings} />
          <SessionReminderSection />
          <EffectsSection />
        </>
      )}
    </WithAccount>
  );
}

export function SettingsFeedPage() {
  return (
    <PageShell path="feed">
      <FeedSection />
    </PageShell>
  );
}

/** Importar e conectar: a importação e a saúde das conexões, juntas. */
export function SettingsImportPage() {
  return (
    <div className="flex flex-col gap-6">
      <ImportPage />
      <ConnectionsSection />
    </div>
  );
}

export function SettingsSyncPage() {
  return (
    <PageShell path="sincronizacao">
      <SyncSection />
    </PageShell>
  );
}

export function SettingsDataPage() {
  return (
    <WithAccount path="dados">
      {(account) => (
        <>
          <TrashSection />
          <ExportSection />
          <DeleteAccountSection username={account.profile.username} />
        </>
      )}
    </WithAccount>
  );
}
