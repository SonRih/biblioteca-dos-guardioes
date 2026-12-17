/**
 * Atribuição obrigatória (ADR-069): onde há preço de catálogo, "Preços: IsThereAnyDeal · Steam".
 * Sem afiliados: só links oficiais.
 */
export function PriceAttribution({ className = '' }: { className?: string }) {
  return (
    <p className={`text-xs text-muted ${className}`}>
      Preços:{' '}
      <a
        href="https://isthereanydeal.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="underline hover:text-text"
      >
        IsThereAnyDeal
      </a>{' '}
      ·{' '}
      <a
        href="https://store.steampowered.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="underline hover:text-text"
      >
        Steam
      </a>
      . Valores de referência em reais; o que você pagou sempre vale mais.
    </p>
  );
}

export function RefreshNote({
  running,
  remaining,
  limited,
  notConfigured,
  failed,
}: {
  running: boolean;
  remaining: number;
  limited: boolean;
  notConfigured: boolean;
  failed: boolean;
}) {
  let text: string | null = null;
  if (running) {
    text =
      remaining > 0 ? `Atualizando preços… faltam ${String(remaining)}.` : 'Atualizando preços…';
  } else if (notConfigured) {
    text = 'A atualização automática de preços não está disponível neste ambiente.';
  } else if (limited) {
    text =
      remaining > 0
        ? `A loja pediu calma. Faltam ${String(remaining)} jogos; tente de novo daqui a pouco.`
        : 'A loja pediu calma. Tente de novo daqui a pouco.';
  } else if (failed) {
    text =
      'Não foi possível atualizar os preços agora. Os valores mostrados são os últimos conhecidos.';
  }
  if (!text) {
    return null;
  }
  return (
    <p role="status" className="text-sm text-muted">
      {text}
    </p>
  );
}
