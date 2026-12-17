import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { accountAge } from '../features/integrations/steam-follow-up';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCatalog } from '../features/testing/fake-catalog';
import {
  createFakeIntegrations,
  integrationAccount,
  reviewEntry,
} from '../features/testing/fake-integrations';
import { renderApp } from './test-utils';

function setup(options: Parameters<typeof createFakeIntegrations>[0]) {
  const { auth } = createFakeAuth({ ...SESSION_A });
  const fake = createFakeIntegrations(options);
  const catalog = createFakeCatalog([], {
    health: [
      { source: 'IGDB', status: 'available' },
      { source: 'STEAM', status: 'available' },
    ],
  });
  renderApp(
    '/configuracoes/importar',
    createFakeDependencies(auth, {}, { integrations: fake.integrations, catalog: catalog.catalog }),
  );
  return fake;
}

describe('demos e programas na importação (Fase 14A)', () => {
  it('"Importar como demo" aparece só para entradas sem par que a fonte marca como demo', async () => {
    const fake = setup({
      accounts: [integrationAccount({ source: 'STEAM', externalAccountId: '76561198000000001' })],
      entries: [
        reviewEntry({
          id: 'd1',
          title: 'Dead as Disco Demo',
          matchStatus: 'NONE',
          game: null,
          appType: 'DEMO',
          playtimeSeconds: 46800,
        }),
        reviewEntry({ id: 'd2', title: 'Jogo Obscuro', matchStatus: 'NONE', game: null }),
      ],
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('tab', { name: /sem par/i }));
    expect(await screen.findByText('Dead as Disco Demo')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Importar como demo' })).toHaveLength(1);
    expect(screen.getAllByText('Demo').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Importar como demo' }));
    expect(fake.integrations.resolveEntry).toHaveBeenCalledWith('d1', 'create_demo', undefined);
  });

  it('mostra o nível e a idade da conta Steam, sem inventar precisão', async () => {
    setup({
      accounts: [
        integrationAccount({
          source: 'STEAM',
          externalAccountId: '76561198000000001',
          steamLevel: 10,
          steamAccountCreatedAt: '2014-01-01T00:00:00Z',
        }),
      ],
      entries: [],
    });
    expect(await screen.findByText(/Steam · nível 10 · conta com \d+ anos/)).toBeInTheDocument();
  });

  it('idade da conta', () => {
    const now = Date.parse('2026-12-17T12:00:00Z');
    expect(accountAge('2016-12-01T00:00:00Z', now)).toBe('10 anos');
    expect(accountAge('2025-11-01T00:00:00Z', now)).toBe('1 ano');
    expect(accountAge('2026-06-01T00:00:00Z', now)).toBe('6 meses');
    expect(accountAge('2026-12-10T00:00:00Z', now)).toBe('menos de 1 mês');
    expect(accountAge('2030-01-01T00:00:00Z', now)).toBe('menos de 1 mês');
  });
});
