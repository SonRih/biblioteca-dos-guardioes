import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeLibrary } from '../features/testing/fake-library';
import { createFakeStats } from '../features/testing/fake-stats';
import { renderApp } from './test-utils';

function setup(path: string) {
  const { auth } = createFakeAuth(SESSION_A);
  const { library } = createFakeLibrary([], []);
  const { stats } = createFakeStats();
  const view = renderApp(path, createFakeDependencies(auth, {}, { library, stats }));
  return { ...view, stats };
}

describe('Estatísticas (Fase 6B)', () => {
  it('mostra o panorama do ano e diz o que ficou de fora', async () => {
    setup('/estatisticas');
    expect(await screen.findByRole('heading', { level: 1, name: 'Estatísticas' })).toBeVisible();
    const numbers = await screen.findByLabelText('Números do período');
    expect(within(numbers).getByText('42 h')).toBeVisible();
    expect(within(numbers).getByText('conclusões')).toBeVisible();
    expect(
      screen.getByText(
        /Ficaram de fora: 1 conclusão sem data e 1 conclusão com data parcial que não cabe inteira no período/,
      ),
    ).toBeVisible();
    expect(screen.getByText(/O tempo sem data .* só entra em “Toda a vida”/)).toBeVisible();
    expect(screen.getByRole('figure', { name: 'Sua biblioteca por status' })).toBeVisible();
  });

  it('filtra por plataforma pela URL e refaz as consultas', async () => {
    const user = userEvent.setup();
    const { stats, router } = setup('/estatisticas');
    await screen.findByLabelText('Números do período');
    await user.selectOptions(await screen.findByLabelText('Plataforma'), 'p-steam');
    expect(router.state.location.search).toContain('plataforma=p-steam');
    expect(stats.overview).toHaveBeenLastCalledWith(
      expect.objectContaining({ platformId: 'p-steam' }),
      undefined,
    );
  });

  it('compara com o período anterior equivalente', async () => {
    const user = userEvent.setup();
    const { stats } = setup('/estatisticas?periodo=2026');
    await screen.findByLabelText('Números do período');
    await user.click(screen.getByLabelText('Comparar com o período anterior'));
    expect(await screen.findByText(/Comparando com o período anterior \(em 2025\)/)).toBeVisible();
    expect(stats.overview).toHaveBeenCalledWith(
      expect.objectContaining({ period: { from: '2025-01-01', to: '2025-12-31' } }),
      undefined,
    );
    expect(
      screen.getAllByText(/em relação ao período anterior|igual ao período anterior/).length,
    ).toBeGreaterThan(0);
  });

  it('visão Tempo: resumo, tabela, horário e agrupamento na URL', async () => {
    const user = userEvent.setup();
    const { stats, router } = setup('/estatisticas?periodo=2026&visao=tempo');
    const figure = await screen.findByRole('figure', { name: 'Tempo jogado' });
    expect(within(figure).getByText(/42 h em 25 sessões/)).toBeVisible();
    expect(within(figure).getByText(/A parte hachurada \(2 h\) é aproximada/)).toBeVisible();
    await user.click(within(figure).getByText('Ver como tabela'));
    expect(within(figure).getByRole('cell', { name: 'fevereiro de 2026' })).toBeVisible();
    expect(screen.getByText('20 sessões sem horário de início ficaram de fora.')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Semana' }));
    expect(router.state.location.search).toContain('agrupar=week');
    expect(stats.playtime).toHaveBeenLastCalledWith(expect.anything(), 'week');
    expect(await screen.findByRole('figure', { name: 'Jogos mais jogados' })).toBeVisible();
  });

  it('visão Conclusões: primeiras × replays, co-op e o que ficou fora do gráfico', async () => {
    setup('/estatisticas?visao=conclusoes');
    const figure = await screen.findByRole('figure', { name: 'Conclusões ao longo do tempo' });
    expect(within(figure).getByText(/2 primeiras vezes e 1 replay; 1 em co-op/)).toBeVisible();
    expect(within(figure).getByText('Fora do gráfico: 1 sem data.')).toBeVisible();
    expect(screen.getByRole('figure', { name: 'Com quem você mais zerou' })).toBeVisible();
    expect(screen.getByText('20 h')).toBeVisible();
  });

  it('visão Backlog e pausas: motivo e há quanto tempo', async () => {
    setup('/estatisticas?visao=backlog');
    const section = await screen.findByRole('region', { name: 'Em pausa' });
    expect(within(section).getByRole('link', { name: 'Borderlands 2' })).toBeVisible();
    expect(within(section).getByText(/Aguardando o grupo · há \d+ dias?/)).toBeVisible();
    expect(screen.getByRole('figure', { name: 'Abandonados' })).toBeVisible();
  });

  it('visão inválida na URL cai no panorama', async () => {
    setup('/estatisticas?visao=nada&periodo=xyz');
    expect(await screen.findByRole('heading', { level: 2, name: 'Panorama' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Panorama' })).toHaveAttribute('aria-current', 'page');
  });
});
