import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { AccountFailure } from '../domain/account/types';
import { createFakeAccount, makeAccount } from '../features/testing/fake-account';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeFeed } from '../features/testing/fake-feed';
import { createFakeIntegrations, reviewEntry } from '../features/testing/fake-integrations';
import { renderApp } from './test-utils';

function setup(
  onboarded = false,
  integrationsOptions: Parameters<typeof createFakeIntegrations>[0] = {},
) {
  const { auth } = createFakeAuth(SESSION_A);
  const base = makeAccount({ onboarded });
  const fake = createFakeAccount({
    ...base,
    profile: { ...base.profile, username: 'guardiao_1a2b3c4d', displayName: 'Guardião' },
  });
  fake.account.isUsernameAvailable.mockImplementation((username: string) =>
    Promise.resolve(username === 'admin' ? 'reserved' : 'available'),
  );
  const feed = createFakeFeed({ confirmed: false });
  const integrations = createFakeIntegrations(integrationsOptions);
  const view = renderApp(
    '/',
    createFakeDependencies(
      auth,
      {},
      { account: fake.account, feed: feed.feed, integrations: integrations.integrations },
    ),
  );
  return { ...view, fake, feed: feed.feed, integrations };
}

function group(name: string) {
  return screen.getByRole('radiogroup', { name });
}

