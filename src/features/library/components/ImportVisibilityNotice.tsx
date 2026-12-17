import { VISIBILITY_LABELS } from '../../account/visibility-labels';
import { Button } from '../../../shared/ui/Button';
import { FormError } from '../../../shared/ui/FormError';
import { useToast } from '../../../shared/ui/toast-context';
import { useImportVisibility, useIntegrationActions } from '../../integrations/integration-queries';

/**
 * Importados que o dono nunca editou e que ficaram mais restritos que o padrão dele (Fase 13.1A).
 * Nada muda sozinho: ele escolhe "Aplicar o padrão" ou "Manter como está", e o aviso some. O que
 * se aplica nunca passa do teto da seção "biblioteca" do perfil.
 */
export function ImportVisibilityNotice() {
  const overview = useImportVisibility();
  const { applyImportVisibility, dismissImportVisibility } = useIntegrationActions();
  const toast = useToast();
  const data = overview.data;
  const count = data ? data.games : 0;
  if (!data || data.dismissed || count === 0) {
    return null;
  }
  const target = VISIBILITY_LABELS[data.targetGame];
  const failed = applyImportVisibility.isError || dismissImportVisibility.isError;

  return (
    <section
      aria-label="Visibilidade dos jogos importados"
      className="flex flex-col gap-3 rounded-lg border border-accent/60 bg-surface p-4 text-sm"
    >
      <p>
        <strong>{String(count)}</strong>{' '}
        {count === 1 ? 'jogo importado está' : 'jogos importados estão'} como{' '}
        <strong>{VISIBILITY_LABELS.PRIVATE}</strong>, mas o seu padrão é{' '}
        <strong>{VISIBILITY_LABELS[data.defaultGame]}</strong>. Por isso{' '}
        {data.defaultGame === 'PRIVATE' ? 'ninguém' : 'seus amigos'} não {count === 1 ? 'o' : 'os'}{' '}
        {count === 1 ? 'vê' : 'veem'}. Nada muda sem a sua escolha.
      </p>
      {data.targetGame !== data.defaultGame && (
        <p className="text-muted">
          A visibilidade da sua biblioteca no perfil é {VISIBILITY_LABELS[data.librarySection]} e
          limita o resultado.
        </p>
      )}
      <FormError message={failed ? 'Não foi possível concluir agora. Nada foi alterado.' : null} />
      <div className="flex flex-wrap gap-2">
        <Button
          loading={applyImportVisibility.isPending}
          onClick={() => {
            applyImportVisibility.mutate(undefined, {
              onSuccess: (changed) => {
                toast.show({
                  title: `${String(changed)} itens agora estão como ${target}.`,
                  tone: 'success',
                });
              },
            });
          }}
        >
          Aplicar o padrão a esses {String(count)}
        </Button>
        <Button
          variant="secondary"
          loading={dismissImportVisibility.isPending}
          onClick={() => {
            dismissImportVisibility.mutate();
          }}
        >
          Manter como está
        </Button>
      </div>
    </section>
  );
}
