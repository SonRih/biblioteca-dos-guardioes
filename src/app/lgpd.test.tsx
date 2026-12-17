import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DataFailure } from '../domain/data/types';
import { createFakeData, makeTrashBatch } from '../features/testing/fake-data';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { renderApp } from './test-utils';

function setup(options: { data?: ReturnType<typeof createFakeData>; providers?: string[] } = {}) {
  const { auth } = createFakeAuth({ ...SESSION_A, providers: options.providers ?? ['email'] });
  const fake = options.data ?? createFakeData();
  const view = renderApp(
    '/configuracoes/dados',
    createFakeDependencies(auth, {}, { data: fake.data }),
  );
  return { ...view, auth, fake };
}

function section(name: string) {
  return screen.getByRole('region', { name });
}

describe('lixeira', () => {
  it('lista os lotes com o jogo e os dias restantes, e restaura', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-12T12:00:00Z'), shouldAdvanceTime: true });
    const fake = createFakeData([makeTrashBatch({ expiresAt: '2026-11-09T12:00:00Z' })]);
    setup({ data: fake });
    const user = userEvent.setup();

    const trash = await screen.findByRole('region', { name: 'Lixeira' });
    expect(await within(trash).findByText('Jogo da biblioteca · Hades')).toBeInTheDocument();
    expect(within(trash).getByText('Faltam 27 dias')).toBeInTheDocument();
    expect(within(trash).getByText(/4 itens juntos/)).toBeInTheDocument();

    await user.click(within(trash).getByRole('button', { name: 'Restaurar' }));
    expect(await screen.findByText('4 itens restaurados.')).toBeInTheDocument();
    expect(fake.data.restoreBatch).toHaveBeenCalledWith('01920000-0000-7000-8000-00000000e001');
    expect(await within(trash).findByText('A lixeira está vazia.')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('explica conflito ao restaurar jogo readicionado', async () => {
    const fake = createFakeData([makeTrashBatch()]);
    fake.data.restoreBatch.mockRejectedValueOnce(new DataFailure('restore_conflict'));
    setup({ data: fake });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Restaurar' }));
    expect(await within(section('Lixeira')).findByRole('alert')).toHaveTextContent(
      'já está na sua biblioteca',
    );
  });
});

describe('exportação', () => {
  it('gera o link temporário de download', async () => {
    const { fake } = setup();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Exportar meus dados' }));

    const link = await screen.findByRole('link', { name: 'Baixar arquivo (.zip)' });
    expect(link).toHaveAttribute(
      'href',
      expect.stringContaining('/storage/v1/object/sign/exports/'),
    );
    expect(fake.data.requestExport).toHaveBeenCalledOnce();
  });

  it('avisa quando pede de novo cedo demais', async () => {
    const fake = createFakeData();
    fake.data.requestExport.mockRejectedValueOnce(new DataFailure('rate_limited'));
    setup({ data: fake });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Exportar meus dados' }));
    expect(await within(section('Seus dados')).findByRole('alert')).toHaveTextContent(
      'Espere alguns minutos',
    );
  });
});

describe('exclusão de conta', () => {
  async function openForm() {
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Quero excluir minha conta' }));
    return user;
  }

  it('só libera o botão com o username exato e a senha', async () => {
    setup();
    const user = await openForm();
    const submit = screen.getByRole('button', { name: 'Excluir minha conta para sempre' });

    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText(/Digite seu nome de usuário/), 'alicx');
    await user.type(screen.getByLabelText('Sua senha'), 'senha1234');
    expect(submit).toBeDisabled();

    await user.clear(screen.getByLabelText(/Digite seu nome de usuário/));
    await user.type(screen.getByLabelText(/Digite seu nome de usuário/), 'ALICE');
    expect(submit).toBeEnabled();
  });

  it('mostra senha incorreta', async () => {
    const fake = createFakeData();
    fake.data.deleteAccount.mockRejectedValueOnce(new DataFailure('reauthentication_failed'));
    setup({ data: fake });
    const user = await openForm();

    await user.type(screen.getByLabelText(/Digite seu nome de usuário/), 'alice');
    await user.type(screen.getByLabelText('Sua senha'), 'errada123');
    await user.click(screen.getByRole('button', { name: 'Excluir minha conta para sempre' }));

    expect(await within(section('Excluir conta')).findByRole('alert')).toHaveTextContent(
      'Senha incorreta.',
    );
  });

  it('exclui, encerra a sessão e mostra a despedida', async () => {
    const { fake, auth, router } = setup();
    const user = await openForm();

    await user.type(screen.getByLabelText(/Digite seu nome de usuário/), 'alice');
    await user.type(screen.getByLabelText('Sua senha'), 'senha1234');
    await user.click(screen.getByRole('button', { name: 'Excluir minha conta para sempre' }));

    expect(await screen.findByRole('heading', { name: 'Conta excluída' })).toBeInTheDocument();
    expect(fake.data.deleteAccount).toHaveBeenCalledWith({
      confirmUsername: 'alice',
      password: 'senha1234',
    });
    // A despedida encerra a sessão num efeito, que pode rodar depois do primeiro render
    // do título: esperar a chamada em vez de conferir na hora (era a causa da instabilidade).
    await waitFor(() => {
      expect(auth.signOut).toHaveBeenCalledWith('local');
    });
    expect(router.state.location.pathname).toBe('/conta-excluida');
  });

  it('conta só com Google não pede senha e explica o login recente', async () => {
    const { fake } = setup({ providers: ['google'] });
    const user = await openForm();

    expect(screen.queryByLabelText('Sua senha')).not.toBeInTheDocument();
    expect(screen.getByText(/últimos 10 minutos/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Digite seu nome de usuário/), 'alice');
    await user.click(screen.getByRole('button', { name: 'Excluir minha conta para sempre' }));

    await waitFor(() => {
      expect(fake.data.deleteAccount).toHaveBeenCalledWith({ confirmUsername: 'alice' });
    });
  });
});