describe('onboarding', () => {
  it('primeiro login leva ao onboarding, sem trazer o placeholder do cadastro', async () => {
    const { router } = setup();

    expect(
      await screen.findByRole('heading', { name: 'Boas-vindas à sua biblioteca' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/boas-vindas');
    expect(screen.getByLabelText('Nome de usuário')).toHaveValue('');
    expect(screen.getByLabelText('Nome de exibição')).toHaveValue('');
    expect(screen.getByLabelText('Fuso horário')).not.toHaveValue('');
  });

  it('valida identidade e avisa username reservado pela regra do banco', async () => {
    const { fake } = setup();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Informe como quer ser chamado.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nome de usuário'), 'admin');
    expect(
      await screen.findByText('Esse nome de usuário é reservado. Escolha outro.'),
    ).toBeInTheDocument();
    expect(fake.account.isUsernameAvailable).toHaveBeenCalledWith('admin');
  });

  it('pré-seleciona Amigos, só grava ao confirmar e então entra', async () => {
    const { fake, feed, router } = setup();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Nome de usuário'), 'Alice_RPG');
    await user.type(screen.getByLabelText('Nome de exibição'), 'Alice');
    await user.selectOptions(screen.getByLabelText('Fuso horário'), 'Europe/Lisbon');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByRole('heading', { name: 'Quem pode ver o quê' })).toBeInTheDocument();
    for (const name of ['Sua biblioteca', 'Jogos novos', 'Conclusões', 'Medalhas']) {
      expect(within(group(name)).getByRole('radio', { name: 'Amigos' })).toBeChecked();
    }
    for (const name of ['Momentos', 'Capturas', 'Estatísticas', 'Perfil']) {
      expect(within(group(name)).getByRole('radio', { name: 'Só eu' })).toBeChecked();
    }
    expect(fake.account.completeOnboarding).not.toHaveBeenCalled();

    await user.click(within(group('Capturas')).getByRole('radio', { name: 'Público' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByRole('heading', { name: 'Seu feed' })).toBeInTheDocument();
    expect(fake.account.completeOnboarding).not.toHaveBeenCalled();
    await user.click(screen.getByRole('checkbox', { name: /Momentos/ }));
    await user.click(screen.getByRole('button', { name: 'Confirmar e continuar' }));

    // Passo 4 (opcional): trazer a biblioteca. Aqui, pular.
    expect(
      await screen.findByRole('heading', { name: 'Traga sua biblioteca' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pular por agora' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
    expect(fake.account.completeOnboarding).toHaveBeenCalledWith({
      username: 'alice_rpg',
      displayName: 'Alice',
      timezone: 'Europe/Lisbon',
      visibility: {
        profileVisibility: 'PRIVATE',
        libraryVisibility: 'FRIENDS',
        defaultGameVisibility: 'FRIENDS',
        defaultCompletionVisibility: 'FRIENDS',
        defaultMomentVisibility: 'PRIVATE',
        defaultCaptureVisibility: 'PUBLIC',
        statsVisibility: 'PRIVATE',
        achievementsVisibility: 'FRIENDS',
      },
    });
    expect(feed.savePreferences).toHaveBeenCalledWith(
      expect.objectContaining({ COMPLETION: true, LEVEL_UP: true, MOMENT: true, CAPTURE: false }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
  });

  it('"Deixar tudo como Só eu" troca todas as escolhas', async () => {
    setup();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Nome de usuário'), 'alice');
    await user.type(screen.getByLabelText('Nome de exibição'), 'Alice');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(await screen.findByRole('button', { name: 'Deixar tudo como "Só eu"' }));

    expect(screen.getAllByRole('radio', { name: 'Só eu', checked: true })).toHaveLength(8);
  });

  it('username recusado pelo servidor volta ao primeiro passo com o erro no campo', async () => {
    const { fake } = setup();
    fake.account.completeOnboarding.mockRejectedValueOnce(new AccountFailure('username_taken'));
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Nome de usuário'), 'alice');
    await user.type(screen.getByLabelText('Nome de exibição'), 'Alice');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    await user.click(await screen.findByRole('button', { name: 'Confirmar e continuar' }));

    expect(await screen.findByText('Esse nome de usuário já está em uso.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome de usuário')).toHaveAttribute('aria-invalid', 'true');
  });

  it('quem já concluiu não volta ao onboarding', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { router } = renderApp('/boas-vindas', createFakeDependencies(auth));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });

  it('passo "Traga sua biblioteca": Steam em um clique entra todos como "Na fila"', async () => {
    const { router, integrations } = setup(false, {
      entries: [
        reviewEntry({ id: 'e1', title: 'Hades', store: 'steam' }),
        reviewEntry({ id: 'e2', title: 'Celeste', store: 'steam' }),
      ],
    });
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Nome de usuário'), 'alice');
    await user.type(screen.getByLabelText('Nome de exibição'), 'Alice');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    await user.click(await screen.findByRole('button', { name: 'Confirmar e continuar' }));

    await screen.findByRole('heading', { name: 'Traga sua biblioteca' });
    expect(screen.getByRole('link', { name: /Como importar sua biblioteca/ })).toHaveAttribute(
      'href',
      '/ajuda/importar',
    );
    await user.type(
      screen.getByLabelText(/Link do seu perfil da Steam/),
      'https://steamcommunity.com/id/guardiao-fake',
    );
    await user.click(screen.getByRole('button', { name: 'Ler minha Steam' }));
    expect(await screen.findByText(/Encontramos/)).toHaveTextContent('2 jogos');
    expect(integrations.integrations.accept).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Entrar todos como/ }));
    expect(await screen.findByRole('status')).toHaveTextContent('2 jogos');
    expect(integrations.integrations.accept).toHaveBeenCalledWith('acc-steam', null, 'BACKLOG');

    await user.click(screen.getByRole('button', { name: 'Ir para a minha biblioteca' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });

  it('passo "Traga sua biblioteca": perfil privado explica e deixa pular', async () => {
    const { integrations } = setup(false, {
      steamOutcome: { status: 'error', code: 'profile_private' },
    });
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Nome de usuário'), 'alice');
    await user.type(screen.getByLabelText('Nome de exibição'), 'Alice');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    await user.click(await screen.findByRole('button', { name: 'Confirmar e continuar' }));

    await user.type(await screen.findByLabelText(/Link do seu perfil da Steam/), 'guardiao-fake');
    await user.click(screen.getByRole('button', { name: 'Ler minha Steam' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Detalhes de jogos');
    expect(integrations.integrations.accept).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Pular por agora' })).toBeInTheDocument();
  });
});
