import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router';

import { signIn } from '../../../application/auth/auth-use-cases';
import { signInSchema, type SignInValues } from '../../../domain/auth/schemas';
import { useZodForm } from '../../../shared/forms';
import { Button } from '../../../shared/ui/Button';
import { TextField } from '../../../shared/ui/Field';
import { useDependencies } from '../../core/dependencies-context';
import { AuthCard } from '../components/AuthCard';
import { FormError } from '../../../shared/ui/FormError';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { authErrorMessage } from '../messages';

export function SignInPage() {
  const { auth } = useDependencies();
  const form = useZodForm<SignInValues>(signInSchema, { email: '', password: '' });
  // Ao entrar, a sessão muda e RedirectIfAuthenticated leva ao destino.
  const mutation = useMutation({ mutationFn: (values: SignInValues) => signIn(auth, values) });

  return (
    <AuthCard
      title="Entrar"
      subtitle="Sua biblioteca está esperando."
      footer={
        <p>
          Ainda não tem conta?{' '}
          <Link to="/cadastrar" className="text-accent underline-offset-4 hover:underline">
            Criar conta
          </Link>
        </p>
      }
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
        <TextField
          label="Senha"
          type="password"
          name="password"
          autoComplete="current-password"
          value={form.values.password}
          error={form.errors.password}
          onChange={(event) => {
            form.setField('password', event.target.value);
          }}
        />
        <div className="-mt-1 text-right text-sm">
          <Link
            to="/recuperar-senha"
            className="text-muted underline-offset-4 hover:text-text hover:underline"
          >
            Esqueci minha senha
          </Link>
        </div>
        <Button type="submit" loading={mutation.isPending} className="w-full">
          Entrar
        </Button>
      </form>
      <div className="mt-4">
        <GoogleSignInButton />
      </div>
    </AuthCard>
  );
}
