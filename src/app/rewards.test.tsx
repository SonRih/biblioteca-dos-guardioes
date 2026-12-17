import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAccount } from '../features/testing/fake-account';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { achievement, createFakeProgress, reward } from '../features/testing/fake-progress';
import { createFakePublicProfiles } from '../features/testing/fake-public-profile';
import { renderApp } from './test-utils';

const REWARDS = [
  reward(),
  reward({
    id: 'r-title-squad',
    key: 'TITLE_SQUAD_BRONZE',
    name: 'Parceiro de Squad',
    unlockLevel: null,
    unlockAchievement: 'Squad',
    unlockTier: 'BRONZE',
  }),
  reward({
    id: 'r-title-75',
    key: 'TITLE_LEVEL_75',
    name: 'Guardião Ancestral',
    unlockLevel: 75,
    unlockedAt: null,
  }),
  reward({
    id: 'r-border-3',
    key: 'BORDER_LEVEL_3',
    type: 'AVATAR_BORDER',
    name: 'Moldura Grafite',
    assetRef: 'border-graphite',
    unlockLevel: 3,
  }),
  reward({
    id: 'r-border-10',
    key: 'BORDER_LEVEL_10',
    type: 'AVATAR_BORDER',
    name: 'Moldura Bronze',
    assetRef: 'border-bronze',
    unlockLevel: 10,
    unlockedAt: null,
  }),
  reward({
    id: 'r-banner-4',
    key: 'BANNER_LEVEL_4',
    type: 'PROFILE_BANNER',
    name: 'Banner Grafite',
    assetRef: 'banner-graphite',
    unlockLevel: 4,
  }),
  reward({
    id: 'r-banner-15',
    key: 'BANNER_LEVEL_15',
    type: 'PROFILE_BANNER',
    name: 'Banner Biblioteca',
    assetRef: 'banner-library',
    unlockLevel: 15,
    unlockedAt: null,
  }),
];

const SQUAD = achievement();

function setup() {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeProgress(undefined, [], [SQUAD], REWARDS);
  const view = renderApp(
    '/configuracoes/perfil',
    createFakeDependencies(auth, {}, { progress: fake.progress }),
  );
  return { ...view, fake, user: userEvent.setup() };
}

describe('Título, moldura, banner e vitrine (Fase 8C)', () => {
  it('só oferece o desbloqueado e mostra o próximo; equipar passa pelo banco', async () => {
    const { fake, user } = setup();
    const region = await screen.findByRole('region', { name: 'Título, moldura, banner e vitrine' });
    const title = await within(region).findByLabelText('Título');
    expect(
      within(title)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Sem título', 'Guardião Iniciante', 'Parceiro de Squad']);
    expect(title).toHaveAccessibleDescription('Próximo: Guardião Ancestral (nível 75).');

    await user.selectOptions(title, 'r-title-squad');
    await waitFor(() => {
      expect(fake.progress.equipReward).toHaveBeenCalledWith('TITLE', 'r-title-squad');
    });
    expect(await screen.findByText('Título salvo.')).toBeVisible();

    await user.selectOptions(within(region).getByLabelText('Moldura da foto'), 'r-border-3');
    await waitFor(() => {
      expect(fake.progress.equipReward).toHaveBeenCalledWith('AVATAR_BORDER', 'r-border-3');
    });
  });

  it('banner: só oferece o desbloqueado, mostra o próximo e equipa pelo banco', async () => {
    const { fake, user } = setup();
    const region = await screen.findByRole('region', { name: 'Título, moldura, banner e vitrine' });
    const banner = await within(region).findByLabelText('Banner do perfil');
    expect(
      within(banner)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Sem banner', 'Banner Grafite']);
    expect(banner).toHaveAccessibleDescription('Próximo: Banner Biblioteca (nível 15).');

    await user.selectOptions(banner, 'r-banner-4');
    await waitFor(() => {
      expect(fake.progress.equipReward).toHaveBeenCalledWith('PROFILE_BANNER', 'r-banner-4');
    });
  });

  it('o banco recusa banner não desbloqueado (o cliente não escolhe por conta própria)', async () => {
    const fake = createFakeProgress(undefined, [], [], REWARDS);
    await expect(fake.progress.equipReward('PROFILE_BANNER', 'r-banner-15')).rejects.toThrow(
      'recompensa não desbloqueada',
    );
    await expect(fake.progress.equipReward('TITLE', 'r-banner-4')).rejects.toThrow();
  });

  it('vitrine: escolhe medalhas obtidas e salva na ordem', async () => {
    const { fake, user } = setup();
    const region = await screen.findByRole('region', { name: 'Título, moldura, banner e vitrine' });
    await user.click(await within(region).findByRole('checkbox', { name: /Squad Bronze/ }));
    await user.click(within(region).getByRole('button', { name: 'Salvar vitrine' }));
    await waitFor(() => {
      expect(fake.progress.setShowcase).toHaveBeenCalledWith(['u-squad-b']);
    });
    expect(await screen.findByText('Vitrine salva.')).toBeVisible();
  });

  it('vitrine: só o maior tier de cada medalha; a escolha antiga de tier menor passa para o maior', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const squadSilver = achievement({
      value: 6,
      tiers: [
        { tier: 'BRONZE', threshold: 1, unlockedAt: '2026-10-20T15:00:00Z', unlockId: 'u-squad-b' },
        { tier: 'SILVER', threshold: 5, unlockedAt: '2026-11-02T15:00:00Z', unlockId: 'u-squad-s' },
        { tier: 'GOLD', threshold: 15, unlockedAt: null, unlockId: null },
      ],
    });
    const fake = createFakeProgress(undefined, [], [squadSilver], REWARDS);
    const profiles = createFakePublicProfiles(
      {},
      {},
      {},
      {},
      {
        session: {
          [SESSION_A.userId]: [
            {
              unlockId: 'u-squad-b',
              key: 'SQUAD',
              name: 'Squad',
              icon: 'squad',
              tier: 'BRONZE',
              description: 'Zerou 1 jogo em co-op',
              unlockedAt: '2026-10-20T15:00:00Z',
            },
          ],
        },
      },
    );
    renderApp(
      '/configuracoes/perfil',
      createFakeDependencies(auth, {}, { progress: fake.progress, publicProfile: profiles.port }),
    );
    const user = userEvent.setup();
    const region = await screen.findByRole('region', { name: 'Título, moldura, banner e vitrine' });
    const silver = await within(region).findByRole('checkbox', { name: /Squad Prata/ });
    expect(silver).toBeChecked();
    expect(within(region).queryByRole('checkbox', { name: /Squad Bronze/ })).toBeNull();
    await user.click(within(region).getByRole('button', { name: 'Salvar vitrine' }));
    await waitFor(() => {
      expect(fake.progress.setShowcase).toHaveBeenCalledWith(['u-squad-s']);
    });
  });

  it('cabeçalho e perfil mostram o título e a borda equipados', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { account } = createFakeAccount();
    const base = await account.getAccount();
    account.getAccount.mockResolvedValue({
      ...base,
      profile: { ...base.profile, title: 'Parceiro de Squad', border: 'border-graphite' },
    });
    renderApp('/perfil', createFakeDependencies(auth, {}, { account }));
    expect(await screen.findByText('Parceiro de Squad')).toBeVisible();
    await waitFor(() => {
      expect(document.querySelectorAll('[data-border="border-graphite"]').length).toBeGreaterThan(
        0,
      );
    });
  });
});

