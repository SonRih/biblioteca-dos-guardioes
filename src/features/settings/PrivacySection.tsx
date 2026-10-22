import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { updateVisibility } from '../../application/account/account-use-cases';
import type { Settings, VisibilitySettings } from '../../domain/account/types';
import { Button } from '../../shared/ui/Button';
import { FormError } from '../../shared/ui/FormError';
import { useToast } from '../../shared/ui/toast-context';
import { accountKeys, useCurrentUserId } from '../account/account-queries';
import { VisibilityPicker } from '../account/components/VisibilityPicker';
import { accountErrorMessage } from '../account/messages';
import { useDependencies } from '../core/dependencies-context';
import { SettingsSection } from './SettingsSection';

const ITEMS: { key: keyof VisibilitySettings; legend: string; description: string }[] = [
  {
    key: 'profileVisibility',
    legend: 'Perfil',
    description: 'Bio e seções do perfil. Seu nome e foto aparecem para quem tem conta.',
  },
  {
    key: 'libraryVisibility',
    legend: 'Biblioteca',
    description: 'Limita tudo o que está na biblioteca.',
  },
  {
    key: 'defaultGameVisibility',
    legend: 'Jogos novos',
    description: 'Padrão de cada jogo adicionado.',
  },
  {
    key: 'defaultCompletionVisibility',
    legend: 'Conclusões novas',
    description: 'Padrão de cada conclusão.',
  },
  {
    key: 'defaultMomentVisibility',
    legend: 'Momentos novos',
    description: 'Padrão de cada momento.',
  },
  {
    key: 'defaultCaptureVisibility',
    legend: 'Capturas novas',
    description: 'Padrão de cada captura.',
  },
  { key: 'statsVisibility', legend: 'Estatísticas', description: 'Seus números e gráficos.' },
  {
    key: 'achievementsVisibility',
    legend: 'Medalhas',
    description: 'Medalhas da Biblioteca dos Guardiões e a vitrine do perfil.',
  },
];

function pickVisibility(settings: Settings): VisibilitySettings {
  return Object.fromEntries(
    ITEMS.map(({ key }) => [key, settings[key]]),
  ) as unknown as VisibilitySettings;
}

export function PrivacySection({ settings }: { settings: Settings }) {
  const deps = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState<VisibilitySettings>(() => pickVisibility(settings));

  const mutation = useMutation({
    mutationFn: () => updateVisibility(deps.account, userId, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: accountKeys.account(userId) });
      toast.show({ tone: 'success', title: 'Privacidade salva.' });
    },
  });

  return (
    <SettingsSection
      title="Privacidade"
      description='Quem vê o quê. Vale sempre a opção mais restritiva: um jogo "Público" numa biblioteca "Só eu" continua só seu.'
    >
      <div className="flex flex-col gap-5">
        {ITEMS.map((item) => (
          <VisibilityPicker
            key={item.key}
            legend={item.legend}
            description={item.description}
            value={values[item.key]}
            onChange={(value) => {
              setValues((current) => ({ ...current, [item.key]: value }));
            }}
          />
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">
        Mudar um padrão vale para o que você registrar daqui em diante; itens já criados mantêm a
        visibilidade deles.
      </p>
      <FormError message={mutation.isError ? accountErrorMessage(mutation.error) : null} />
      <Button
        className="mt-4 self-end"
        loading={mutation.isPending}
        onClick={() => {
          mutation.mutate();
        }}
      >
        Salvar privacidade
      </Button>
    </SettingsSection>
  );
}
