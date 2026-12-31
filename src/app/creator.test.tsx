import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { companion, createFakeCompanions } from '../features/testing/fake-companions';
import { createFakeProgress } from '../features/testing/fake-progress';
import { renderApp } from './test-utils';

function setup(path = '/personagem') {
  const { auth } = createFakeAuth(SESSION_A);
  const { companions } = createFakeCompanions([companion({ id: 'c-gih', name: 'Gih' })]);
  const { progress } = createFakeProgress();
  const view = renderApp(path, createFakeDependencies(auth, {}, { companions, progress }));
  return { ...view, companions, user: userEvent.setup() };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const worn = (container: HTMLElement) =>
  container.querySelector('[data-boneco]')?.getAttribute('data-boneco');

describe('Criador de Guardiões (ADR-096)', () => {
  it('troca as partes, desfaz, refaz e salva só quando a pessoa manda', async () => {
    const { user, container, companions, router } = setup();
    expect(await screen.findByRole('heading', { name: 'Meu personagem' })).toBeVisible();
    expect(button('Salvar')).toBeDisabled();

    await user.click(button(/^Roupa/));
    await user.click(button('Pirata'));
    expect(worn(container)).toBe('pirata');
    await user.click(button('Desfazer'));
    expect(worn(container)).toBe('guardiao');
    await user.click(button('Refazer'));
    expect(worn(container)).toBe('pirata');
    expect(companions.setLook).not.toHaveBeenCalled();

    await user.click(button('Salvar'));
    expect(companions.setLook).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ outfit: 'pirata' }),
    );
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/companheiros');
    });
  });

  it('cada parte da roupa troca sozinha, e cada peça tem as cores dela (ADR-122)', async () => {
    const { user, companions } = setup();
    const parts = within(await screen.findByRole('group', { name: 'Partes do personagem' }));
    const open = (name: RegExp) => user.click(parts.getByRole('button', { name }));
    await open(/^Corpo/);
    await user.click(button('Feminino'));
    await open(/^Roupa/);

    const colors = within(screen.getByRole('region', { name: 'Cores de Guardião' }));
    await user.click(colors.getByRole('button', { name: 'Cor: Cordão' }));
    await user.click(colors.getByRole('button', { name: 'Cordão: Vermelho' }));
    expect(colors.getByRole('button', { name: 'Cores originais' })).toBeVisible();

    await user.click(button('Calça'));
    await user.click(button('Armadura'));
    // Skin que a pessoa não tem não empresta peça.
    expect(screen.queryByRole('button', { name: 'Armadura solar' })).not.toBeInTheDocument();
    await user.click(button('Luvas'));
    await user.click(button('Sem luvas'));

    await user.click(button('Salvar'));
    expect(companions.setLook).toHaveBeenCalledWith(
      null,
      expect.objectContaining({
        outfit: 'guardiao',
        body: 'f',
        legs: 'cavaleiro',
        feet: null,
        gloves: 'nada',
        paints: { 'roupa.k': '#d23b2c' },
      }),
    );
  });

  it('sair com mudanças pergunta antes; sem mudanças, volta direto', async () => {
    const { user, router } = setup('/companheiros/c-gih/personagem');
    await screen.findByRole('heading', { name: 'Personagem de Gih' });
    await user.click(button('Me surpreenda'));
    await user.click(button('Voltar'));
    const dialog = within(screen.getByRole('dialog', { name: 'Sair sem salvar?' }));
    await user.click(dialog.getByRole('button', { name: 'Continuar montando' }));
    expect(router.state.location.pathname).toBe('/companheiros/c-gih/personagem');

    await user.click(button('Voltar ao que estava salvo'));
    await user.click(button('Voltar'));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/companheiros/c-gih');
    });
  });

  it('o do herói salva no herói, e não tem visuais guardados', async () => {
    const { user, companions } = setup('/companheiros/c-gih/personagem');
    await screen.findByRole('heading', { name: 'Personagem de Gih' });
    expect(screen.queryByRole('button', { name: 'Meus visuais' })).not.toBeInTheDocument();
    await user.click(button('Executivo'));
    await user.click(button('Salvar'));
    expect(companions.setLook).toHaveBeenCalledWith(
      'c-gih',
      expect.objectContaining({ outfit: 'terno' }),
    );
  });

  it('dá para experimentar a skin que falta, mas não para salvar', async () => {
    const { user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Skins' }));
    const dragon = await screen.findByRole('button', { name: /Cavaleiro Dragão/ });
    expect(dragon).toHaveTextContent('Lendária');
    await user.click(dragon);
    expect(screen.getByText(/Você está experimentando Cavaleiro Dragão/)).toBeInTheDocument();
    expect(button('Salvar')).toBeDisabled();
    await user.click(button('Meus visuais'));
    await user.type(screen.getByLabelText('Nome do visual'), 'Dragão');
    expect(button('Guardar este')).toBeDisabled();

    await user.click(button('Skins'));
    await user.click(button(/Rei do Fliperama/));
    expect(button('Salvar')).toBeEnabled();
  });

  it('guarda um visual, volta para ele com um toque, atualiza e apaga', async () => {
    const { user, container, companions } = setup();
    await user.click(await screen.findByRole('button', { name: 'Meus visuais' }));
    await user.type(screen.getByLabelText('Nome do visual'), ' Casual ');
    await user.click(button('Guardar este'));
    await screen.findByRole('list', { name: 'Visuais guardados' });
    expect(companions.saveVersion).toHaveBeenCalledWith(
      null,
      'Casual',
      expect.objectContaining({ outfit: 'guardiao' }),
    );
    expect(screen.getByLabelText('Nome do visual')).toHaveValue('');

    await user.click(button('Modelos'));
    await user.click(button('Executivo'));
    await user.click(button('Meus visuais'));
    await user.click(button('Casual'));
    expect(worn(container)).toBe('guardiao');

    await user.click(button('Desfazer'));
    await user.click(button('Atualizar Casual com o visual atual'));
    await waitFor(() => {
      expect(companions.saveVersion).toHaveBeenLastCalledWith(
        'visual-1',
        'Casual',
        expect.objectContaining({ outfit: 'terno' }),
      );
    });

    await waitFor(() => {
      expect(button('Apagar Casual')).toBeEnabled();
    });
    await user.click(button('Apagar Casual'));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Apagar Casual?' })).getByRole('button', {
        name: 'Apagar',
      }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('list', { name: 'Visuais guardados' })).not.toBeInTheDocument();
    });
  });

  it('mascote e efeito: dá para experimentar, mas só quem ganhou salva; trocar de modelo não os tira', async () => {
    const { user, container } = setup();
    await user.click(await screen.findByRole('button', { name: 'Efeito' }));
    const flames = await screen.findByRole('button', { name: /Chamas/ });
    expect(flames).toHaveTextContent('Falta ganhar');
    await user.click(flames);
    expect(screen.getByText(/Você está experimentando Chamas/)).toBeInTheDocument();
    expect(button('Salvar')).toBeDisabled();
    await user.click(button('Desfazer'));

    await user.click(button('Mascote'));
    await user.click(await screen.findByRole('button', { name: /Mini Dragão/ }));
    expect(screen.getByRole('group', { name: 'Cor do mascote' })).toBeInTheDocument();
    await user.click(button('Modelos'));
    await user.click(button('Pirata'));
    expect(worn(container)).toBe('pirata');
    expect(screen.getByText(/Você está experimentando Mini Dragão/)).toBeInTheDocument();
  });
});
