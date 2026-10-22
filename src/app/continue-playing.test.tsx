import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { continuePlaying } from '../domain/library/library';
import type { LibraryItem } from '../domain/library/library';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

const DIV2 = libraryItem({
  userGameId: 'ug-div2',
  title: 'The Division 2',
  status: 'PLAYING',
  lastSessionOn: '2026-10-20',
  statusChangedAt: '2026-01-10T12:00:00Z',
});
const CREW = libraryItem({
  userGameId: 'ug-crew',
  title: 'The Crew Motorfest',
  status: 'PLAYING',
  lastSessionOn: '2026-10-21',
  statusChangedAt: '2026-03-10T12:00:00Z',
});
const SOS = libraryItem({
  userGameId: 'ug-sos',
  title: 'SOS OPS!',
  status: 'PLAYING',
  lastSessionOn: null,
  statusChangedAt: '2026-10-15T12:00:00Z',
});
const BL2 = libraryItem({
  userGameId: 'ug-bl2',
  title: 'Borderlands 2',
  status: 'ON_HOLD',
  holdReason: 'WAITING_GROUP',
  lastSessionOn: '2026-10-22',
});
const BACKLOG = [
  libraryItem({
    userGameId: 'ug-dl',
    title: 'Dying Light',
    status: 'BACKLOG',
    statusChangedAt: '2025-01-01T00:00:00Z',
  }),
  libraryItem({
    userGameId: 'ug-l4d',
    title: 'Left 4 Dead 2',
    status: 'BACKLOG',
    statusChangedAt: '2024-01-01T00:00:00Z',
  }),
];

function setup(items: LibraryItem[]) {
  const { auth } = createFakeAuth(SESSION_A);
  const { library } = createFakeLibrary([], items);
  return renderApp('/', createFakeDependencies(auth, {}, { library }));
}

describe('continuar jogando (domínio)', () => {
  it('só Jogando, pela última sessão; sem sessão, pela última mudança de status', () => {
    expect(continuePlaying([DIV2, BL2, SOS, CREW]).map((item) => item.title)).toEqual([
      'The Crew Motorfest',
      'The Division 2',
      'SOS OPS!',
    ]);
  });
});

describe('Início: Continuar jogando (Fase 8.5B)', () => {
  it('capas em destaque com a última sessão e "Iniciar sessão"', async () => {
    setup([DIV2, BL2, SOS, CREW]);
    const strip = await screen.findByRole('region', { name: 'Continuar jogando' });
    const items = within(strip).getAllByRole('listitem');
    expect(items.map((item) => within(item).getByRole('link', { name: /./ }).textContent)).toEqual([
      'The Crew Motorfest',
      'The Division 2',
      'SOS OPS!',
    ]);
    expect(items[2]).toHaveTextContent('Ainda sem sessão');
    expect(
      within(strip).getByRole('button', { name: 'Iniciar sessão de The Crew Motorfest' }),
    ).toBeVisible();
    // Borderlands 2 está pausado (esperando o grupo): não entra.
    expect(within(strip).queryByText('Borderlands 2')).toBeNull();
  });

  it('vazio: sugere escolher o próximo do backlog', async () => {
    setup([BL2, ...BACKLOG]);
    const strip = await screen.findByRole('region', { name: 'Continuar jogando' });
    expect(within(strip).getByText('Nenhum jogo em andamento agora.')).toBeVisible();
    expect(
      within(strip)
        .getAllByRole('link', { name: /^Abrir / })
        .map((link) => link.getAttribute('aria-label')),
    ).toEqual(['Abrir Left 4 Dead 2', 'Abrir Dying Light']);
    expect(within(strip).getByRole('link', { name: 'Ver todo o backlog' })).toHaveAttribute(
      'href',
      '/biblioteca?status=BACKLOG',
    );
  });

  it('biblioteca vazia: convida a adicionar um jogo', async () => {
    setup([]);
    const strip = await screen.findByRole('region', { name: 'Continuar jogando' });
    expect(within(strip).getByRole('link', { name: 'Adicionar um jogo' })).toBeVisible();
  });
});
