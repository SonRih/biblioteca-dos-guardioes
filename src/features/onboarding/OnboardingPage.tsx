import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';

import { completeOnboarding } from '../../application/account/account-use-cases';
import {
  identitySchema,
  ONBOARDING_VISIBILITY_PRESET,
  type IdentityValues,
} from '../../domain/account/schemas';
import type { Account, VisibilitySettings } from '../../domain/account/types';
import { useZodForm } from '../../shared/forms';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Field, TextField } from '../../shared/ui/Field';
import { Select } from '../../shared/ui/Select';
import { Spinner } from '../../shared/ui/Spinner';
import { accountKeys, useAccount, useCurrentUserId } from '../account/account-queries';
import { UsernameField } from '../account/components/UsernameField';
import { VisibilityPicker } from '../account/components/VisibilityPicker';
import { accountErrorMessage, usernameServerError } from '../account/messages';
import { detectTimezone, listTimezones } from '../account/timezones';
import { FormError } from '../../shared/ui/FormError';
import { useDependencies } from '../core/dependencies-context';

/** Placeholder do cadastro (ADR-037): não vale como username escolhido. */
const PLACEHOLDER_USERNAME = /^guardiao_[0-9a-f]{8}$/;

const VISIBILITY_ITEMS: { key: keyof VisibilitySettings; legend: string; description: string }[] = [
  { key: 'libraryVisibility', legend: 'Sua biblioteca', description: 'A lista dos seus jogos.' },
  {
    key: 'defaultGameVisibility',
    legend: 'Jogos novos',
    description: 'Padrão de cada jogo que você adicionar.',
  },
  {
    key: 'defaultCompletionVisibility',
    legend: 'Conclusões',
    description: 'Quando você zera um jogo.',
  },
  {
    key: 'achievementsVisibility',
    legend: 'Medalhas',
    description: 'Medalhas da Biblioteca dos Guardiões.',
  },
  {
    key: 'defaultMomentVisibility',
    legend: 'Momentos',
    description: 'Seus registros de momentos marcantes.',
  },
  { key: 'defaultCaptureVisibility', legend: 'Capturas', description: 'Imagens que você enviar.' },
  { key: 'statsVisibility', legend: 'Estatísticas', description: 'Seus números e gráficos.' },
  { key: 'profileVisibility', legend: 'Perfil', description: 'Bio e seções do seu perfil.' },
];

const ALL_PRIVATE: VisibilitySettings = {
  profileVisibility: 'PRIVATE',
  libraryVisibility: 'PRIVATE',
  defaultGameVisibility: 'PRIVATE',
  defaultCompletionVisibility: 'PRIVATE',
  defaultMomentVisibility: 'PRIVATE',
  defaultCaptureVisibility: 'PRIVATE',
  statsVisibility: 'PRIVATE',
  achievementsVisibility: 'PRIVATE',
};

function OnboardingForm({ account }: { account: Account }) {
  const deps = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [visibility, setVisibility] = useState<VisibilitySettings>(ONBOARDING_VISIBILITY_PRESET);
  const [timezones] = useState(() => listTimezones(detectTimezone()));
  const form = useZodForm<IdentityValues>(identitySchema, {
    username: PLACEHOLDER_USERNAME.test(account.profile.username) ? '' : account.profile.username,
    displayName: account.profile.displayName === 'Guardião' ? '' : account.profile.displayName,
    timezone: detectTimezone(),
  });

  const mutation = useMutation({
    mutationFn: () => completeOnboarding(deps.account, { ...form.values, visibility }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: accountKeys.account(userId) });
      void navigate('/', { replace: true });
    },
    onError: (error) => {
      // Username recusado pelo servidor: volta ao passo em que ele é editado.
      if (usernameServerError(error)) {
        setStep(1);
      }
    },
  });

  const usernameError =
    form.errors.username ?? (step === 1 ? usernameServerError(mutation.error) : undefined);

  return (
    <Card className="w-full max-w-xl">
      <p className="text-sm text-muted">Passo {step} de 2</p>
      {step === 1 ? (
        <>
          <h1 className="mt-1 font-display text-2xl">Boas-vindas à sua biblioteca</h1>
          <p className="mt-1 text-muted">Primeiro, como você quer aparecer por aqui.</p>
          <form
            noValidate
            className="mt-6 flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (form.validate()) {
                setStep(2);
              }
            }}
          >
            <UsernameField
              value={form.values.username}
              error={usernameError}
              onChange={(value) => {
                form.setField('username', value);
              }}
            />
            <TextField
              label="Nome de exibição"
              name="displayName"
              autoComplete="nickname"
              value={form.values.displayName}
              error={form.errors.displayName}
              onChange={(event) => {
                form.setField('displayName', event.target.value);
              }}
            />
            <Field
              label="Fuso horário"
              hint="Detectado pelo seu navegador. Usado para datar suas sessões e conclusões."
              error={form.errors.timezone}
            >
              {(control) => (
                <Select
                  {...control}
                  value={form.values.timezone}
                  onChange={(event) => {
                    form.setField('timezone', event.target.value);
                  }}
                >
                  {timezones.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone.replace(/_/g, ' ')}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Button type="submit" className="mt-2 self-end">
              Continuar
            </Button>
          </form>
        </>
      ) : (
        <>
          <h1 className="mt-1 font-display text-2xl">Quem pode ver o quê</h1>
          <p className="mt-1 text-muted">
            Sugerimos <strong className="text-text">Amigos</strong> para biblioteca, jogos,
            conclusões e medalhas. Nada é salvo até você confirmar; sem confirmação, tudo continua
            só seu. Você muda isso quando quiser nas configurações.
          </p>
          <div className="mt-6 flex flex-col gap-5">
            {VISIBILITY_ITEMS.map((item) => (
              <VisibilityPicker
                key={item.key}
                legend={item.legend}
                description={item.description}
                value={visibility[item.key]}
                onChange={(value) => {
                  setVisibility((current) => ({ ...current, [item.key]: value }));
                }}
              />
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">
            "Amigos" vale para quem você aceitar como amigo; a área de amigos chega numa próxima
            etapa.
          </p>
          <div className="mt-4">
            <FormError message={mutation.isError ? accountErrorMessage(mutation.error) : null} />
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setStep(1);
                }}
              >
                Voltar
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setVisibility(ALL_PRIVATE);
                }}
              >
                Deixar tudo como "Só eu"
              </Button>
            </div>
            <Button
              loading={mutation.isPending}
              onClick={() => {
                mutation.mutate();
              }}
            >
              Confirmar e entrar
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

/** Primeiro login (doc 03). Quem já concluiu o onboarding segue para o início. */
export function OnboardingPage() {
  const account = useAccount();

  if (account.isPending) {
    return <Spinner label="Carregando sua conta" />;
  }
  if (account.isError) {
    return <FormError message={accountErrorMessage(account.error)} />;
  }
  if (account.data.settings.onboardingCompletedAt) {
    return <Navigate to="/" replace />;
  }
  return <OnboardingForm account={account.data} />;
}
