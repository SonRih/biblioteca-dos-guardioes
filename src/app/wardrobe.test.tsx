import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCompanions } from '../features/testing/fake-companions';
import { createFakeProgress, wardrobeFixture } from '../features/testing/fake-progress';
import { renderApp } from './test-utils';

function setup(path = '/guarda-roupa') {
  const { auth } = createFakeAuth(SESSION_A);
  const { companions } = createFakeCompanions([]);
  const { progress } = createFakeProgress(undefined, [], [], [], wardrobeFixture());
  const view = renderApp(path, createFakeDependencies(auth, {}, { progress, companions }));
  return { ...view, progress, companions, user: userEvent.setup() };
}

const card = (container: HTMLElement, skin: string) => {
  const element = container.querySelector<HTMLElement>(`[data-skin="${skin}"]`);
  if (!element) throw new Error(`skin ${skin}`);
  return within(element);
};

describe('guarda-roupa (ADR-094)', () => {
  it('veste a que já tem, resgata a missão completa e mostra o que falta nas outras', async () => {
    const { container, user, companions, progress } = setup();
    await screen.findByRole('heading', { name: 'Por nível' });

    await user.click(card(container, 'arcade').getByRole('button', { name: 'Vestir' }));
    expect(companions.setLook).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ outfit: 'arcade', hat: 'arcade' }),
    );

    const neon = card(container, 'neon');
    expect(neon.getByText('você está no 12')).toBeInTheDocument();
    expect(neon.queryByRole('button')).not.toBeInTheDocument();
    expect(card(container, 'cyber').getByText('Zerar 5 jogos de tiro')).toBeInTheDocument();
    expect(card(container, 'solar').getAllByText('Feito')).toHaveLength(2);

    await user.click(card(container, 'cacador').getByRole('button', { name: 'Resgatar' }));
    expect(progress.claimSkin).toHaveBeenCalledWith('skin-cacador');
    expect(
      await card(container, 'cacador').findByRole('button', { name: 'Vestir' }),
    ).toBeInTheDocument();
  });

  it('evento: com as missões feitas, escolhe um prêmio só', async () => {
    const { user, progress } = setup();
    const event = within(
      await screen.findByRole('region', { name: 'Ano Novo Chinês: Ano da Cabra' }),
    );
    expect(event.getByText('Missões cumpridas. Escolha um prêmio.')).toBeInTheDocument();
    await user.click(event.getByRole('button', { name: 'Escolher Banner Cabra Dourada' }));
    expect(progress.claimEventPrize).toHaveBeenCalledWith('CABRA_2027', 'banner-cabra');
    await waitFor(() => {
      expect(event.queryByRole('button', { name: /Escolher/ })).not.toBeInTheDocument();
    });
    expect(event.getByText('É seu')).toBeInTheDocument();
  });

  it('no criador, dá para experimentar a skin que falta, mas não para salvar', async () => {
    const { user } = setup();
    await user.click(await screen.findByRole('button', { name: /Meu personagem/ }));
    const dialog = within(screen.getByRole('dialog', { name: 'Meu personagem' }));
    await user.click(dialog.getByRole('button', { name: 'Skins' }));
    await user.click(await dialog.findByRole('button', { name: /Cavaleiro Dragão/ }));
    expect(dialog.getByText(/Você está experimentando Cavaleiro Dragão/)).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Salvar personagem' })).toBeDisabled();
    await user.click(dialog.getByRole('button', { name: /Rei do Fliperama/ }));
    expect(dialog.getByRole('button', { name: 'Salvar personagem' })).toBeEnabled();
  });
});
