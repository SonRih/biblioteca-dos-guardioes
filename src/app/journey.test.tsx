import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { GameDetail } from '../domain/game/types';
import { todayIn } from '../domain/journey/dates';
import type { Journey } from '../domain/journey/types';
import type { LibraryItem } from '../domain/library/library';
import { UUID_V7 } from '../shared/id';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeGame, gameDetail } from '../features/testing/fake-game';
import { completion, createFakeJourney } from '../features/testing/fake-journey';
import { createFakeIntegrations } from '../features/testing/fake-integrations';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

// Fuso da conta falsa: "hoje" das sessões é calculado nele.
const TODAY = todayIn('America/Sao_Paulo');

const DIV2 = libraryItem({
  userGameId: 'ug-div2',
  title: 'The Division 2',
  status: 'PLAYING',
  featuredSlot: 1,
  platformIds: ['p-steam'],
});

const ALAN = libraryItem({
  userGameId: 'ug-alan',
  title: 'Alan Wake',
  status: 'COMPLETED',
  completionCount: 2,
});

const ALAN_JOURNEY: Partial<Journey> = {
  completions: [
    completion({
      id: 'c-alan-2',
      completedOn: { date: '2024-03-01', precision: 'MONTH' },
      mode: 'COOP_ONLINE',
      participants: [{ id: 'p-1', name: 'Bruno' }],
      createdAt: '2024-03-20T12:00:00Z',
    }),
    completion({
      id: 'c-alan-1',
      completedOn: { date: '2015-01-01', precision: 'YEAR' },
      createdAt: '2026-10-01T12:00:00Z',
    }),
  ],
  sessions: [
    {
      id: 's-1',
      localDate: '2024-02-10',
      durationSeconds: 5400,
      platformId: 'p-steam',
      note: 'Capítulo 3',
      createdAt: '2024-02-10T23:00:00Z',
    },
  ],
  moments: [
    {
      id: 'm-1',
      type: 'MILESTONE',
      title: 'Achei todas as garrafas',
      body: null,
      occurredOn: { date: null, precision: 'UNKNOWN' },
      completionId: null,
      visibility: 'PRIVATE',
      createdAt: '2026-10-01T12:00:00Z',
    },
  ],
};

function setup(
  path: string,
  items: LibraryItem[] = [DIV2, ALAN],
  journeys: Record<string, Partial<Journey>> = { 'ug-alan': ALAN_JOURNEY },
  details: Record<string, GameDetail> = {},
  integrationOptions: Parameters<typeof createFakeIntegrations>[0] = {},
) {
  const { auth } = createFakeAuth(SESSION_A);
  const library = createFakeLibrary([], items);
  const game = createFakeGame(details);
  const journey = createFakeJourney(journeys, {
    markCompleted: (userGameId) =>
      void library.library.completeGame(userGameId, 'x', {
        date: null,
        precision: 'UNKNOWN',
      }),
    completionRemoved: (userGameId, newStatus) => {
      if (newStatus) {
        void library.library.setStatus(userGameId, 'x', newStatus.status, newStatus.holdReason);
      }
    },
  });
  const view = renderApp(
    path,
    createFakeDependencies(
      auth,
      {},
      {
        library: library.library,
        game: game.game,
        journey: journey.journey,
        integrations: createFakeIntegrations(integrationOptions).integrations,
      },
    ),
  );
  return { ...view, library, journey, user: userEvent.setup() };
}

