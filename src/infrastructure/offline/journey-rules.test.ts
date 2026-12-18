import 'fake-indexeddb/auto';

import { describe, expect, it, vi } from 'vitest';

import type { LibraryItem } from '../../domain/library/library';
import { LibraryFailure } from '../../domain/library/types';
import type { CompletionInput, Journey } from '../../domain/journey/types';
import type { AppSupabaseClient } from '../supabase/client';
import { createRegistry } from './decorate';
import { createOfflineEngine, type PullPage, type Rebaser } from './engine';
import { JOURNEY_DUPLICATE_OK, createJourneyOffline } from './journey-rules';
import { manualConnectivity } from './network';

const UG = '0190aaaa-0000-7000-8000-000000000001';

const item = (over: Partial<LibraryItem> = {}): LibraryItem => ({
  userGameId: UG,
  gameId: 'g1',
  title: 'Hades',
  coverUrl: null,
  bannerUrl: null,
  firstRelease: { date: null, precision: 'UNKNOWN' },
  isManual: false,
  status: 'PLAYING',
  holdReason: null,
  statusNote: null,
  statusChangedAt: '2026-12-01T00:00:00Z',
  trackingMode: 'STORY',
  featuredSlot: null,
  favorite: false,
  rating: null,
  completionRatingAvg: null,
  completionRatingCount: 0,
  progressPercent: null,
  visibility: 'PRIVATE',
  platformIds: [],
  genreIds: [],
  completionCount: 0,
  playtimeSeconds: 0,
  lastSessionOn: null,
  lastActivityAt: '2026-12-01T00:00:00Z',
  createdAt: '2026-12-01T00:00:00Z',
  ...over,
});

const emptyJourney = (): Journey => ({
  userGameId: UG,
  sessions: [],
  completions: [],
  moments: [],
  captures: [],
  achievements: [],
});

let counter = 0;
function setup(rpcResult: unknown = { result: 'APPLIED', row_version: 5 }) {
  const connectivity = manualConnectivity(true);
  const registry = createRegistry();
  const rebasers: Record<string, Rebaser> = {};
  const rpc = vi.fn<(name: string, args: unknown) => Promise<{ data: unknown; error: null }>>(() =>
    Promise.resolve({ data: rpcResult, error: null }),
  );
  const client = { rpc } as unknown as AppSupabaseClient;
  const serverRows: PullPage['rows'] = [
    {
      t: 'user_games',
      r: { id: UG, status: 'PLAYING', row_version: 3, rating: null },
      seq: 1,
    },
  ];
  const engine = createOfflineEngine({
    connectivity,
    executors: registry.executors,
    rebasers,
    duplicateIsOk: JOURNEY_DUPLICATE_OK,
    pull: () => Promise.resolve({ rows: serverRows, cursor: 1, hasMore: false }),
    describeError: () => 'erro',
    isDuplicate: (e) => e instanceof LibraryFailure && e.code === 'already_in_library',
    random: () => 1,
    setTimer: () => 0,
    clearTimer: () => undefined,
  });
  const onlineLibrary = {
    listMyLibrary: vi.fn(() => Promise.resolve([item()])),
    listPlatforms: vi.fn(() => Promise.resolve([])),
    listGenres: vi.fn(() => Promise.resolve([])),
    searchGames: vi.fn(() => Promise.resolve([])),
    setStatus: vi.fn(() => Promise.resolve()),
    addToLibrary: vi.fn(() => Promise.resolve(UG)),
    trash: vi.fn(() => Promise.resolve('batch-1')),
    createManualGame: vi.fn(() => Promise.resolve()),
  };
  const onlineJourney = {
    getJourney: vi.fn(() => Promise.resolve(emptyJourney())),
    listHallOfFame: vi.fn(() => Promise.resolve([])),
    saveCompletion: vi.fn(() => Promise.resolve()),
  };
  const onlineData = { restoreBatch: vi.fn(() => Promise.resolve()) };
  const offline = createJourneyOffline(
    {
      library: onlineLibrary as never,
      game: {} as never,
      journey: onlineJourney as never,
      data: onlineData as never,
    },
    client,
    engine,
    registry,
    rebasers,
  );
  counter += 1;
  const user = `u-${String(counter)}-${String(Date.now())}`;
  return { engine, connectivity, rpc, offline, onlineLibrary, onlineData, user, serverRows };
}

const completion = (over: Partial<CompletionInput> = {}): CompletionInput => ({
  completedOn: { date: '2026-12-15', precision: 'DAY' },
  kind: 'MAIN',
  mode: 'SOLO',
  platformId: null,
  durationSeconds: null,
  rating: null,
  notes: null,
  visibility: null,
  participants: [],
  friendIds: null,
  markCompleted: true,
  ...over,
});

