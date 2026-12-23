import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { BarList } from './BarList';
import { CalendarHeatmap } from './CalendarHeatmap';
import { ChartFigure } from './ChartFigure';
import { ColumnChart } from './ColumnChart';
import { DonutChart } from './DonutChart';
import { LineChart } from './LineChart';
import { niceTicks } from './scale';

const DATA = [
  { label: 'janeiro de 2026', tick: 'jan', values: [3, 1] },
  { label: 'fevereiro de 2026', tick: 'fev', values: [5, 0] },
];

describe('gráficos (ADR-044)', () => {
  it('a figura tem título, descrição, resumo, nota e tabela alternativa', async () => {
    const user = userEvent.setup();
    render(
      <ChartFigure
        title="Conclusões"
        description="Por mês."
        summary="9 conclusões."
        footnote="Fora do gráfico: 1 sem data."
        table={{ columns: ['Mês', 'Total'], rows: [['janeiro de 2026', '4']] }}
      >
        <span>gráfico</span>
      </ChartFigure>,
    );
    const figure = screen.getByRole('figure', { name: 'Conclusões' });
    expect(figure).toHaveAccessibleDescription('Por mês.');
    expect(within(figure).getByText('9 conclusões.')).toBeVisible();
    expect(within(figure).getByText('Fora do gráfico: 1 sem data.')).toBeVisible();
    await user.click(within(figure).getByText('Ver como tabela'));
    const table = within(figure).getByRole('table', { name: 'Conclusões' });
    expect(within(table).getByRole('columnheader', { name: 'Total' })).toBeVisible();
    expect(within(table).getByRole('cell', { name: '4' })).toBeVisible();
  });

  it('sem dados, mostra a mensagem no lugar do gráfico e da tabela', () => {
    render(
      <ChartFigure title="Tempo" table={{ columns: [], rows: [] }} empty="Nada neste período.">
        <span>gráfico</span>
      </ChartFigure>,
    );
    expect(screen.getByText('Nada neste período.')).toBeVisible();
    expect(screen.queryByText('gráfico')).not.toBeInTheDocument();
    expect(screen.queryByText('Ver como tabela')).not.toBeInTheDocument();
  });

  it('colunas: legenda com 2 séries e valores pelo teclado, anunciados', async () => {
    const user = userEvent.setup();
    render(
      <ColumnChart
        label="Conclusões"
        series={[
          { name: 'Primeira vez', tone: 'primary' },
          { name: 'Replay', tone: 'secondary' },
        ]}
        data={DATA}
        format={String}
      />,
    );
    const legend = screen.getByRole('list', { name: 'Legenda' });
    expect(within(legend).getByText('Primeira vez')).toBeVisible();
    expect(within(legend).getByText('Replay')).toBeVisible();
    const chart = screen.getByRole('group', { name: /Conclusões\. Use as setas/ });
    await user.tab();
    expect(chart).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getAllByText(/janeiro de 2026/).length).toBeGreaterThan(0);
    await user.keyboard('{End}');
    const live = chart.querySelector('[aria-live="polite"]');
    expect(live).toHaveTextContent(/fevereiro de 2026/);
    expect(live).toHaveTextContent(/5/);
    await user.keyboard('{Escape}');
    expect(live).toHaveTextContent('');
  });

  it('barras horizontais: rótulo e valor em texto, sem depender de cor', () => {
    render(
      <BarList
        label="Gêneros"
        items={[
          { key: 'a', label: 'Tiro', value: 3, hint: '3 jogos' },
          { key: 'b', label: 'Aventura', value: 1 },
        ]}
        format={(value) => `${String(value)} h`}
      />,
    );
    const list = screen.getByRole('list', { name: 'Gêneros' });
    const items = within(list).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Tiro3 h · 3 jogos');
    expect(items[1]).toHaveTextContent('Aventura1 h');
  });

  it('mapa de atividade: setas andam por dia e semana e anunciam o dia', async () => {
    const user = userEvent.setup();
    render(
      <CalendarHeatmap
        label="Atividade em 2026"
        year={2026}
        days={[{ date: '2026-01-01', value: 2 }]}
        describe={(date, value) => `${date}: ${String(value)} eventos`}
      />,
    );
    const map = screen.getByRole('group', { name: /Atividade em 2026\. Use as setas/ });
    await user.tab();
    expect(map).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    const live = map.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toMatch(/^2026-01-\d{2}: \d+ eventos$/);
    await user.keyboard('{Home}');
    expect(live).toHaveTextContent('2026-01-01: 2 eventos');
  });
});

describe('eixo de contagens (ajuste da revisão da Fase 6)', () => {
  it('contagens pequenas só têm ticks inteiros', () => {
    expect(niceTicks(1, 4, true)).toEqual([0, 1]);
    expect(niceTicks(3, 4, true)).toEqual([0, 1, 2, 3]);
    expect(niceTicks(9, 4, true)).toEqual([0, 5, 10]);
    expect(niceTicks(1)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });

  it('o gráfico de colunas com contagens não mostra 0,25 nem 0,5', () => {
    render(
      <ColumnChart
        label="Conclusões por mês"
        series={[{ name: 'Conclusões', tone: 'primary' }]}
        data={[{ label: 'maio', tick: 'mai', values: [1] }]}
        format={String}
      />,
    );
    expect(screen.queryByText('0.25')).toBeNull();
    expect(screen.queryByText('0.5')).toBeNull();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('rosca: a leitura fica na legenda, com valor e porcentagem; zeros ficam de fora', () => {
    render(
      <DonutChart
        label="Jogos por status"
        format={String}
        centerValue="4"
        centerLabel="jogos"
        items={[
          { key: 'a', label: 'Na fila', value: 3 },
          { key: 'b', label: 'Concluído', value: 1 },
          { key: 'c', label: 'Abandonado', value: 0 },
        ]}
      />,
    );
    const legend = screen.getByRole('list', { name: 'Jogos por status' });
    const rows = within(legend).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Na fila375%');
    expect(rows[1]).toHaveTextContent('Concluído125%');
  });

  it('linha suave desenha mesmo com um ponto só ou valores iguais', () => {
    const { container } = render(
      <LineChart
        label="Tempo"
        format={String}
        data={[
          { label: 'jan', tick: 'jan', value: 2 },
          { label: 'fev', tick: 'fev', value: 2 },
        ]}
      />,
    );
    expect(container.querySelector('path[stroke^="url("]')?.getAttribute('d')).toMatch(/^M.*C/);
    expect(screen.getByRole('group', { name: /Tempo/ })).toBeVisible();
  });
});
