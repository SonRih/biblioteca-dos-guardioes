import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeLab } from '../features/testing/fake-lab';
import { renderApp } from './test-utils';

function setup(path: string, tester = true) {
  const { auth } = createFakeAuth(SESSION_A);
  const { lab } = createFakeLab(tester ? { today: null, games: 0, level: 1, rewards: 0 } : null);
  renderApp(path, createFakeDependencies(auth, {}, { lab }));
  return { lab, user: userEvent.setup() };
}

describe('laboratório (ADR-098)', () => {
  it('conta comum: sem faixa, e a página não existe para ela', async () => {
    setup('/laboratorio', false);
    expect(await screen.findByText('Página não encontrada')).toBeInTheDocument();
    expect(screen.queryByText(/Conta de testes/)).not.toBeInTheDocument();
  });

  it('a conta de testes é avisada em toda página e chega ao laboratório', async () => {
    setup('/guarda-roupa');
    expect(await screen.findByText('Conta de testes')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Laboratório' })).toHaveAttribute(
      'href',
      '/laboratorio',
    );
  });

  it('enche de dados, escolhe o nível, libera prêmios e simula a data dos eventos', async () => {
    const { user, lab } = setup('/laboratorio');
    await user.click(await screen.findByRole('button', { name: 'Médio: 200 jogos' }));
    expect(lab.seed).toHaveBeenCalledWith(200, expect.any(Function));
    const games = () => screen.getByText('Jogos').nextElementSibling;
    await waitFor(() => {
      expect(games()).toHaveTextContent('200');
    });

    await user.click(screen.getByRole('button', { name: 'Nível 30' }));
    expect(lab.setLevel).toHaveBeenCalledWith(30);
    await user.click(screen.getByRole('button', { name: 'Liberar todos os prêmios' }));
    expect(lab.unlockAll).toHaveBeenCalled();

    await user.type(screen.getByLabelText('Fazer de conta que é'), '2027-02-10');
    await user.click(screen.getByRole('button', { name: 'Usar esta data' }));
    expect(lab.setToday).toHaveBeenCalledWith('2027-02-10');
    expect(await screen.findByText(/eventos em 10\/02\/2027/)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Voltar para hoje' }));
    expect(lab.setToday).toHaveBeenLastCalledWith(null);
  });

  it('pula para o anúncio ou o primeiro dia de cada festa pronta (ADR-101)', async () => {
    const { user, lab } = setup('/laboratorio');
    await user.click(await screen.findByRole('button', { name: 'Páscoa: ir para o anúncio' }));
    expect(lab.setToday).toHaveBeenLastCalledWith('2027-03-14');
    await user.click(await screen.findByRole('button', { name: 'Páscoa: ir para o primeiro dia' }));
    await waitFor(() => {
      expect(lab.setToday).toHaveBeenLastCalledWith('2027-03-21');
    });
    expect(screen.queryByRole('button', { name: /Folclore/ })).not.toBeInTheDocument();
  });

  it('apagar tudo só com o nome de usuário certo', async () => {
    const { user, lab } = setup('/laboratorio');
    const region = within(await screen.findByRole('region', { name: 'Recomeçar do zero' }));
    const wipe = region.getByRole('button', { name: 'Apagar tudo' });
    await user.type(region.getByLabelText(/para confirmar/), 'outra_conta');
    expect(wipe).toBeDisabled();
    expect(lab.reset).not.toHaveBeenCalled();
  });
});
