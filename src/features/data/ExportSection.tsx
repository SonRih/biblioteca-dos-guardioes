import { useMutation } from '@tanstack/react-query';

import { Button } from '../../shared/ui/Button';
import { FormError } from '../../shared/ui/FormError';
import { useDependencies } from '../core/dependencies-context';
import { DataGateNotice } from '../sync/DataGate';
import { useDataGate } from '../sync/use-sync';
import { SettingsSection } from '../settings/SettingsSection';
import { dataErrorMessage } from './messages';

const timeFormat = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' });

/** Exportação (ADR-019): JSON + CSV num zip, por link temporário. */
export function ExportSection() {
  const { data } = useDependencies();
  const mutation = useMutation({ mutationFn: () => data.requestExport() });
  const gate = useDataGate();

  return (
    <SettingsSection
      title="Seus dados"
      description="Baixe tudo o que a Biblioteca guarda sobre você: biblioteca, jornada, perfil e configurações, em JSON e planilhas CSV, com a lista das imagens enviadas."
    >
      <DataGateNotice action="exportar" />
      {mutation.isSuccess ? (
        <div role="status" className="flex flex-col gap-2">
          <p>Sua exportação está pronta.</p>
          <a
            href={mutation.data.downloadUrl}
            className="self-start rounded-md bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-hover"
          >
            Baixar arquivo (.zip)
          </a>
          <p className="text-sm text-muted">
            O link vale até {timeFormat.format(new Date(mutation.data.expiresAt))}. Depois disso,
            peça outra exportação.
          </p>
        </div>
      ) : (
        <Button
          variant="secondary"
          className="self-start"
          loading={mutation.isPending}
          disabled={gate.blocked}
          onClick={() => {
            mutation.mutate();
          }}
        >
          Exportar meus dados
        </Button>
      )}
      <div className="mt-3">
        <FormError message={mutation.isError ? dataErrorMessage(mutation.error) : null} />
      </div>
    </SettingsSection>
  );
}
