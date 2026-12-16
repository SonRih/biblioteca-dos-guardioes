import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies } from '../features/testing/fake-auth';
import { LogoMark } from '../shared/ui/Logo';
import { renderApp } from './test-utils';

function renderLanding() {
  const { auth } = createFakeAuth(null);
  return renderApp('/', createFakeDependencies(auth));
}

describe('landing e logo (Fase 11.1B)', () => {
  it('o texto "O que já funciona" reflete o estado real, sem Hall da Fama', async () => {
    renderLanding();
    const note = (await screen.findByText(/O que já funciona:/)).closest('p');
    expect(note).toHaveTextContent('Tenho esse jogo?');
    expect(note).toHaveTextContent('sessões com pausa');
    expect(note).toHaveTextContent('Zerados');
    expect(note).toHaveTextContent('uso sem internet');
    expect(note).toHaveTextContent(
      'importação do Playnite (GOG, Epic e outras lojas), sincronização com a Steam e planilha de zerados',
    );
    expect(note).not.toHaveTextContent('Hall da Fama');
    expect(note).not.toHaveTextContent('Ainda não há uso sem internet');
  });

  it('a ilustração é decorativa e não usa texto de marcas', async () => {
    const { container } = renderLanding();
    await screen.findByText(/O que já funciona:/);
    const shelf = container.querySelector('svg[viewBox="0 0 560 450"]');
    expect(shelf).not.toBeNull();
    expect(shelf).toHaveAttribute('aria-hidden', 'true');
    expect(shelf?.textContent).toBe('');
  });

  it('o logo é um SVG decorativo com escudo, controle e teclas', () => {
    const { container } = render(<LogoMark />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg?.querySelectorAll('rect')).toHaveLength(3);
  });
});
