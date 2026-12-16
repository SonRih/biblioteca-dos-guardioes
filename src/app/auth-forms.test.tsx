import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { AuthFailure } from '../domain/auth/types';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { renderApp } from './test-utils';

function deferred() {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('Entrar', () => {
  it('valida os campos antes de chamar o servidor', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/entrar', createFakeDependencies(auth));
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Entrar' }));

    expect(screen.getByText('Informe seu e-mail.')).toBeInTheDocument();
    expect(screen.getByText('Informe sua senha.')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription('Informe seu e-mail.');
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('mostra erro genérico de credenciais, sem revelar se o e-mail existe', async () => {
    const { auth } = createFakeAuth(null);
    auth.signInWithPassword.mockRejectedValueOnce(new AuthFailure('invalid_credentials'));
    renderApp('/entrar', createFakeDependencies(auth));
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('E-mail'), '  alice@teste.local ');
    await user.type(screen.getByLabelText('Senha'), 'errada123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
    expect(auth.signInWithPassword).toHaveBeenCalledWith('alice@teste.local', 'errada123');
  });

  it('bloqueia o botão enquanto envia', async () => {
    const { auth } = createFakeAuth(null);
    const pending = deferred();
    auth.signInWithPassword.mockReturnValueOnce(pending.promise);
    renderApp('/entrar', createFakeDependencies(auth));
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('E-mail'), 'alice@teste.local');
    await user.type(screen.getByLabelText('Senha'), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    const button = screen.getByRole('button', { name: 'Entrar' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    pending.resolve();
  });

  it('mostra o botão do Google só quando o provedor está configurado', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/entrar', createFakeDependencies(auth, { googleAuth: true }));
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Continuar com Google' }));

    expect(auth.signInWithGoogle).toHaveBeenCalledWith(`${window.location.origin}/auth/callback`);
  });

  it('esconde o botão do Google sem configuração', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/entrar', createFakeDependencies(auth));

    await screen.findByRole('heading', { name: 'Entrar' });
    expect(screen.queryByRole('button', { name: 'Continuar com Google' })).not.toBeInTheDocument();
  });
});

describe('Criar conta', () => {
  async function fill(values: Record<string, string>) {
    const user = userEvent.setup();
    for (const [label, value] of Object.entries(values)) {
      await user.type(await screen.findByLabelText(label), value);
    }
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
  }

  it('valida username, senha e confirmação', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/cadastrar', createFakeDependencies(auth));

    await fill({
      'Nome de usuário': 'a b',
      'Nome de exibição': 'Alice',
      'E-mail': 'alice@teste.local',
      Senha: 'somenteletras',
      'Confirme a senha': 'outra',
    });

    expect(screen.getByText('Use só letras minúsculas, números e _.')).toBeInTheDocument();
    expect(screen.getByText('Use pelo menos um número.')).toBeInTheDocument();
    expect(screen.getByText('As senhas não conferem.')).toBeInTheDocument();
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it('envia username e nome na metadata e pede confirmação do e-mail', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/cadastrar', createFakeDependencies(auth));

    await fill({
      'Nome de usuário': 'Alice_01',
      'Nome de exibição': ' Alice ',
      'E-mail': 'alice@teste.local',
      Senha: 'senha1234',
      'Confirme a senha': 'senha1234',
    });

    expect(await screen.findByRole('heading', { name: 'Confira seu e-mail' })).toBeInTheDocument();
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'alice@teste.local',
      password: 'senha1234',
      username: 'alice_01',
      displayName: 'Alice',
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    });
  });

  it('mostra erro do servidor', async () => {
    const { auth } = createFakeAuth(null);
    auth.signUp.mockRejectedValueOnce(new AuthFailure('rate_limited'));
    renderApp('/cadastrar', createFakeDependencies(auth));

    await fill({
      'Nome de usuário': 'alice',
      'Nome de exibição': 'Alice',
      'E-mail': 'alice@teste.local',
      Senha: 'senha1234',
      'Confirme a senha': 'senha1234',
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas');
  });
});

describe('Recuperar e redefinir senha', () => {
  it('responde igual exista ou não a conta', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/recuperar-senha', createFakeDependencies(auth));
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('E-mail'), 'qualquer@teste.local');
    await user.click(screen.getByRole('button', { name: 'Enviar link' }));

    expect(
      await screen.findByRole('heading', { name: 'Verifique seu e-mail' }),
    ).toBeInTheDocument();
    expect(auth.requestPasswordReset).toHaveBeenCalledWith(
      'qualquer@teste.local',
      `${window.location.origin}/redefinir-senha`,
    );
  });

  it('sem sessão de recuperação, o link é inválido', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/redefinir-senha', createFakeDependencies(auth));

    expect(
      await screen.findByRole('heading', { name: 'Link inválido ou expirado' }),
    ).toBeInTheDocument();
  });

  it('com sessão de recuperação, troca a senha e entra', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { router } = renderApp('/redefinir-senha', createFakeDependencies(auth));
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Nova senha'), 'novaSenha1');
    await user.type(screen.getByLabelText('Confirme a nova senha'), 'novaSenha1');
    await user.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    expect(await screen.findByText('Senha atualizada.')).toBeInTheDocument();
    expect(auth.updatePassword).toHaveBeenCalledWith('novaSenha1');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });

  it('mostra erro quando a senha é igual à anterior', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    auth.updatePassword.mockRejectedValueOnce(new AuthFailure('same_password'));
    renderApp('/redefinir-senha', createFakeDependencies(auth));
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Nova senha'), 'novaSenha1');
    await user.type(screen.getByLabelText('Confirme a nova senha'), 'novaSenha1');
    await user.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('diferente da atual');
  });
});

describe('Retorno do link (/auth/callback)', () => {
  it('com erro, explica o mesmo navegador e que basta entrar se o e-mail já foi confirmado', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/auth/callback?error=access_denied', createFakeDependencies(auth));

    expect(await screen.findByRole('heading', { name: 'Não foi possível entrar' })).toBeVisible();
    expect(screen.getByText(/mesmo navegador em que você se cadastrou/)).toBeVisible();
    expect(screen.getByText(/já foi confirmado, basta entrar com e-mail e senha/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ir para entrar' })).toHaveAttribute('href', '/entrar');
  });
});
