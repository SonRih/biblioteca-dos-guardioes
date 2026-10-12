import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { passwordUpdateSchema, type PasswordUpdateValues } from '../../domain/auth/schemas';
import { isAuthFailure } from '../../domain/auth/types';
import { useZodForm } from '../../shared/forms';
import { Button } from '../../shared/ui/Button';
import { TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { useToast } from '../../shared/ui/toast-context';
import { authErrorMessage } from '../auth/messages';
import { useDependencies } from '../core/dependencies-context';
import { SettingsSection } from './SettingsSection';

/**
 * Troca de senha com `secure_password_change`: se o login não é recente, o
 * Auth pede reautenticação; enviamos um código ao e-mail e repetimos com ele.
 */
export function PasswordSection() {
  const { auth } = useDependencies();
  const toast = useToast();
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const form = useZodForm<PasswordUpdateValues>(passwordUpdateSchema, {
    password: '',
    confirmPassword: '',
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const { password } = passwordUpdateSchema.parse(form.values);
      try {
        await auth.updatePassword(password, needsCode ? code.trim() : undefined);
      } catch (error) {
        if (!needsCode && isAuthFailure(error) && error.code === 'reauthentication_needed') {
          await auth.requestReauthentication();
          setNeedsCode(true);
          return 'code-sent' as const;
        }
        throw error;
      }
      return 'updated' as const;
    },
    onSuccess: (result) => {
      if (result === 'updated') {
        setNeedsCode(false);
        setCode('');
        form.setField('password', '');
        form.setField('confirmPassword', '');
        toast.show({ tone: 'success', title: 'Senha alterada.' });
      }
    },
  });

  return (
    <SettingsSection title="Senha" description="Pelo menos 8 caracteres, com letras e números.">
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
        {needsCode && (
          <TextField
            label="Código de verificação"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            hint="Por segurança, enviamos um código ao seu e-mail. Digite-o para confirmar a troca."
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
        )}
        <Button type="submit" loading={mutation.isPending} className="self-end">
          {needsCode ? 'Confirmar troca' : 'Trocar senha'}
        </Button>
      </form>
    </SettingsSection>
  );
}
