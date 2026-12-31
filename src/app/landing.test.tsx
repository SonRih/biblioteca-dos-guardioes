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
  it('responde o que é, por que é diferente e o que a pessoa ganha, com convite para criar conta', async () => {
    renderLanding();
    for (const name of ['O que é', 'Por que é diferente', 'O que você ganha']) {
      expect(await screen.findByRole('heading', { name })).toBeVisible();
    }
    expect(screen.getByText(/Steam, Playnite \(com GOG, Epic e outras lojas\)/)).toBeVisible();
    expect(screen.getByText('Sem moeda, sem loja, sem ranking')).toBeVisible();
    const signUp = screen.getAllByRole('link', { name: 'Criar minha conta' });
    expect(signUp).toHaveLength(2);
    expect(signUp[0]).toHaveAttribute('href', '/cadastrar');
  });

  it('mostra os Guardiões com o nome de cada um, e as artes são decorativas', async () => {
    const { container } = renderLanding();
    expect(await screen.findByRole('heading', { name: 'Monte o seu Guardião' })).toBeVisible();
    // Cinco nos pedestais e dois no sofá.
    expect(container.querySelectorAll('[data-boneco]')).toHaveLength(7);
    expect(screen.getByText('Rei Faminto')).toBeVisible();
    const images = [...container.querySelectorAll('img')];
    expect(images.length).toBeGreaterThan(0);
    expect(images.every((image) => image.alt === '')).toBe(true);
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