describe('jornada offline', () => {
  it('muda o status offline: efeito otimista agora, envio com a base do espelho depois', async () => {
    const t = setup();
    await t.engine.setUser(t.user);
    await t.offline.library.listMyLibrary();
    t.connectivity.set(false);

    await t.offline.library.setStatus(UG, 'evt-1', 'ON_HOLD', 'WAITING_GROUP');
    expect(t.onlineLibrary.setStatus).not.toHaveBeenCalled();
    const [shown] = await t.offline.library.listMyLibrary();
    expect(shown?.status).toBe('ON_HOLD');
    expect(shown?.holdReason).toBe('WAITING_GROUP');
    expect(t.engine.getSnapshot().pending).toBe(1);

    t.connectivity.set(true);
    await t.engine.syncNow();
    expect(t.rpc).toHaveBeenCalledWith(
      'sync_set_status',
      expect.objectContaining({
        p_event_id: 'evt-1',
        p_status: 'ON_HOLD',
        p_expected_status: 'PLAYING',
      }),
    );
    expect(t.engine.getSnapshot().pending).toBe(0);
  });

  it('status mudado nos dois aparelhos vira conflito e "manter a minha" reenvia com a nova base', async () => {
    const t = setup({
      result: 'CONFLICT',
      row_version: 9,
      conflicts: { status: { base: 'PLAYING', mine: 'DROPPED', server: 'COMPLETED' } },
    });
    await t.engine.setUser(t.user);
    await t.offline.library.listMyLibrary();
    t.connectivity.set(false);
    await t.offline.library.setStatus(UG, 'evt-2', 'DROPPED', null);
    t.connectivity.set(true);
    await t.engine.syncNow();

    const [held] = await t.engine.listItems();
    expect(held?.state).toBe('CONFLICT');
    expect(held?.conflict?.fields[0]).toMatchObject({ mine: 'DROPPED', server: 'COMPLETED' });
    expect(t.engine.getSnapshot().conflicts).toBe(1);

    t.rpc.mockResolvedValue({ data: { result: 'APPLIED', row_version: 10 }, error: null });
    await t.engine.resolveConflict(held?.id ?? 0, 'MINE');
    await t.engine.syncNow();
    const lastCall = t.rpc.mock.calls.at(-1);
    expect(lastCall?.[1]).toMatchObject({ p_expected_status: 'COMPLETED', p_status: 'DROPPED' });
    expect(await t.engine.listItems()).toEqual([]);
  });

  it('"manter a do servidor" descarta a mudança local', async () => {
    const t = setup({
      result: 'CONFLICT',
      row_version: 9,
      conflicts: { status: { base: 'PLAYING', mine: 'DROPPED', server: 'COMPLETED' } },
    });
    await t.engine.setUser(t.user);
    await t.offline.library.listMyLibrary();
    t.connectivity.set(false);
    await t.offline.library.setStatus(UG, 'evt-3', 'DROPPED', null);
    t.connectivity.set(true);
    await t.engine.syncNow();
    const [held] = await t.engine.listItems();
    await t.engine.resolveConflict(held?.id ?? 0, 'SERVER');
    expect(await t.engine.listItems()).toEqual([]);
    const [shown] = await t.offline.library.listMyLibrary();
    expect(shown?.status).toBe('PLAYING');
  });

  it('conclusão offline com participante por nome fica na fila e aparece na jornada', async () => {
    const t = setup();
    await t.engine.setUser(t.user);
    await t.offline.journey.getJourney(UG);
    await t.offline.library.listMyLibrary();
    t.connectivity.set(false);

    await t.offline.journey.saveCompletion(UG, 'c-1', completion({ participants: ['Bruno'] }));
    const journey = await t.offline.journey.getJourney(UG);
    expect(journey.completions[0]?.participants[0]?.name).toBe('Bruno');
    const [shown] = await t.offline.library.listMyLibrary();
    expect(shown?.status).toBe('COMPLETED');
    expect(t.engine.getSnapshot().pending).toBe(1);
  });

  it('marcar amigo cadastrado exige conexão (é social)', async () => {
    const t = setup();
    await t.engine.setUser(t.user);
    t.connectivity.set(false);
    await expect(
      t.offline.journey.saveCompletion(UG, 'c-2', completion({ friendIds: ['amiga'] })),
    ).rejects.toBeInstanceOf(LibraryFailure);
    expect(t.engine.getSnapshot().pending).toBe(0);
  });

  it('exclusão offline devolve um lote local e desfazer só descarta a entrada', async () => {
    const t = setup();
    await t.engine.setUser(t.user);
    await t.offline.library.listMyLibrary();
    t.connectivity.set(false);

    const batch = await t.offline.library.trash(UG);
    expect(batch.startsWith('offline:')).toBe(true);
    expect(await t.offline.library.listMyLibrary()).toEqual([]);

    await t.offline.data.restoreBatch(batch);
    expect(t.onlineData.restoreBatch).not.toHaveBeenCalled();
    expect(t.engine.getSnapshot().pending).toBe(0);
    expect(await t.offline.library.listMyLibrary()).toHaveLength(1);
  });

  it('jogo adicionado offline aparece na biblioteca com os dados conhecidos', async () => {
    const t = setup();
    await t.engine.setUser(t.user);
    await t.engine.saveRead('game-info:g9', {
      title: 'Celeste',
      coverUrl: null,
      firstRelease: { date: '2018-01-25', precision: 'DAY' },
      isManual: false,
      trackingHint: null,
    });
    await t.offline.library.listMyLibrary();
    t.connectivity.set(false);
    const id = '0190aaaa-0000-7000-8000-000000000002';
    await t.offline.library.addToLibrary(id, null, {
      gameId: 'g9',
      status: 'BACKLOG',
      holdReason: null,
      trackingMode: 'STORY',
      platformIds: [],
      visibility: null,
      completion: null,
    });
    const list = await t.offline.library.listMyLibrary();
    expect(list.find((i) => i.userGameId === id)?.title).toBe('Celeste');
    expect(list.find((i) => i.userGameId === id)?.visibility).toBe('PRIVATE');
  });
});
