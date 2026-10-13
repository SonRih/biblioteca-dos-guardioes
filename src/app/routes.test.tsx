import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { renderApp } from './test-utils';

describe('guard de rota', () => {
  it('sem sessão, leva ao login guardando o destino', async () => {
    const { auth } = createFakeAuth(null);
    const { router } = renderApp('/biblioteca', createFakeDependencies(auth));

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/entrar');
    expect(router.state.location.search).toBe('?redirect=%2Fbiblioteca');
  });

  it('enquanto a sessão carrega, mostra o carregamento e não redireciona', async () => {
    const { auth } = createFakeAuth(null);
    auth.getSession.mockReturnValue(new Promise(() => undefined));
    const { router } = renderApp('/biblioteca', createFakeDependencies(auth));

    // Páginas carregam sob demanda (code splitting): espera o guard aparecer.
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Carregando sua sessão');
    });
    expect(router.state.location.pathname).toBe('/biblioteca');
  });

  it('com sessão, mostra o shell com as áreas', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    renderApp('/biblioteca', createFakeDependencies(auth));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Biblioteca' }),
    ).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Áreas' });
    for (const label of ['Início', 'Biblioteca', 'Estatísticas', 'Perfil', 'Configurações']) {
      expect(nav).toHaveTextContent(label);
    }
    expect(screen.getByRole('link', { name: 'Biblioteca' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('depois de entrar, segue para o destino guardado', async () => {
    const { auth } = createFakeAuth(null);
    const { router } = renderApp('/entrar?redirect=%2Festatisticas', createFakeDependencies(auth));
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('E-mail'), 'alice@teste.local');
    await user.type(screen.getByLabelText('Senha'), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Estatísticas' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/estatisticas');
  });

  it('ignora destino externo (sem redirecionamento aberto)', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { router } = renderApp(
      '/entrar?redirect=https%3A%2F%2Fmalicioso.example',
      createFakeDependencies(auth),
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });

  it('sair de uma área leva ao login', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { router } = renderApp('/biblioteca', createFakeDependencies(auth));
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sair' }));

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/entrar');
    expect(auth.signOut).toHaveBeenCalledOnce();
  });

  it('sair estando no início mostra a landing', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { router } = renderApp('/', createFakeDependencies(auth));
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sair' }));

    expect(await screen.findAllByRole('link', { name: 'Criar minha conta' })).not.toHaveLength(0);
    expect(router.state.location.pathname).toBe('/');
  });

  it('rota desconhecida mostra página não encontrada', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/nao-existe', createFakeDependencies(auth));

    expect(await screen.findByText('Página não encontrada')).toBeInTheDocument();
  });
});
