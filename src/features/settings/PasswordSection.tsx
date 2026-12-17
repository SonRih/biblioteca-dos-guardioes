import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import {
  passwordChangeSchema,
  passwordUpdateSchema,
  type PasswordChangeValues,
} from '../../domain/auth/schemas';
import { isAuthFailure } from '../../domain/auth/types';
import { useZodForm } from '../../shared/forms';
import { Button } from '../../shared/ui/Button';
import { TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { useToast } from '../../shared/ui/toast-context';
import { useSessionState } from '../auth/session-context';
import { authErrorMessage } from '../auth/messages';
import { useDependencies } from '../core/dependencies-context';
import { SettingsSection } from './SettingsSection';

/** Na troca, "credenciais inválidas" quer dizer só uma coisa: a senha atual está errada. */
function changeErrorMessage(error: unknown): string {
  if (isAuthFailure(error) && error.code === 'invalid_credentials') {
    return 'A senha atual está incorreta.';
  }
  return authErrorMessage(error);
}

/**
 * Trocar senha (Fase 13A): pede a **senha atual**, a nova e a confirmação. O Auth confere a
 * atual no servidor (login) e, com "Require current password when updating" ligado no
 * painel, confere de novo na atualização. Conta criada só com Google não tem senha atual:
 * ali o formulário vira "Criar uma senha", confirmada por um código enviado ao e-mail
 * (reautenticação do Auth).
 */
export function PasswordSection() {
  const session = useSessionState();
  const hasPassword =
    session.status === 'authenticated' ? session.session.providers.includes('email') : true;
  return hasPassword ? <ChangePassword /> : <CreatePassword />;
}

function ChangePassword() {
  const { auth } = useDependencies();
  const toast = useToast();
  const form = useZodForm<PasswordChangeValues>(passwordChangeSchema, {
    currentPassword: '',
    password: '',
    confirmPassword: '',
  });

  const mutation = useMutation({
    mutationFn: () => {
      const { currentPassword, password } = passwordChangeSchema.parse(form.values);
      return auth.changePassword(currentPassword, password);
    },
    onSuccess: () => {
      form.setField('currentPassword', '');
      form.setField('password', '');
      form.setField('confirmPassword', '');
      toast.show({ tone: 'success', title: 'Senha alterada.' });
    },
  });

  return (
    <SettingsSection
      title="Trocar senha"
      description="Digite a senha atual e escolha a nova: pelo menos 8 caracteres, com letras e números."
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (form.validate()) {
            mutation.mutate();
          }
        }}
      >
        <FormError message={mutation.isError ? changeErrorMessage(mutation.error) : null} />
        <TextField
          label="Senha atual"
          type="password"
          name="currentPassword"
          autoComplete="current-password"
          value={form.values.currentPassword}
          error={form.errors.currentPassword}
          onChange={(event) => {
            form.setField('currentPassword', event.target.value);
          }}
        />
        <TextField
          label="Nova senha"
          type="password"
          name="password"
          autoComplete="new-password"
          value={form.values.password}
          error={form.errors.password}
          onChange={(event) => {
            form.setField('password', event.target.value);
          }}
        />
        <TextField
          label="Confirme a nova senha"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          value={form.values.confirmPassword}
          error={form.errors.confirmPassword}
          onChange={(event) => {
            form.setField('confirmPassword', event.target.value);
          }}
        />
        <Button type="submit" loading={mutation.isPending} className="self-end">
          Trocar senha
        </Button>
      </form>
    </SettingsSection>
  );
}

function CreatePassword() {
  const { auth } = useDependencies();
  const toast = useToast();
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const form = useZodForm(passwordUpdateSchema, { password: '', confirmPassword: '' });

  const mutation = useMutation({
    mutationFn: async () => {
      const { password } = passwordUpdateSchema.parse(form.values);
      if (!codeSent) {
        await auth.requestReauthentication();
        setCodeSent(true);
        return 'code-sent' as const;
      }
      await auth.updatePassword(password, code.trim());
      return 'created' as const;
    },
    onSuccess: (result) => {
      if (result === 'created') {
        setCodeSent(false);
        setCode('');
        form.setField('password', '');
        form.setField('confirmPassword', '');
        toast.show({ tone: 'success', title: 'Senha criada.' });
      }
    },
  });

  return (
    <SettingsSection
      title="Criar uma senha"
      description="Sua conta entra pelo Google e ainda não tem senha. Crie uma para também entrar com e-mail e senha: pelo menos 8 caracteres, com letras e números."
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (form.validate()) {
            mutation.mutate();
          }
        }}
      >
        <FormError message={mutation.isError ? authErrorMessage(mutation.error) : null} />
        <TextField
          label="Nova senha"
          type="password"
          name="password"
          autoComplete="new-password"
          value={form.values.password}
          error={form.errors.password}
          onChange={(event) => {
            form.setField('password', event.target.value);
          }}
        />
        <TextField
          label="Confirme a nova senha"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          value={form.values.confirmPassword}
          error={form.errors.confirmPassword}
          onChange={(event) => {
            form.setField('confirmPassword', event.target.value);
          }}
        />
        {codeSent && (
          <TextField
            label="Código de verificação"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            hint="Por segurança, enviamos um código ao seu e-mail. Digite-o para criar a senha."
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
        )}
        <Button type="submit" loading={mutation.isPending} className="self-end">
          {codeSent ? 'Confirmar e criar senha' : 'Enviar código e criar senha'}
        </Button>
      </form>
    </SettingsSection>
  );
}
