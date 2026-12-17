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
import { ACTIVITY_TYPES, DEFAULT_ON_TYPES, type ActivityType } from '../../domain/feed/types';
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
import { OnboardingLibraryStep } from './OnboardingLibraryStep';
import { FEED_EXPLANATION } from '../feed/feed-choice';
import { FeedTypesChoice } from '../feed/FeedPreferencesForm';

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

function OnboardingForm({ account, onCompleted }: { account: Account; onCompleted: () => void }) {
  const deps = useDependencies();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [feedTypes, setFeedTypes] = useState<Record<ActivityType, boolean>>(
    () =>
      Object.fromEntries(
        ACTIVITY_TYPES.map((type) => [type, DEFAULT_ON_TYPES.includes(type)]),
      ) as Record<ActivityType, boolean>,
  );
  const [visibility, setVisibility] = useState<VisibilitySettings>(ONBOARDING_VISIBILITY_PRESET);
  const [timezones] = useState(() => listTimezones(detectTimezone()));
  const form = useZodForm<IdentityValues>(identitySchema, {
    username: PLACEHOLDER_USERNAME.test(account.profile.username) ? '' : account.profile.username,
    displayName: account.profile.displayName === 'Guardião' ? '' : account.profile.displayName,
    timezone: detectTimezone(),
  });

  const mutation = useMutation({
    mutationFn: async () => {
      await completeOnboarding(deps.account, { ...form.values, visibility });
      // A escolha do feed é a última etapa. Se falhar, o aviso no Início pergunta de novo.
      await deps.feed.savePreferences(feedTypes).catch(() => undefined);
    },
    onSuccess: () => {
      // A etapa "Traga sua biblioteca" vem logo depois: a conta já está pronta, mas a tela fica.
      // O cache da conta só é invalidado ao sair dela (senão o redirecionamento a pularia).
      onCompleted();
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
      <p className="text-sm text-muted">Passo {step} de 4</p>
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
      ) : step === 2 ? (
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
            "Amigos" vale para quem você aceitar como amigo, na tela Amigos.
          </p>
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
              onClick={() => {
                setStep(3);
              }}
            >
              Continuar
            </Button>
          </div>
        </>
      ) : (
        <>
          <h1 className="mt-1 font-display text-2xl">Seu feed</h1>
          <p className="mt-1 text-muted">{FEED_EXPLANATION}</p>
          <div className="mt-6">
            <FeedTypesChoice value={feedTypes} onChange={setFeedTypes} />
          </div>
          <div className="mt-4">
            <FormError message={mutation.isError ? accountErrorMessage(mutation.error) : null} />
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="ghost"
              onClick={() => {
                setStep(2);
              }}
            >
              Voltar
            </Button>
            <Button
              loading={mutation.isPending}
              onClick={() => {
                mutation.mutate();
              }}
            >
              Confirmar e continuar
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userId = useCurrentUserId();
  const [libraryStep, setLibraryStep] = useState(false);

  if (account.isPending) {
    return <Spinner label="Carregando sua conta" />;
  }
  if (account.isError) {
    return <FormError message={accountErrorMessage(account.error)} />;
  }
  if (libraryStep) {
    return (
      <OnboardingLibraryStep
        onFinish={() => {
          void queryClient
            .invalidateQueries({ queryKey: accountKeys.account(userId) })
            .then(() => navigate('/', { replace: true }));
        }}
      />
    );
  }
  if (account.data.settings.onboardingCompletedAt) {
    return <Navigate to="/" replace />;
  }
  return (
    <OnboardingForm
      account={account.data}
      onCompleted={() => {
        setLibraryStep(true);
      }}
    />
  );
}
