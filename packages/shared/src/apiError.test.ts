import { describe, expect, it } from 'vitest';
import { apiErrorSchema } from './apiError';

describe('apiErrorSchema', () => {
  it('reads an error envelope', () => {
    const body = { error: { code: 'unauthorized', message: "Code d'accès incorrect." } };
    expect(apiErrorSchema.parse(body)).toEqual(body);
  });

  it('refuses an unknown code', () => {
    expect(apiErrorSchema.safeParse({ error: { code: 'teapot', message: 'x' } }).success).toBe(
      false,
    );
  });

  it('refuses an empty message', () => {
    expect(apiErrorSchema.safeParse({ error: { code: 'internal', message: '' } }).success).toBe(
      false,
    );
  });
});
