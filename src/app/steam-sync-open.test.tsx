import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCatalog } from '../features/testing/fake-catalog';
import { createFakeIntegrations, integrationAccount } from '../features/testing/fake-integrations';
import { autoSyncDue } from '../features/integrations/steam-follow-up';
import { renderApp } from './test-utils';

function setup(path: string, options: Parameters<typeof createFakeIntegrations>[0]) {
  const { auth } = createFakeAuth({ ...SESSION_A });
  const fake = createFakeIntegrations(options);
  const catalog = createFakeCatalog([], {
    health: [
      { source: 'IGDB', status: 'available' },
      { source: 'STEAM', status: 'available' },
    ],
  });
  const view = renderApp(
    path,
    createFakeDependencies(auth, {}, { integrations: fake.integrations, catalog: catalog.catalog }),
  );
  return { ...view, fake };
}

const STEAM = (overrides = {}) =>
  integrationAccount({
    id: 'acc-steam',
    source: 'STEAM',
    displayName: 'Steam',
    externalAccountId: '76561198000000001',
    ...overrides,
  });

describe('sincronizar a Steam ao abrir o app (Fase 13D, ADR-064)', () => {
  it('só pede a sincronização a cada 24 horas', () => {
    const now = Date.parse('2026-12-17T12:00:00Z');
    expect(autoSyncDue(null, now)).toBe(true);
    expect(autoSyncDue('2026-12-16T11:00:00Z', now)).toBe(true);
    expect(autoSyncDue('2026-12-17T01:00:00Z', now)).toBe(false);
  });

  it('desligada por padrão: abrir o app não sincroniza', async () => {
    const { fake } = setup('/', { accounts: [STEAM({ lastSyncAt: '2026-12-01T00:00:00Z' })] });
    await waitFor(() => {
      expect(fake.integrations.listAccounts).toHaveBeenCalled();
    });
    expect(fake.integrations.steamSync).not.toHaveBeenCalled();
  });

  it('ligada e vencida: sincroniza uma vez e procura os jogos novos no IGDB', async () => {
    const { fake } = setup('/', {
      accounts: [STEAM({ syncOnOpen: true, lastSyncAt: '2026-12-01T00:00:00Z' })],
    });
    await waitFor(() => {
      expect(fake.integrations.steamSync).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(fake.integrations.igdbSearchBatch).toHaveBeenCalledWith('acc-steam');
    });
  });

  it('ligada, mas já sincronizada hoje: não repete', async () => {
    const { fake } = setup('/', {
      accounts: [STEAM({ syncOnOpen: true, lastSyncAt: new Date().toISOString() })],
    });
    await waitFor(() => {
      expect(fake.integrations.listAccounts).toHaveBeenCalled();
    });
    expect(fake.integrations.steamSync).not.toHaveBeenCalled();
  });

  it('a tela da Steam avisa das compras novas e liga a opção', async () => {
    const { fake } = setup('/configuracoes/importar', { accounts: [STEAM()] });
    const user = userEvent.setup();
    await user.click(await screen.findByText('Configurações', { selector: 'summary' }));
    expect(
      await screen.findByText(
        /Jogos que você comprar depois só aparecem aqui depois de sincronizar/,
      ),
    ).toBeVisible();
    const option = screen.getByRole('checkbox', {
      name: 'Sincronizar a Steam ao abrir o app (no máximo 1x por dia)',
    });
    expect(option).not.toBeChecked();
    await user.click(option);
    expect(fake.integrations.setSyncOnOpen).toHaveBeenCalledWith('acc-steam', true);
  });
});
