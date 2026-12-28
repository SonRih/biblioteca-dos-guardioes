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

interface PrivacyItem {
  key: keyof VisibilitySettings;
  legend: string;
  description: string;
}

/** O que vale agora para tudo. */
const NOW: PrivacyItem[] = [
  {
    key: 'profileVisibility',
    legend: 'Quem vê seu perfil?',
    description: 'A bio e as seções do perfil. Seu nome e sua foto aparecem para quem tem conta.',
  },
  {
    key: 'libraryVisibility',
    legend: 'Quem vê sua biblioteca?',
    description: 'Seus jogos e tudo o que está neles. É o limite de todo o resto.',
  },
  {
    key: 'statsVisibility',
    legend: 'Quem vê suas estatísticas?',
    description: 'Seus números e gráficos.',
  },
  {
    key: 'achievementsVisibility',
    legend: 'Quem vê suas medalhas?',
    description: 'As medalhas, o nível e a vitrine do perfil.',
  },
];
/** Com que privacidade nasce cada coisa registrada daqui em diante. */
const NEXT: PrivacyItem[] = [
  {
    key: 'defaultGameVisibility',
    legend: 'Jogos que eu adicionar',
    description: 'Dá para mudar em cada jogo.',
  },
  {
    key: 'defaultCompletionVisibility',
    legend: 'Jogos que eu zerar',
    description: 'Dá para mudar em cada conclusão.',
  },
  {
    key: 'defaultMomentVisibility',
    legend: 'Momentos que eu escrever',
    description: 'Dá para mudar em cada momento.',
  },
  {
    key: 'defaultCaptureVisibility',
    legend: 'Capturas que eu enviar',
    description: 'Dá para mudar em cada captura.',
  },
];
const ITEMS = [...NOW, ...NEXT];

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

  const picker = (item: PrivacyItem) => (
    <VisibilityPicker
      key={item.key}
      legend={item.legend}
      description={item.description}
      value={values[item.key]}
      onChange={(value) => {
        setValues((current) => ({ ...current, [item.key]: value }));
      }}
    />
  );

  return (
    <SettingsSection
      title="Privacidade"
      description='Você escolhe quem pode ver. Na dúvida, vale o mais fechado: um jogo "Público" numa biblioteca "Só eu" continua só seu.'
    >
      <div className="flex flex-col gap-5">{NOW.map(picker)}</div>
      <h3 className="mt-8 font-display text-lg">O que eu registrar daqui em diante</h3>
      <p className="mb-4 text-sm text-muted">O que já existe continua como está.</p>
      <div className="flex flex-col gap-5">{NEXT.map(picker)}</div>
      {ITEMS.some(({ key }) => values[key] !== settings[key]) && (
        <p role="status" className="mt-4 text-sm text-accent">
          Você mudou algo. Salve para valer.
        </p>
      )}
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
