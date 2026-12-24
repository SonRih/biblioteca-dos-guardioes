import { screen, waitFor, within } from '@testing-library/react';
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
    await userEvent.setup().click(screen.getByText('Como estes números são contados'));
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

  it('visão Tempo: "Total por jogo" mostra o total acumulado, sem chamar de horas do ano', async () => {
    const user = userEvent.setup();
    const { stats } = setup('/estatisticas?periodo=2026&visao=tempo');
    await user.click(
      await screen.findByRole('radio', { name: 'Total por jogo (lojas + sessões)' }),
    );
    const figure = await screen.findByRole('figure', { name: 'Total por jogo' });
    expect(stats.gameTotals).toHaveBeenCalled();
    expect(
      within(figure).getByText(/total acumulado; última vez jogado em 12\/2026/),
    ).toBeVisible();
    expect(within(figure).getAllByText('48 h').length).toBeGreaterThan(0);
    expect(within(figure).getByRole('link', { name: 'Borderlands 2' })).toHaveAttribute(
      'href',
      '/biblioteca/jogo/ug-bl2',
    );
    expect(within(figure).getByText(/não são as horas do período/)).toBeVisible();
    expect(screen.queryByText(/horas jogadas em 2026/i)).toBeNull();
    // A leitura "Tempo registrado" continua sendo a padrão e não mistura os totais.
    await user.click(screen.getByRole('radio', { name: 'Tempo registrado' }));
    expect(await screen.findByRole('figure', { name: 'Tempo jogado' })).toBeVisible();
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

  it('todo número das conclusões abre a lista dos jogos, cada um clicável (14.2C)', async () => {
    const user = userEvent.setup();
    const { stats, router } = setup('/estatisticas?visao=conclusoes');
    await user.click(await screen.findByRole('button', { name: /primeiras vezes: ver os jogos/ }));
    expect(stats.completionGames).toHaveBeenLastCalledWith(expect.anything(), 'first', null);
    const dialog = await screen.findByRole('dialog', { name: 'Primeiras vezes' });
    await user.click(await within(dialog).findByRole('link', { name: 'Alan Wake' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/biblioteca/jogo/ug-aw');
    });
  });

  it('anos lado a lado: um cartão por ano, do mais recente, e as sem data à parte (14.3D)', async () => {
    const user = userEvent.setup();
    const { stats, router } = setup('/estatisticas?visao=conclusoes');
    const strip = await screen.findByRole('list', { name: 'Anos com conclusões' });
    const cards = within(strip).getAllByRole('listitem');
    expect(cards.map((card) => card.textContent.slice(0, 4))).toEqual(['2026', '2025', 'Sem ']);
    expect(cards[0]).toHaveTextContent('12 zerados');
    expect(cards[0]).toHaveTextContent('Co-op5');
    expect(cards[0]).toHaveTextContent('100%2');
    // O período da página não vale para a faixa (é a vida toda).
    expect(stats.completionYears).toHaveBeenCalled();
    await user.click(within(strip).getByRole('button', { name: /Sem data: 3 zerados/ }));
    expect(stats.completionGames).toHaveBeenLastCalledWith(
      expect.objectContaining({ period: null }),
      'year',
      '',
    );
    await user.keyboard('{Escape}');
    await user.click(within(strip).getByRole('link', { name: /^2025: 30 zerados/ }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/estatisticas/ano/2025');
    });
  });

  it('consoles: ícone genérico, zerados e tempo para zerar; o número abre a lista (14.3D)', async () => {
    const user = userEvent.setup();
    const { stats } = setup('/estatisticas?visao=conclusoes');
    const grid = await screen.findByRole('list', { name: 'Zerados por console' });
    expect(within(grid).getAllByRole('listitem')).toHaveLength(3);
    expect(within(grid).getByText('15 h para zerar')).toBeVisible();
    await user.click(within(grid).getByRole('button', { name: 'PS2: 2 zerados — ver os jogos' }));
    expect(stats.completionGames).toHaveBeenLastCalledWith(expect.anything(), 'platform', 'p-ps2');
  });

  it('por dificuldade: cada dificuldade abre a lista dos jogos (14.3A)', async () => {
    const user = userEvent.setup();
    const { stats } = setup('/estatisticas?visao=conclusoes');
    const figure = await screen.findByRole('figure', { name: 'Por dificuldade' });
    await user.click(within(figure).getByRole('button', { name: 'Difícil: ver os jogos' }));
    expect(stats.completionGames).toHaveBeenLastCalledWith(
      expect.anything(),
      'difficulty',
      'dificil',
    );
    expect(await screen.findByRole('dialog', { name: 'Dificuldade: Difícil' })).toBeVisible();
  });

  it('o tempo para zerar sai por mês, à parte do tempo registrado (14.2C)', async () => {
    setup('/estatisticas?visao=conclusoes');
    const figure = await screen.findByRole('figure', {
      name: 'Tempo para zerar dos jogos concluídos no mês',
    });
    expect(within(figure).getByText(/Não é tempo jogado naquele mês/)).toBeVisible();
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

describe('mapa de atividade e resumo do ano (Fase 6C)', () => {
  it('mapa: resumo, o que ficou de fora, camada de minutos e importados', async () => {
    const user = userEvent.setup();
    const { stats } = setup('/estatisticas?periodo=2026&visao=atividade');
    const figure = await screen.findByRole('figure', { name: 'Atividade em 2026' });
    expect(within(figure).getByText(/2 dias ativos; maior sequência de 2 dias/)).toBeVisible();
    expect(
      within(figure).getByText(
        'Fora do mapa: 4 eventos importados (filtro) e 1 evento sem dia exato.',
      ),
    ).toBeVisible();
    expect(stats.heatmap).toHaveBeenLastCalledWith(2026, false, undefined);
    // O número principal é "jogos zerados"; dias ativos fica como frequência (14.2C).
    expect(screen.getByLabelText('Atividade no ano')).toHaveTextContent('jogos zerados no ano');
    expect(within(figure).getByRole('columnheader', { name: 'Jogos zerados' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Minutos' }));
    expect(within(figure).getByText(/Cor = minutos jogados/)).toBeVisible();
    await user.click(screen.getByLabelText('Incluir importados', { selector: 'section input' }));
    expect(stats.heatmap).toHaveBeenLastCalledWith(2026, true, undefined);
  });

  it('resumo do ano: frases, comparação com o ano anterior e navegação', async () => {
    setup('/estatisticas/ano/2025');
    expect(await screen.findByRole('heading', { level: 1, name: 'Seu 2025' })).toBeVisible();
    expect(
      await screen.findByText('Você jogou 42 h em 25 sessões (o mesmo que em 2024).'),
    ).toBeVisible();
    expect(screen.getByText('Foram 3 conclusões em 3 jogos (1 replay); 1 em co-op.')).toBeVisible();
    expect(screen.getByLabelText('Números de 2025')).toHaveTextContent('+2 em relação a 2024');
    expect(screen.getByRole('link', { name: '← 2024' })).toBeVisible();
    expect(await screen.findByRole('figure', { name: 'Atividade em 2025' })).toBeVisible();
  });

  it('resumo do ano: ano inválido não chama o banco', async () => {
    const { stats } = setup('/estatisticas/ano/abc');
    expect(await screen.findByText('Ano inválido')).toBeVisible();
    expect(stats.yearRecap).not.toHaveBeenCalledWith(Number.NaN);
  });

  it('Início: números com contexto, a frase da crônica e o mapa compacto ao lado (Fase 15)', async () => {
    setup('/');
    const chronicle = await screen.findByRole('region', { name: 'Sua crônica' });
    expect(await within(chronicle).findByText('em 25 sessões')).toBeInTheDocument();
    expect(within(chronicle).getByText('42 h')).toBeInTheDocument();
    // A frase completa segue para leitores de tela.
    expect(
      within(chronicle).getByText(/você jogou 42 h em 25 sessões e zerou 3 jogos/),
    ).toBeInTheDocument();
    const activity = await screen.findByRole('region', { name: /Atividade em \d{4}/ });
    expect(within(activity).getByRole('link', { name: /Resumo de \d{4}/ })).toBeVisible();
    expect(await within(activity).findByRole('figure', { name: /Atividade em/ })).toBeVisible();
  });
});
