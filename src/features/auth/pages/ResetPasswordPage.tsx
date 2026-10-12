import { useMutation } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';

import { updatePassword } from '../../../application/auth/auth-use-cases';
import { passwordUpdateSchema, type PasswordUpdateValues } from '../../../domain/auth/schemas';
import { useZodForm } from '../../../shared/forms';
import { Button } from '../../../shared/ui/Button';
import { TextField } from '../../../shared/ui/Field';
import { Spinner } from '../../../shared/ui/Spinner';
import { useToast } from '../../../shared/ui/toast-context';
import { useDependencies } from '../../core/dependencies-context';
import { AuthCard } from '../components/AuthCard';
import { FormError } from '../../../shared/ui/FormError';
import { authErrorMessage } from '../messages';
import { useSessionState } from '../session-context';

/**
 * Destino do link de recuperação. O link (PKCE) é trocado por uma sessão de
 * recuperação; sem ela, o link é inválido ou expirou.
 */
export function ResetPasswordPage() {
  const { auth } = useDependencies();
  const session = useSessionState();
  const navigate = useNavigate();
  const toast = useToast();
  const form = useZodForm<PasswordUpdateValues>(passwordUpdateSchema, {
    password: '',
    confirmPassword: '',
  });
  const mutation = useMutation({
    mutationFn: (values: PasswordUpdateValues) => updatePassword(auth, values),
    onSuccess: () => {
      toast.show({ tone: 'success', title: 'Senha atualizada.' });
      void navigate('/', { replace: true });
    },
  });

  if (session.status === 'loading') {
    return (
      <AuthCard title="Nova senha">
        <Spinner label="Validando o link" />
      </AuthCard>
    );
  }

  if (session.status === 'anonymous') {
    return (
      <AuthCard title="Link inválido ou expirado">
        <p className="text-muted">Peça um novo link para criar sua senha.</p>
        <Link
          to="/recuperar-senha"
          className="mt-6 inline-block text-accent underline-offset-4 hover:underline"
        >
          Pedir novo link
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Nova senha" subtitle="Escolha uma senha nova para sua conta.">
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
        <FormError message={mutation.isError ? authErrorMessage(mutation.error) : null} />
        <TextField
          label="Nova senha"
          type="password"
          name="password"
          autoComplete="new-password"
          hint="Pelo menos 8 caracteres, com letras e números."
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
        <Button type="submit" loading={mutation.isPending} className="w-full">
          Salvar nova senha
        </Button>
      </form>
    </AuthCard>
  );
}