describe('perfil público: vitrine (Fase 8C)', () => {
  const ANA = {
    id: 'user-ana',
    username: 'ana',
    displayName: 'Ana Guardiã',
    avatarPath: null,
    bio: { visible: true as const, text: null },
    title: 'Parceiro de Squad',
    border: 'border-bronze',
  };
  const MEDAL = {
    unlockId: 'u-squad-b',
    key: 'SQUAD',
    name: 'Squad',
    icon: 'squad',
    tier: 'BRONZE' as const,
    description: 'Zerou 1 jogo em co-op',
    unlockedAt: '2026-10-20T15:00:00Z',
  };

  it('com a seção Medalhas visível: vitrine, título e borda', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles(
      { session: { ana: ANA } },
      {},
      {},
      {},
      {
        session: { 'user-ana': [MEDAL] },
      },
    );
    renderApp('/u/ana', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    const showcase = await screen.findByRole('region', { name: 'Vitrine' });
    expect(within(showcase).getByText('Squad Bronze')).toBeVisible();
    expect(within(showcase).getByText('Zerou 1 jogo em co-op')).toBeVisible();
    expect(screen.getByText('Parceiro de Squad')).toBeVisible();
    expect(document.querySelector('[data-border="border-bronze"]')).not.toBeNull();
    const sections = screen.getByRole('list', { name: 'Outras seções' });
    expect(within(sections).queryByText('Medalhas')).toBeNull();
  });

  it('o banner equipado aparece no cabeçalho do perfil público', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles({
      session: { ana: { ...ANA, banner: 'banner-gold' } },
    });
    renderApp('/u/ana', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    await screen.findByRole('heading', { level: 1, name: 'Ana Guardiã' });
    expect(document.querySelector('[data-banner="banner-gold"]')).not.toBeNull();
  });

  it('sem banner liberado (a RLS não devolveu): fundo padrão, sem arte', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles({ session: { ana: ANA } });
    renderApp('/u/ana', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    await screen.findByRole('heading', { level: 1, name: 'Ana Guardiã' });
    expect(document.querySelector('[data-banner="default"]')).not.toBeNull();
  });

  it('banner desconhecido (arte que o app não tem) cai no fundo padrão', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles({
      session: { ana: { ...ANA, banner: 'banner-de-outro-mundo' } },
    });
    renderApp('/u/ana', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    await screen.findByRole('heading', { level: 1, name: 'Ana Guardiã' });
    expect(document.querySelector('[data-banner="default"]')).not.toBeNull();
  });

  it('vitrine salva com dois tiers da mesma medalha mostra só o maior', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles(
      { session: { ana: ANA } },
      {},
      {},
      {},
      {
        session: {
          'user-ana': [
            MEDAL,
            {
              ...MEDAL,
              unlockId: 'u-squad-s',
              tier: 'SILVER',
              description: 'Zerou 5 jogos em co-op',
            },
          ],
        },
      },
    );
    renderApp('/u/ana', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    const showcase = await screen.findByRole('region', { name: 'Vitrine' });
    expect(within(showcase).getAllByRole('listitem')).toHaveLength(1);
    expect(within(showcase).getByText('Squad Prata')).toBeVisible();
  });

  it('com "Só eu" (o banco não devolve nada): sem vitrine, só o espaço reservado', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles({ session: { ana: ANA } });
    renderApp('/u/ana', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    await screen.findByRole('heading', { level: 1, name: 'Ana Guardiã' });
    await waitFor(() => {
      expect(profiles.port.getShowcase).toHaveBeenCalledWith('user-ana', 'session');
    });
    expect(screen.queryByRole('region', { name: 'Vitrine' })).toBeNull();
    expect(
      within(screen.getByRole('list', { name: 'Outras seções' })).getByText('Medalhas'),
    ).toBeVisible();
  });
});
