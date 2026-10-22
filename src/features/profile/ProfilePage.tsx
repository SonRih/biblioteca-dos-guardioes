import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { Link } from 'react-router';

import { changeAvatar, updateProfile } from '../../application/account/account-use-cases';
import { profileEditSchema, type ProfileEditValues } from '../../domain/account/schemas';
import { AVATAR_MIME_TYPES, type Account } from '../../domain/account/types';
import { useZodForm } from '../../shared/forms';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { Field, TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { Skeleton } from '../../shared/ui/Skeleton';
import { Textarea } from '../../shared/ui/Textarea';
import { useToast } from '../../shared/ui/toast-context';
import { accountKeys, useAccount, useCurrentUserId } from '../account/account-queries';
import { Avatar } from '../account/components/Avatar';
import { UsernameField } from '../account/components/UsernameField';
import { accountErrorMessage, usernameServerError } from '../account/messages';
import { useDependencies } from '../core/dependencies-context';
import { LevelSummary } from '../progress/components';
import { RewardsSection } from '../progress/RewardsSection';
import { useXpProgress } from '../progress/use-progress';
import { PublicVisibilityPanel } from './PublicVisibilityPanel';

const BIO_MAX = 500;

function AvatarSection({ account }: { account: Account }) {
  const deps = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const { profile } = account;

  const refresh = () => queryClient.invalidateQueries({ queryKey: accountKeys.account(userId) });

  const upload = useMutation({
    mutationFn: (file: File) =>
      changeAvatar(deps.account, profile, file, (image) => deps.media.cropAvatar(image)),
    onSuccess: async () => {
      await refresh();
      toast.show({ tone: 'success', title: 'Foto atualizada.' });
    },
  });
  const remove = useMutation({
    mutationFn: () => deps.account.removeAvatar(profile.id, profile.avatarPath ?? ''),
    onSuccess: async () => {
      await refresh();
      toast.show({ tone: 'success', title: 'Foto removida.' });
    },
  });
  const error = upload.error ?? remove.error;

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <Avatar
        displayName={profile.displayName}
        path={profile.avatarPath}
        size="lg"
        border={profile.border}
      />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={upload.isPending}
            onClick={() => input.current?.click()}
          >
            {profile.avatarPath ? 'Trocar foto' : 'Enviar foto'}
          </Button>
          {profile.avatarPath && (
            <Button
              variant="ghost"
              size="sm"
              loading={remove.isPending}
              onClick={() => {
                remove.mutate();
              }}
            >
              Remover foto
            </Button>
          )}
        </div>
        <p className="text-xs text-muted">
          JPEG, PNG ou WebP. A foto é recortada em quadrado, a partir do centro.
        </p>
        <input
          ref={input}
          type="file"
          accept={AVATAR_MIME_TYPES.join(',')}
          className="sr-only"
          aria-label="Escolher foto de perfil"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) {
              upload.mutate(file);
            }
          }}
        />
        <FormError message={error ? accountErrorMessage(error) : null} />
      </div>
    </div>
  );
}

function ProfileForm({ account }: { account: Account }) {
  const deps = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { profile } = account;
  const form = useZodForm<ProfileEditValues>(profileEditSchema, {
    username: profile.username,
    displayName: profile.displayName,
    bio: profile.bio ?? '',
  });

  const mutation = useMutation({
    mutationFn: (values: ProfileEditValues) => updateProfile(deps.account, profile, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: accountKeys.account(userId) });
      toast.show({ tone: 'success', title: 'Perfil salvo.' });
    },
  });
  const usernameError = form.errors.username ?? usernameServerError(mutation.error);

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (form.validate()) {
          mutation.mutate(form.values);
        }
      }}
    >
      <FormError
        message={
          mutation.isError && !usernameServerError(mutation.error)
            ? accountErrorMessage(mutation.error)
            : null
        }
      />
      <TextField
        label="Nome de exibição"
        name="displayName"
        value={form.values.displayName}
        error={form.errors.displayName}
        onChange={(event) => {
          form.setField('displayName', event.target.value);
        }}
      />
      <UsernameField
        value={form.values.username}
        error={usernameError}
        onChange={(value) => {
          form.setField('username', value);
        }}
      />
      <Field
        label="Bio"
        hint={`${String(form.values.bio.length)}/${String(BIO_MAX)} caracteres. Texto simples; quem vê depende da visibilidade do seu perfil.`}
        error={form.errors.bio}
      >
        {(control) => (
          <Textarea
            {...control}
            name="bio"
            maxLength={BIO_MAX}
            value={form.values.bio}
            onChange={(event) => {
              form.setField('bio', event.target.value);
            }}
          />
        )}
      </Field>
      <Button type="submit" loading={mutation.isPending} className="self-end">
        Salvar perfil
      </Button>
    </form>
  );
}

/** Nível e barra no perfil do dono, com o caminho para o histórico. */
function ProgressCard() {
  const progress = useXpProgress();
  if (!progress.data) {
    return null;
  }
  return (
    <Card aria-labelledby="titulo-progresso" role="region">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 id="titulo-progresso" className="font-display text-xl">
          Seu progresso
        </h2>
        <div className="flex gap-4">
          <Link to="/medalhas" className="text-sm text-accent hover:underline">
            Medalhas
          </Link>
          <Link to="/progresso" className="text-sm text-accent hover:underline">
            Ver histórico de XP
          </Link>
        </div>
      </div>
      <LevelSummary progress={progress.data} />
    </Card>
  );
}

export function ProfilePage() {
  const account = useAccount();

  return (
    <section aria-labelledby="titulo-perfil" className="flex flex-col gap-6">
      <h1 id="titulo-perfil" className="font-display text-3xl">
        Perfil
      </h1>
      {account.isPending && (
        <Card aria-busy="true">
          <p className="sr-only">Carregando seu perfil</p>
          <div className="flex items-center gap-4">
            <Skeleton className="size-24 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
        </Card>
      )}
      {account.isError && <FormError message={accountErrorMessage(account.error)} />}
      {account.data && (
        <>
          <Card>
            <div className="mb-6">
              <p className="font-display text-2xl">{account.data.profile.displayName}</p>
              <p className="text-muted">@{account.data.profile.username}</p>
              {account.data.profile.title && (
                <p className="mt-1 text-sm text-accent">{account.data.profile.title}</p>
              )}
            </div>
            <AvatarSection account={account.data} />
          </Card>
          <ProgressCard />
          <RewardsSection />
          <PublicVisibilityPanel
            username={account.data.profile.username}
            profileVisibility={account.data.settings.profileVisibility}
          />
          <Card>
            <h2 className="mb-4 font-display text-xl">Editar perfil</h2>
            <ProfileForm key={account.data.profile.username} account={account.data} />
          </Card>
        </>
      )}
    </section>
  );
}
