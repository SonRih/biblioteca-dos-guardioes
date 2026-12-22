import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeLibrary } from '../features/testing/fake-library';
import { createFakeReview, reviewItem } from '../features/testing/fake-review';
import { renderApp } from './test-utils';

const ITEMS = [
  reviewItem({ userGameId: 'ug-aw', title: 'Alan Wake', mode: 'SOLO', companions: ['Gih'] }),
  reviewItem({ userGameId: 'ug-jc3', title: 'Just Cause 3', mode: 'SOLO', companions: ['Gih'] }),
  reviewItem({
    userGameId: 'ug-bl2',
    title: 'Borderlands 2',
    status: 'COMPLETED',
    rating: 9,
    durationSeconds: 7200,
    mode: 'COOP_ONLINE',
    companions: [],
  }),
];

function setup(path = '/revisar', items = ITEMS) {
  const { auth } = createFakeAuth(SESSION_A);
  const { library } = createFakeLibrary([], []);
  const fake = createFakeReview(items);
  const view = renderApp(path, createFakeDependencies(auth, {}, { library, review: fake.review }));
  return { ...view, ...fake, user: userEvent.setup() };
}

describe('Revisar o que entrou (Fase 14.2D)', () => {
  it('lista o que entrou, com filtros prontos e contagens', async () => {
    const { user, review } = setup();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Revisar o que entrou' }),
    ).toBeVisible();
    const table = await screen.findByRole('table');
    expect(within(table).getByRole('link', { name: 'Alan Wake' })).toBeVisible();
    expect(within(table).getByRole('link', { name: 'Borderlands 2' })).toBeVisible();

    const filters = screen.getByRole('navigation', { name: 'Filtros prontos' });
    expect(within(filters).getByRole('button', { name: 'Tudo que entrou · 3' })).toBeVisible();
    expect(
      within(filters).getByRole('button', { name: 'Co-op sem companheiros · 1' }),
    ).toBeVisible();

    await user.click(within(filters).getByRole('button', { name: 'Sem tempo · 2' }));
    await waitFor(() => {
      expect(review.list).toHaveBeenLastCalledWith('no_time', 500, 0);
    });
  });

  it('seleciona vários, corrige de uma vez e desfaz', async () => {
    const { user, review } = setup();
    await user.click(await screen.findByRole('checkbox', { name: 'Selecionar todos os 3' }));
    const form = await screen.findByRole('form', { name: 'Editar os selecionados' });
    expect(within(form).getByText('3 jogos selecionados')).toBeVisible();

    await user.selectOptions(within(form).getByLabelText('Nota'), '8.5');
    await user.selectOptions(within(form).getByLabelText('Visibilidade'), 'FRIENDS');
    await user.click(within(form).getByRole('button', { name: 'Aplicar a 3 jogos' }));

    expect(review.apply).toHaveBeenCalledWith(['ug-aw', 'ug-jc3', 'ug-bl2'], {
      rating: 8.5,
      visibility: 'FRIENDS',
    });
    expect(await screen.findByText('3 jogos atualizados.')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Desfazer' }));
    await waitFor(() => {
      expect(review.undo).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Desfeito.')).toBeVisible();
  });

  it('só manda o que foi escolhido e valida o tempo', async () => {
    const { user, review } = setup();
    await user.click(await screen.findByRole('checkbox', { name: 'Selecionar Alan Wake' }));
    const form = await screen.findByRole('form', { name: 'Editar os selecionados' });
    expect(within(form).getByRole('button', { name: 'Aplicar a 1 jogo' })).toBeDisabled();

    await user.type(within(form).getByLabelText('Tempo para zerar (horas)'), 'abc');
    expect(within(form).getByText(/precisa ser um número de horas/)).toBeVisible();
    expect(within(form).getByRole('button', { name: 'Aplicar a 1 jogo' })).toBeDisabled();

    await user.clear(within(form).getByLabelText('Tempo para zerar (horas)'));
    await user.type(within(form).getByLabelText('Tempo para zerar (horas)'), '6,5');
    await user.type(within(form).getByLabelText(/Companheiros/), 'Gih, SonecaDC');
    await user.click(within(form).getByRole('button', { name: 'Aplicar a 1 jogo' }));
    expect(review.apply).toHaveBeenCalledWith(['ug-aw'], {
      durationSeconds: 23400,
      companions: ['Gih', 'SonecaDC'],
    });
  });

  it('correção sugerida só vale depois de confirmar', async () => {
    const { user, review } = setup();
    const note = await screen.findByText(
      '2 jogos têm companheiros, mas estão como solo — mudar para co-op online?',
    );
    expect(review.apply).not.toHaveBeenCalled();
    await user.click(
      within(note.closest('p') as HTMLElement).getByRole('button', { name: 'Ver e confirmar' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Confirmar a correção' });
    expect(review.apply).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Mudar para co-op online' }));
    expect(review.apply).toHaveBeenCalledWith(['ug-aw', 'ug-jc3'], { mode: 'COOP_ONLINE' });
  });

  it('sem nada importado, diz que está vazio', async () => {
    setup('/revisar', []);
    expect(await screen.findByText('Nada por aqui')).toBeVisible();
  });
});

describe('Revisar o que entrou com uma biblioteca grande (14.3C)', () => {
  it('pede 500 por vez e carrega o resto sob demanda', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const many = Array.from({ length: 1474 }, (_, index) =>
      reviewItem({ userGameId: `ug-${String(index)}`, title: `Jogo ${String(index)}` }),
    );
    const fake = createFakeReview(many);
    renderApp('/revisar', createFakeDependencies(auth, {}, { review: fake.review }));
    const user = userEvent.setup();
    expect(await screen.findByText(/Mostrando 500 de 1474/)).toBeVisible();
    expect(fake.review.list).toHaveBeenLastCalledWith('all', 500, 0);
    await user.click(screen.getByRole('button', { name: 'Carregar mais 500' }));
    expect(await screen.findByText(/Mostrando 1000 de 1474/)).toBeVisible();
    expect(fake.review.list).toHaveBeenLastCalledWith('all', 500, 500);
    await user.click(screen.getByRole('button', { name: 'Carregar mais 474' }));
    await waitFor(() => {
      expect(screen.queryByText(/Mostrando \d+ de 1474/)).not.toBeInTheDocument();
    });
    // Selecionar todos pega só um lote (500).
    expect(screen.getByRole('checkbox', { name: 'Selecionar os primeiros 500' })).toBeVisible();
  });
});
