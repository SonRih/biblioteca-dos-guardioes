import { z } from 'zod';

import type { LabPort } from '../../domain/ports/lab-port';
import type { AppSupabaseClient } from './client';
import { run } from './library-adapter';

const stateSchema = z
  .object({
    today: z.string().nullable(),
    games: z.number(),
    level: z.number(),
    rewards: z.number(),
  })
  .nullable();

/** O banco aceita até 50 jogos por chamada, para nenhuma passar do tempo limite. */
const BATCH = 50;

export function createSupabaseLabAdapter(client: AppSupabaseClient): LabPort {
  return {
    async getState() {
      const { data } = await run(() => client.rpc('my_lab'));
      return stateSchema.parse(data);
    },
    async setToday(today) {
      await run(() => client.rpc('lab_set_today', today ? { p_today: today } : {}));
    },
    async setLevel(level) {
      await run(() => client.rpc('lab_set_level', { p_level: level }));
    },
    async setPetLevel(level) {
      await run(() => client.rpc('lab_set_pet_level', { p_level: level }));
    },
    async unlockAll() {
      await run(() => client.rpc('lab_unlock_all'));
    },
    async seed(count, onProgress) {
      for (let done = 0; done < count; done += BATCH) {
        const size = Math.min(BATCH, count - done);
        await run(() => client.rpc('lab_seed', { p_count: size }));
        onProgress(done + size);
      }
    },
    async reset(username) {
      await run(() => client.rpc('lab_reset', { p_username: username }));
    },
  };
}
