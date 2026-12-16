import { Card } from '../../shared/ui/Card';

/** Fontes disponíveis para conectar. Playnite (12C), planilha (12D) e Steam (12E) entram aqui. */
export function ImportSources() {
  return (
    <Card>
      <h2 className="font-display text-xl">De onde importar</h2>
      <p className="mt-1 text-sm text-muted">Escolha uma fonte para começar.</p>
    </Card>
  );
}
