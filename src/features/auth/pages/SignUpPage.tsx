import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router';

import { signUp } from '../../../application/auth/auth-use-cases';
import { signUpSchema, type SignUpValues } from '../../../domain/auth/schemas';
import { useZodForm } from '../../../shared/forms';
import { Button } from '../../../shared/ui/Button';
import { TextField } from '../../../shared/ui/Field';
import { useDependencies } from '../../core/dependencies-context';
import { AuthCard } from '../components/AuthCard';
import { FormError } from '../../../shared/ui/FormError';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { authErrorMessage } from '../messages';

const INITIAL: SignUpValues = {
  username: '',
  displayName: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export function SignUpPage() {
  const { auth } = useDependencies();
  const form = useZodForm<SignUpValues>(signUpSchema, INITIAL);
  const mutation = useMutation({
    mutationFn: (values: SignUpValues) => signUp(auth, values, window.location.origin),
  });

  // Mesma resposta exista ou não a conta com esse e-mail (sem enumeração).
  if (mutation.isSuccess && mutation.data.needsEmailConfirmation) {
    return (
      <AuthCard title="Confira seu e-mail">
        <p className="text-muted">
          Se o endereço <strong className="text-text">{form.values.email.trim()}</strong> puder ser
          usado, você vai receber um link para confirmar a conta. Depois é só entrar.
        </p>
        <Link
          to="/entrar"
          className="mt-6 inline-block text-accent underline-offset-4 hover:underline"
        >
          Voltar para entrar
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Criar conta"
      subtitle="Comece sua biblioteca pessoal de jogos."
      footer={
        <p>
          Já tem conta?{' '}
          <Link to="/entrar" className="text-accent underline-offset-4 hover:underline">
            Entrar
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
          label="Nome de usuário"
          name="username"
          autoComplete="username"
          hint="3 a 30 caracteres: letras minúsculas, números e _. Dá para trocar depois."
          value={form.values.username}
          error={form.errors.username}
          onChange={(event) => {
            form.setField('username', event.target.value);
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
          autoComplete="new-password"
          hint="Pelo menos 8 caracteres, com letras e números."
          value={form.values.password}
          error={form.errors.password}
          onChange={(event) => {
            form.setField('password', event.target.value);
          }}
        />
        <TextField
          label="Confirme a senha"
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
          Criar conta
        </Button>
      </form>
      <div className="mt-4">
        <GoogleSignInButton />
      </div>
    </AuthCard>
  );
}
