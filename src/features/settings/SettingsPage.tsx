import { Link } from 'react-router';

import { FormError } from '../../shared/ui/FormError';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useAccount } from '../account/account-queries';
import { DeleteAccountSection } from '../data/DeleteAccountSection';
import { ExportSection } from '../data/ExportSection';
import { TrashSection } from '../data/TrashSection';
import { accountErrorMessage } from '../account/messages';
import { FeedSection } from './FeedSection';
import { ConnectionsSection } from './ConnectionsSection';
import { PasswordSection } from './PasswordSection';
import { PrivacySection } from './PrivacySection';
import { SettingsSection } from './SettingsSection';
import { SessionReminderSection } from './SessionReminderSection';
import { SessionSection } from './SessionSection';
import { SyncSection } from '../sync/SyncSection';
import { TimezoneSection } from './TimezoneSection';

function ImportLink() {
  return (
    <SettingsSection
      title="Importar e conectar"
      description="Traga jogos do Playnite, da Steam ou de uma planilha de zerados. Você revisa tudo antes de entrar."
    >
      <div>
        <Link
          to="/configuracoes/importar"
          className="inline-flex h-10 items-center rounded-md border border-border-strong bg-surface-raised px-4 hover:border-accent/60"
        >
          Abrir importação
        </Link>
      </div>
    </SettingsSection>
  );
}

export function SettingsPage() {
  const account = useAccount();

  return (
    <section aria-labelledby="titulo-config" className="flex flex-col gap-6">
      <h1 id="titulo-config" className="font-display text-3xl">
        Configurações
      </h1>
      {account.isPending && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <p className="sr-only">Carregando suas configurações</p>
          <Skeleton className="h-64" />
          <Skeleton className="h-32" />
        </div>
      )}
      {account.isError && <FormError message={accountErrorMessage(account.error)} />}
      {account.data && (
        <>
          <PrivacySection settings={account.data.settings} />
          <TimezoneSection settings={account.data.settings} />
        </>
      )}
      <SessionReminderSection />
      <FeedSection />
      <PasswordSection />
      <SessionSection />
      <ImportLink />
      <ConnectionsSection />
      <SyncSection />
      <TrashSection />
      <ExportSection />
      {account.data && <DeleteAccountSection username={account.data.profile.username} />}
    </section>
  );
}
