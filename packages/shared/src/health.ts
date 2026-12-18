import { z } from 'zod';

/** The answer of `GET /health`: the server runs and its database answers. */
export const healthResponseSchema = z.object({ status: z.literal('ok') });
export type HealthResponse = z.infer<typeof healthResponseSchema>;
