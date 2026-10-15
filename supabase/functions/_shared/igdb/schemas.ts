/**
 * Validação de toda resposta do IGDB/Twitch (ADR-041). Chaves desconhecidas são
 * descartadas; estrutura inesperada (não é lista, sem id/nome, tipo errado) é
 * rejeitada e vira "fonte instável".
 */
import { z } from 'npm:zod@4.6.6';

const id = z.number().int().positive();

/** `image_id` entra numa URL: só o alfabeto que o IGDB usa. */
const imageRef = z.object({ image_id: z.string().regex(/^[a-z0-9]{1,64}$/) });

const named = z.object({ id, name: z.string().trim().min(1).max(500) });

const releaseDate = z.object({
  date: z.number().int().optional(),
  date_format: z.number().int().min(0).max(50).optional(),
});

export const igdbGameSchema = z.object({
  id,
  name: z.string().trim().min(1).max(500),
  first_release_date: z.number().int().optional(),
  game_type: z.number().int().min(0).max(100).optional(),
  version_title: z.string().trim().max(300).optional(),
  version_parent: named.optional(),
  parent_game: named.optional(),
  // Imagens e link são enfeite: valor estranho é descartado, não derruba a resposta.
  cover: imageRef.optional().catch(undefined),
  artworks: z.array(imageRef).max(500).optional().catch(undefined),
  screenshots: z.array(imageRef).max(1000).optional().catch(undefined),
  platforms: z.array(id).max(200).optional(),
  genres: z.array(id).max(100).optional(),
  game_modes: z.array(id).max(50).optional(),
  release_dates: z.array(releaseDate).max(1000).optional(),
  remakes: z.array(id).max(100).optional(),
  remasters: z.array(id).max(100).optional(),
  url: z
    .url({ protocol: /^https$/ })
    .max(2048)
    .optional()
    .catch(undefined),
});

export type IgdbGame = z.infer<typeof igdbGameSchema>;

export const igdbGamesSchema = z.array(igdbGameSchema).max(500);

export const twitchTokenSchema = z.object({
  access_token: z.string().min(1).max(1000),
  expires_in: z.number().int().positive(),
  token_type: z.string().max(50).optional(),
});
