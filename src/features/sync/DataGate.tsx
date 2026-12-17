import { Link } from 'react-router';

import { Button } from '../../shared/ui/Button';
import { useDependencies } from '../core/dependencies-context';
import { changesLabel, useDataGate } from './use-sync';

export function DataGateNotice({ action }: { action: 'exportar' | 'excluir' }) {
  const { sync } = useDependencies();
  const { offline, unsent } = useDataGate();
  if (offline) {
    return (
      <p role="status" className="mb-3 text-sm text-muted">
        Para {action} sua conta é preciso estar com conexão. Volte a ficar online e tente de novo.
      </p>
    );
  }
  if (unsent > 0) {
    return (
      <div role="status" className="mb-3 flex flex-col gap-2 text-sm text-muted">
        <p>
          {changesLabel(unsent)}{' '}
          {unsent === 1 ? 'ainda não foi enviada' : 'ainda não foram enviadas'}. Envie antes de{' '}
          {action} — ou descarte em{' '}
          <Link to="/configuracoes/sincronizacao" className="text-accent hover:underline">
            Sincronização
          </Link>
          .
        </p>
        <div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              void sync.syncNow();
            }}
          >
            Enviar agora
          </Button>
        </div>
      </div>
    );
  }
  return null;
}
