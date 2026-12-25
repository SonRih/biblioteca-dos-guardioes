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

  it('as artes são decorativas e os banners dizem o nível que os desbloqueia', async () => {
    const { container } = renderLanding();
    await screen.findByText(/O que já funciona:/);
    const images = [...container.querySelectorAll('img')];
    expect(images.length).toBeGreaterThan(0);
    expect(images.every((image) => image.alt === '')).toBe(true);
    for (const level of [4, 8, 15, 25, 40, 60]) {
      expect(screen.getByText(`Nível ${String(level)}`)).toBeVisible();
    }
  });

  it('o logo é um SVG decorativo com escudo, controle e teclas', () => {
    const { container } = render(<LogoMark />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg?.querySelectorAll('rect')).toHaveLength(3);
  });
});

describe('textos legais finais (14.3E)', () => {
  it('privacidade: responsável, contato, sem aviso de rascunho', async () => {
    renderApp('/privacidade', createFakeDependencies(createFakeAuth(null).auth));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Política de privacidade' }),
    ).toBeVisible();
    expect(screen.queryByText(/RASCUNHO/)).not.toBeInTheDocument();
    expect(screen.getByText('Richard Souza')).toBeVisible();
    expect(
      screen.getAllByRole('link', { name: 'bibliotecadosguardioes@gmail.com' })[0],
    ).toHaveAttribute('href', 'mailto:bibliotecadosguardioes@gmail.com');
    expect(screen.getByText(/Nada é vendido/)).toBeVisible();
  });

  it('termos: idade mínima de 16 anos e contato', async () => {
    renderApp('/termos', createFakeDependencies(createFakeAuth(null).auth));
    expect(await screen.findByRole('heading', { level: 1, name: 'Termos de uso' })).toBeVisible();
    expect(screen.getByText('16 anos ou mais')).toBeVisible();
    expect(screen.queryByText(/RASCUNHO/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'bibliotecadosguardioes@gmail.com' })).toBeVisible();
  });
});
