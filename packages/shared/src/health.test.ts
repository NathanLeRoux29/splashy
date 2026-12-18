import { describe, expect, it } from 'vitest';
import { healthResponseSchema } from './health';

describe('healthResponseSchema', () => {
  it('reads a healthy answer', () => {
    expect(healthResponseSchema.parse({ status: 'ok' })).toEqual({ status: 'ok' });
  });

  it('refuses any other status', () => {
    expect(healthResponseSchema.safeParse({ status: 'ko' }).success).toBe(false);
  });
});
