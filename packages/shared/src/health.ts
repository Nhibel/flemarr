import { z } from 'zod';

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  /** The release tag the image was built from, or "dev" outside a release image. */
  version: z.string(),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;
