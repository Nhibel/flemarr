import { z } from 'zod';

/** The most games one details request may ask about; clients split above it. */
export const MAX_GAME_DETAILS_IDS = 100;

export const gameDetailsRequestSchema = z.object({
  gameIds: z.array(z.string().min(1)).min(1).max(MAX_GAME_DETAILS_IDS),
});

export type GameDetailsRequest = z.infer<typeof gameDetailsRequestSchema>;

export const gameDetailsSchema = z.object({
  gameId: z.string(),
  /** True when the provider has a boxart — fetch it from the backend proxy. */
  hasBoxart: z.boolean(),
});

export type GameDetails = z.infer<typeof gameDetailsSchema>;

export const gameDetailsResponseSchema = z.object({
  details: z.array(gameDetailsSchema),
});

export type GameDetailsResponse = z.infer<typeof gameDetailsResponseSchema>;
