import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router';

import { requestPasswordReset } from '../../../application/auth/auth-use-cases';
import {
  passwordResetRequestSchema,
  type PasswordResetRequestValues,
} from '../../../domain/auth/schemas';
import { useZodForm } from '../../../shared/forms';
import { Button } from '../../../shared/ui/Button';
import { TextField } from '../../../shared/ui/Field';
import { useDependencies } from '../../core/dependencies-context';
import { AuthCard } from '../components/AuthCard';
import { FormError } from '../../../shared/ui/FormError';
import { authErrorMessage } from '../messages';

export function ForgotPasswordPage() {
  const { auth } = useDependencies();
  const form = useZodForm<PasswordResetRequestValues>(passwordResetRequestSchema, { email: '' });
  const mutation = useMutation({
    mutationFn: (values: PasswordResetRequestValues) =>
      requestPasswordReset(auth, values, window.location.origin),
  });

  const backLink = (
    <Link to="/entrar" className="text-accent underline-offset-4 hover:underline">
      Voltar para entrar
    </Link>
  );

  if (mutation.isSuccess) {
    return (
      <AuthCard title="Verifique seu e-mail" footer={backLink}>
        <p className="text-muted">
          Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. O link
          vale por uma hora.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Recuperar senha"
      subtitle="Informe o e-mail da sua conta e enviaremos um link."
      footer={backLink}
    >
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
          label="E-mail"
          type="email"
          name="email"
          autoComplete="email"
          value={form.values.email}
          error={form.errors.email}
          onChange={(event) => {
            form.setField('email', event.target.value);
          }}
        />
        <Button type="submit" loading={mutation.isPending} className="w-full">
          Enviar link
        </Button>
      </form>
    </AuthCard>
  );
}
