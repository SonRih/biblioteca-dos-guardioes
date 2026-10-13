import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { RouteErrorPage } from '../features/landing/ErrorPages';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { AppProviders } from './AppProviders';
import { renderApp } from './test-utils';

describe('landing', () => {
  it('visitante em / vê a landing com chamadas para criar conta e entrar', async () => {
    const { auth } = createFakeAuth(null);
    const { router } = renderApp('/', createFakeDependencies(auth));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Sua jornada nos jogos, guardada e contada por você.',
      }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getAllByRole('link', { name: 'Criar minha conta' })[0]).toHaveAttribute(
      'href',
      '/cadastrar',
    );
    expect(screen.getByRole('link', { name: 'Já tenho conta' })).toHaveAttribute('href', '/entrar');
  });

  it('tem landmarks, títulos em ordem e marca o que ainda não existe como "em breve"', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/', createFakeDependencies(auth));

    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const name of ['O que é', 'Como funciona', 'Destaques']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
    const highlights = screen.getByRole('region', { name: 'Destaques' });
    const stats = within(highlights).getByRole('heading', { name: /Estatísticas da jornada/ });
    expect(stats).toHaveTextContent('em breve');
    const privacy = within(highlights).getByRole('heading', { name: 'Privacidade por padrão' });
    expect(privacy).not.toHaveTextContent('em breve');
  });

  it('logado em / vê o Início do app, não a landing', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    renderApp('/', createFakeDependencies(auth));

    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
    expect(screen.queryByText('Sua jornada nos jogos, guardada e contada por você.')).toBeNull();
  });

  it('visitante em outra rota da área logada continua indo para o login', async () => {
    const { auth } = createFakeAuth(null);
    const { router } = renderApp('/perfil', createFakeDependencies(auth));

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/entrar');
  });
});

describe('páginas legais', () => {
  it.each([
    ['/termos', 'Termos de uso'],
    ['/privacidade', 'Política de privacidade'],
  ])('%s é pública e está marcada como rascunho', async (path, title) => {
    const { auth } = createFakeAuth(null);
    renderApp(path, createFakeDependencies(auth));

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('RASCUNHO');
  });

  it('a política cobre exportação, lixeira de 30 dias e exclusão (ADR-019)', async () => {
    const { auth } = createFakeAuth(null);
    renderApp('/privacidade', createFakeDependencies(auth));

    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText(/Exportar:/).closest('li')).toHaveTextContent('JSON');
    expect(screen.getByText(/Lixeira:/).closest('li')).toHaveTextContent('30 dias');
    expect(screen.getByText(/Excluir a conta:/).closest('li')).toHaveTextContent('imagens');
  });
});

describe('erros', () => {
  it('erro de rota mostra mensagem genérica, sem detalhes técnicos', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Boom(): never {
      throw new Error('detalhe interno secreto');
    }
    const router = createMemoryRouter(
      [{ errorElement: <RouteErrorPage />, children: [{ path: '/', element: <Boom /> }] }],
      { initialEntries: ['/'] },
    );
    const { auth } = createFakeAuth(null);
    render(
      <AppProviders dependencies={createFakeDependencies(auth)}>
        <RouterProvider router={router} />
      </AppProviders>,
    );

    expect(await screen.findByRole('heading', { name: 'Algo deu errado' })).toBeInTheDocument();
    expect(screen.queryByText(/detalhe interno/)).toBeNull();
    consoleError.mockRestore();
  });
});
