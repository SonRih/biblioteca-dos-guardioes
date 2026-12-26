import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CampaignRibbon } from '../features/festive/CampaignRibbon';
import { CareNote } from '../features/festive/CareNote';
import { setEffectsPrefs } from '../shared/fx/prefs';

const today = vi.hoisted(() => ({ value: '2027-09-10' }));
const session = vi.hoisted(() => ({ status: 'authenticated' }));
vi.mock('../features/festive/use-festive', () => ({ useToday: () => today.value }));
vi.mock('../features/auth/session-context', () => ({ useSessionState: () => session }));

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  setEffectsPrefs({ decor: true });
});

describe('Setembro Amarelo (ADR-108)', () => {
  it('mostra com quem falar; fechada, só volta no ano seguinte', async () => {
    today.value = '2027-09-10';
    const note = render(<CareNote />);
    expect(screen.getByRole('link', { name: 'Ligar para o CVV: 188' })).toHaveAttribute(
      'href',
      'tel:188',
    );
    expect(screen.getByRole('link', { name: 'Conversar por chat' })).toHaveAttribute(
      'href',
      'https://cvv.org.br/chat',
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Fechar' }));
    await waitFor(() => {
      expect(note.container).toBeEmptyDOMElement();
    });
    note.unmount();
    expect(render(<CareNote />).container).toBeEmptyDOMElement();
    today.value = '2028-09-01';
    render(<CareNote />);
    expect(screen.getByRole('heading', { name: 'Setembro Amarelo' })).toBeInTheDocument();
  });

  it('fora de setembro não aparece', () => {
    today.value = '2027-10-01';
    expect(render(<CareNote />).container).toBeEmptyDOMElement();
  });
});

describe('laços de outubro e novembro', () => {
  it('cada mês tem o seu, e os enfeites desligados tiram o laço', () => {
    today.value = '2027-10-15';
    const { rerender, container } = render(<CampaignRibbon small={false} />);
    expect(screen.getByRole('img', { name: 'Laço do Outubro Rosa' })).toBeInTheDocument();
    today.value = '2027-11-15';
    rerender(<CampaignRibbon small={false} key="nov" />);
    expect(screen.getByRole('img', { name: 'Laço do Novembro Azul' })).toBeInTheDocument();
    today.value = '2027-09-15';
    rerender(<CampaignRibbon small={false} key="set" />);
    expect(container).toBeEmptyDOMElement();
    setEffectsPrefs({ decor: false });
    today.value = '2027-10-15';
    rerender(<CampaignRibbon small={false} key="sem" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('quem visita sem entrar na conta vê pela data do aparelho', () => {
    session.status = 'anonymous';
    vi.useFakeTimers({ now: new Date('2027-10-15T15:00:00Z') });
    today.value = '2027-01-01';
    render(<CampaignRibbon small={false} />);
    expect(screen.getByRole('img', { name: 'Laço do Outubro Rosa' })).toBeInTheDocument();
    vi.useRealTimers();
    session.status = 'authenticated';
  });
});
