import type { ConnectionStatus } from '../../domain/catalog/types';
import { cn } from '../../shared/cn';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useConnectionsHealth } from '../library/catalog-queries';
import { IgdbAttribution } from '../library/components/ExternalResults';
import { SettingsSection } from './SettingsSection';

const SOURCE_NAMES: Record<string, string> = {
  IGDB: 'IGDB (catálogo de jogos)',
  STEAM: 'Steam (biblioteca e tempo de jogo)',
};

const STEAM_STATUS: Record<ConnectionStatus, string> = {
  available: 'Pronta: você pode conectar o seu perfil e sincronizar a biblioteca.',
  unconfigured:
    'A Steam ainda não está configurada neste ambiente. A importação pelo Playnite e por planilha continua funcionando.',
  unstable:
    'A Steam falhou há pouco. Seus jogos já importados continuam aqui; tente sincronizar de novo mais tarde.',
};

const STATUS: Record<ConnectionStatus, { label: string; tone: string; description: string }> = {
  available: {
    label: 'Funcionando',
    tone: 'text-success',
    description: 'A busca de jogos traz capas, gêneros, plataformas e datas do IGDB.',
  },
  unconfigured: {
    label: 'Sem credencial',
    tone: 'text-muted',
    description:
      'A busca no IGDB não está ligada neste ambiente. O catálogo e o cadastro manual funcionam normalmente.',
  },
  unstable: {
    label: 'Instável',
    tone: 'text-accent',
    description:
      'O IGDB falhou há pouco. O app segue com o catálogo e o cadastro manual, e tenta de novo a cada busca.',
  },
};

/**
 * Saúde das conexões (ADR-017 item 8): só o estado de cada fonte, sem
 * detalhes técnicos. Integrações nunca bloqueiam o app.
 */
export function ConnectionsSection() {
  const health = useConnectionsHealth();

  return (
    <SettingsSection
      title="Suas conexões"
      description="De onde seus jogos vieram e se está tudo em dia. O app funciona igual sem nenhuma conexão."
    >
      {health.isPending && <Skeleton className="h-12" />}
      {health.isError && (
        <p className="text-sm text-muted">
          Não foi possível ver o estado das conexões agora. Isso não afeta a sua biblioteca.
        </p>
      )}
      {health.data && (
        <ul aria-label="Conexões" className="flex flex-col gap-4">
          {health.data.map((connection) => {
            const status = STATUS[connection.status];
            return (
              <li key={connection.source} className="flex flex-col gap-1">
                <p className="flex flex-wrap items-baseline gap-2">
                  <span className="font-medium">{SOURCE_NAMES[connection.source]}</span>
                  <span className={cn('text-sm', status.tone)}>{status.label}</span>
                </p>
                <p className="text-sm text-muted">
                  {connection.source === 'STEAM'
                    ? STEAM_STATUS[connection.status]
                    : status.description}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4">
        <IgdbAttribution prefix="Dados de jogos fornecidos por" />
      </div>
    </SettingsSection>
  );
}
