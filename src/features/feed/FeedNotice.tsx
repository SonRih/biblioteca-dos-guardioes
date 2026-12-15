import { useState } from 'react';

import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { FEED_EXPLANATION, useFeedChoice } from './feed-choice';
import { FeedTypesChoice } from './FeedPreferencesForm';
import { useFeedActions, useFeedPreferences } from './use-feed';

/**
 * Aviso único no Início para quem já passou pelo onboarding antes do feed existir
 * (ADR-057): confirmar ou desligar cada tipo. Some depois da primeira escolha.
 */
export function FeedNotice() {
  const preferences = useFeedPreferences();
  const { savePreferences } = useFeedActions();
  const [choice, setChoice] = useFeedChoice(preferences.data);
  const [dismissed, setDismissed] = useState(false);

  if (!preferences.data || preferences.data.confirmed || dismissed || !choice) {
    return null;
  }
  return (
    <Card>
      <section aria-labelledby="titulo-aviso-feed" className="flex flex-col gap-3">
        <h2 id="titulo-aviso-feed" className="font-display text-xl">
          Novo: o feed de atividades
        </h2>
        <p className="text-sm text-muted">{FEED_EXPLANATION}</p>
        <FeedTypesChoice value={choice} onChange={setChoice} />
        <div className="flex justify-end">
          <Button
            loading={savePreferences.isPending}
            onClick={() => {
              savePreferences.mutate(choice, {
                onSuccess: () => {
                  setDismissed(true);
                },
              });
            }}
          >
            Confirmar
          </Button>
        </div>
      </section>
    </Card>
  );
}
