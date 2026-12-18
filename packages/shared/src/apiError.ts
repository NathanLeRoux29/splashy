import { z } from 'zod';

/** The codes of the API's errors; the message that goes with them is in French. */
export const apiErrorCodeSchema = z.enum([
  'invalid_request',
  'unauthorized',
  'not_found',
  'rate_limited',
  'unavailable',
  'internal',
]);
export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;

/** Every error answer of the server: `{ error: { code, message } }`. */
export const apiErrorSchema = z.object({
  error: z.object({ code: apiErrorCodeSchema, message: z.string().min(1) }),
});
