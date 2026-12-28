import { Button } from '../../shared/ui/Button';
import { FEED_EXPLANATION, useFeedChoice } from '../feed/feed-choice';
import { FeedTypesChoice } from '../feed/FeedPreferencesForm';
import { useFeedActions, useFeedPreferences } from '../feed/use-feed';
import { SettingsSection } from './SettingsSection';

/** Os mesmos tipos da etapa de feed do onboarding (ADR-035). */
export function FeedSection() {
  const preferences = useFeedPreferences();
  const { savePreferences } = useFeedActions();
  const [choice, setChoice] = useFeedChoice(preferences.data);

  return (
    <SettingsSection title="O que seus amigos veem na atividade" description={FEED_EXPLANATION}>
      {choice ? (
        <div className="flex flex-col gap-4">
          <FeedTypesChoice value={choice} onChange={setChoice} />
          <Button
            className="self-end"
            loading={savePreferences.isPending}
            onClick={() => {
              savePreferences.mutate(choice);
            }}
          >
            Salvar
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted">Carregando as preferências do feed…</p>
      )}
    </SettingsSection>
  );
}