describe('registrar sessão', () => {
  it('pela Missão atual, com hoje no fuso do usuário, e aparece na Jornada', async () => {
    const { user, journey, router } = setup('/');
    await user.click(
      await screen.findByRole('button', { name: 'Registrar sessão de The Division 2' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Registrar sessão' });
    expect(within(dialog).getByLabelText('Dia')).toHaveValue(TODAY);
    // Uma plataforma no jogo: já vem escolhida.
    expect(within(dialog).getByLabelText('Plataforma (opcional)')).toHaveValue('p-steam');

    await user.type(within(dialog).getByRole('textbox', { name: 'Horas' }), '1');
    await user.type(within(dialog).getByRole('textbox', { name: 'Minutos' }), '30');
    await user.type(
      within(dialog).getByLabelText('Nota curta (opcional)'),
      'Missão da Casa Branca',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));

    expect(journey.journey.logSession).toHaveBeenCalledWith(
      'ug-div2',
      expect.stringMatching(UUID_V7),
      {
        localDate: TODAY,
        timeZone: 'America/Sao_Paulo',
        durationSeconds: 5400,
        platformId: 'p-steam',
        note: 'Missão da Casa Branca',
      },
    );
    expect(await screen.findByText('Sessão de The Division 2 registrada.')).toBeInTheDocument();

    await router.navigate('/biblioteca/jogo/ug-div2?aba=jornada');
    expect(await screen.findByText('Missão da Casa Branca')).toBeInTheDocument();
    expect(screen.getByText(/Jogou 1 h 30 min/)).toBeInTheDocument();
  });

  it('respeita os limites do banco (1 min a 24 h) com mensagens claras', async () => {
    const { user, journey } = setup('/biblioteca/jogo/ug-div2');
    await user.click(await screen.findByRole('button', { name: 'Registrar sessão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar sessão' });

    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(
      await within(dialog).findByText('Informe quanto tempo jogou (pelo menos 1 minuto).'),
    ).toBeVisible();

    await user.type(within(dialog).getByRole('textbox', { name: 'Horas' }), '24');
    await user.type(within(dialog).getByRole('textbox', { name: 'Minutos' }), '1');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(
      await within(dialog).findByText(
        'Uma sessão vai até 24 horas. Se jogou mais, registre em dias separados.',
      ),
    ).toBeVisible();
    expect(journey.journey.logSession).not.toHaveBeenCalled();
  });

  it('desfaz a sessão otimista se o servidor recusar', async () => {
    const { user, journey } = setup('/biblioteca/jogo/ug-alan?aba=jornada');
    journey.journey.logSession.mockRejectedValueOnce(new Error('falhou'));
    const panel = await screen.findByRole('tabpanel');
    await user.click(await within(panel).findByRole('button', { name: 'Registrar sessão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar sessão' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Minutos' }), '45');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(await screen.findByText('Não foi possível salvar.')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText(/Jogou 45 min/)).not.toBeInTheDocument();
    });
  });
});

describe('aba Jornada', () => {
  it('une sessões, status, conclusões e momentos pela data do fato, com "Sem data" no fim', async () => {
    setup(
      '/biblioteca/jogo/ug-alan?aba=jornada',
      [DIV2, ALAN],
      { 'ug-alan': ALAN_JOURNEY },
      {
        'ug-alan': gameDetail({
          userGameId: 'ug-alan',
          history: [
            {
              id: 'ev-1',
              fromStatus: null,
              toStatus: 'PLAYING',
              holdReason: null,
              note: null,
              occurredAt: '2024-02-01T12:00:00Z',
              localDate: '2024-02-01',
              datePrecision: 'DAY',
            },
          ],
        }),
      },
    );
    const headings = await screen.findAllByRole('heading', { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual(['2024', '2015', 'Sem data']);

    const year2024 = screen.getByRole('region', { name: '2024' });
    const entries = within(year2024).getAllByRole('listitem');
    expect(entries[0]).toHaveTextContent('2ª — replay');
    expect(entries[0]).toHaveTextContent('só o mês');
    expect(entries[0]).toHaveTextContent('com Bruno');
    expect(entries[1]).toHaveTextContent('Jogou 1 h 30 min');
    expect(entries[2]).toHaveTextContent('Entrou na biblioteca como Jogando');

    expect(
      within(screen.getByRole('region', { name: '2015' })).getByText('1ª conclusão'),
    ).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: 'Sem data' })).getByText(
        'Marco: Achei todas as garrafas',
      ),
    ).toBeVisible();
  });

  it('apaga uma sessão com "Desfazer"', async () => {
    const { user, journey } = setup('/biblioteca/jogo/ug-alan?aba=jornada');
    await user.click(
      await screen.findByRole('button', { name: 'Apagar sessão de 10 de fev. de 2024' }),
    );
    expect(journey.journey.trashSession).toHaveBeenCalledWith('s-1');
    expect(await screen.findByText('Sessão apagada.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeInTheDocument();
  });
});

describe('aba Conclusões', () => {
  it('lista com ordinal derivado, data parcial e participantes', async () => {
    setup('/biblioteca/jogo/ug-alan?aba=conclusoes');
    expect(await screen.findByText('Concluído 2 vezes.')).toBeInTheDocument();
    const cards = screen.getAllByRole('article');
    expect(cards.map((card) => within(card).getByRole('heading').textContent)).toEqual([
      '2ª — replay',
      '1ª conclusão',
    ]);
    expect(cards[0]).toHaveTextContent('março de 2024');
    expect(cards[0]).toHaveTextContent('Co-op online');
    expect(cards[0]).toHaveTextContent('Com Bruno');
    expect(cards[1]).toHaveTextContent('2015');
    expect(cards[1]).toHaveTextContent('só o ano');
  });

  it('sugere o total da Steam como duração, sem preencher sozinho (Fase 13D)', async () => {
    const { user, journey } = setup(
      '/biblioteca/jogo/ug-alan?aba=conclusoes',
      [DIV2, ALAN],
      { 'ug-alan': ALAN_JOURNEY },
      {},
      {
        gameSources: [
          {
            source: 'STEAM',
            store: 'steam',
            playtimeSeconds: 48 * 3600,
            lastPlayedAt: null,
            syncedAt: null,
            playtime2WeeksSeconds: null,
          },
        ],
      },
    );
    await user.click(await screen.findByRole('button', { name: 'Registrar conclusão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar conclusão' });
    const hours = within(dialog).getByRole('textbox', { name: 'Horas' });
    expect(hours).toHaveValue('');
    await user.click(
      await within(dialog).findByRole('button', {
        name: 'Usar 48 h (total da Steam) como duração?',
      }),
    );
    expect(hours).toHaveValue('48');
    expect(within(dialog).queryByRole('button', { name: /Usar 48 h/ })).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Registrar conclusão' }));
    expect(journey.journey.saveCompletion).toHaveBeenCalledWith(
      'ug-alan',
      expect.stringMatching(UUID_V7),
      expect.objectContaining({ durationSeconds: 48 * 3600 }),
    );
  });

  it('registra uma conclusão completa com participantes por nome', async () => {
    const { user, journey } = setup('/biblioteca/jogo/ug-alan?aba=conclusoes');
    await user.click(await screen.findByRole('button', { name: 'Registrar conclusão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar conclusão' });
    // Honestidade (doc 04, ADR-055): observações só do dono; nota e duração vão com a conclusão.
    expect(within(dialog).getByLabelText('Observações (opcional)')).toHaveAccessibleDescription(
      'Só você vê as observações. Nota, duração e dificuldade aparecem para quem pode ver esta conclusão (hoje, só você).',
    );

    await user.click(within(dialog).getByRole('radio', { name: 'Não lembro' }));
    await user.selectOptions(within(dialog).getByLabelText('Tipo'), 'FULL');
    await user.click(within(dialog).getByRole('radio', { name: 'Co-op local' }));
    const who = within(dialog).getByLabelText('Com quem? (opcional)');
    await user.type(who, 'Ana{Enter}');
    await user.type(who, 'ana{Enter}');
    expect(await within(dialog).findByText('Esse nome já está na lista.')).toBeVisible();
    await user.clear(who);
    await user.type(who, 'Caio');
    await user.type(within(dialog).getByRole('textbox', { name: 'Horas' }), '12');
    // Dificuldade (14.3A): sugestões prontas e texto livre.
    await user.click(within(dialog).getByRole('button', { name: 'Difícil' }));
    expect(within(dialog).getByLabelText('Dificuldade (opcional)')).toHaveValue('Difícil');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar conclusão' }));

    expect(journey.journey.saveCompletion).toHaveBeenCalledWith(
      'ug-alan',
      expect.stringMatching(UUID_V7),
      {
        completedOn: { date: null, precision: 'UNKNOWN' },
        kind: 'FULL',
        mode: 'COOP_LOCAL',
        platformId: null,
        durationSeconds: 12 * 3600,
        rating: null,
        difficulty: 'Difícil',
        notes: null,
        visibility: null,
        participants: ['Ana', 'Caio'],
        friendIds: [],
        markCompleted: false,
      },
    );
    expect(await screen.findByText('Concluído 3 vezes.')).toBeInTheDocument();
  });

  it('edita uma conclusão sem tocar nas outras', async () => {
    const { user, journey } = setup('/biblioteca/jogo/ug-alan?aba=conclusoes');
    await user.click(await screen.findByRole('button', { name: 'Editar 1ª conclusão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar conclusão' });
    await user.selectOptions(within(dialog).getByLabelText('Nota (opcional)'), '9');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar conclusão' }));
    expect(journey.journey.saveCompletion).toHaveBeenCalledWith(
      'ug-alan',
      'c-alan-1',
      expect.objectContaining({
        rating: 9,
        completedOn: { date: '2015-01-01', precision: 'YEAR' },
      }),
    );
  });

  it('apagar a última conclusão de um jogo Concluído exige o novo status', async () => {
    const single = libraryItem({
      userGameId: 'ug-gh',
      title: 'Green Hell',
      status: 'COMPLETED',
      completionCount: 1,
    });
    const { user, journey } = setup('/biblioteca/jogo/ug-gh?aba=conclusoes', [single], {
      'ug-gh': { completions: [completion({ id: 'c-gh' })] },
    });
    await user.click(await screen.findByRole('button', { name: 'Apagar 1ª conclusão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Apagar a única conclusão?' });
    expect(journey.journey.trashCompletion).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('radio', { name: 'Pausado' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Dando um tempo' }));
    await user.click(within(dialog).getByRole('button', { name: 'Apagar e mudar status' }));
    expect(journey.journey.trashCompletion).toHaveBeenCalledWith('c-gh', {
      status: 'ON_HOLD',
      holdReason: 'TAKING_BREAK',
    });
    expect(await screen.findByText('Pausado · Dando um tempo')).toBeInTheDocument();
  });

  it('apagar uma de várias conclusões vai direto para a lixeira', async () => {
    const { user, journey } = setup('/biblioteca/jogo/ug-alan?aba=conclusoes');
    await user.click(await screen.findByRole('button', { name: 'Apagar 2ª — replay' }));
    expect(journey.journey.trashCompletion).toHaveBeenCalledWith('c-alan-2', undefined);
    expect(await screen.findByText('Conclusão apagada.')).toBeInTheDocument();
  });

  it('replay: rejogar e concluir de novo cria nova conclusão sem tocar nas anteriores', async () => {
    const story = libraryItem({
      userGameId: 'ug-gh',
      title: 'Green Hell',
      status: 'PLAYING',
      completionCount: 1,
    });
    const { user, journey } = setup('/biblioteca/jogo/ug-gh?aba=conclusoes', [story], {
      'ug-gh': { completions: [completion({ id: 'c-gh' })] },
    });
    expect(await screen.findByText('Rejogando')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Registrar conclusão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar conclusão' });
    // ADR-083: jogo não Concluído vira Concluído com a nova conclusão, sem opção de desmarcar.
    expect(
      within(dialog).queryByRole('checkbox', { name: /Marcar o jogo como Concluído/ }),
    ).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Registrar conclusão' }));

    expect(journey.journey.saveCompletion).toHaveBeenCalledWith(
      'ug-gh',
      expect.not.stringMatching('c-gh'),
      expect.objectContaining({ markCompleted: true }),
    );
    expect(await screen.findByText('2ª — replay')).toBeInTheDocument();
    expect(screen.getByText('1ª conclusão')).toBeInTheDocument();
    expect(await screen.findByText(/zerado 2 vezes/)).toBeInTheDocument();
  });
});

describe('progresso declarado', () => {
  it('salva 0–100 e não muda o status', async () => {
    const { user, library } = setup('/biblioteca/jogo/ug-div2');
    await user.click(await screen.findByRole('button', { name: 'Informar progresso' }));
    const field = await screen.findByLabelText('Progresso (opcional)');
    await user.type(field, '140');
    await user.click(screen.getByRole('button', { name: 'Salvar progresso' }));
    expect(await screen.findByText('Use um número de 0 a 100, ou deixe em branco.')).toBeVisible();

    await user.clear(field);
    await user.type(field, '40');
    await user.click(screen.getByRole('button', { name: 'Salvar progresso' }));
    expect(await screen.findByText('Progresso 40% salvo.')).toBeInTheDocument();
    expect(library.library.setStatus).not.toHaveBeenCalled();
  });
});
