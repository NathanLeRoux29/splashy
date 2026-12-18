// Repris de Murphy (ae6a511:apps/server/src/routes/health.test.ts), adapté à Splashy.
import { healthResponseSchema } from '@splashy/shared';
import { describe, expect, it } from 'vitest';
import { buildTestApp } from '../../test/helpers.js';

describe('GET /health', () => {
  it('answers ok', async () => {
    const { app, authHeaders } = await buildTestApp();
    const response = await app.inject({ method: 'GET', url: '/health', headers: authHeaders });
    expect(response.statusCode).toBe(200);
    expect(healthResponseSchema.parse(response.json())).toEqual({ status: 'ok' });
  });

  it('answers 503 when the database no longer answers', async () => {
    const { app, db, authHeaders } = await buildTestApp();
    db.close();
    const response = await app.inject({ method: 'GET', url: '/health', headers: authHeaders });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      error: { code: 'unavailable', message: 'La base de données ne répond pas.' },
    });
  });

  it('refuses a request without the access code', async () => {
    const { app } = await buildTestApp();
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({
      error: { code: 'unauthorized', message: "Code d'accès incorrect." },
    });
  });

  it('writes no request line at the info level, unlike the other routes', async () => {
    const lines: string[] = [];
    const { app, authHeaders } = await buildTestApp({
      logLevel: 'info',
      loggerStream: { write: (line: string) => lines.push(line) },
    });
    const messages = (): unknown[] =>
      lines.splice(0).map((line) => (JSON.parse(line) as { msg?: unknown }).msg);

    await app.inject({ method: 'GET', url: '/health', headers: authHeaders });
    expect(messages()).not.toContain('incoming request');

    await app.inject({ method: 'GET', url: '/inconnue', headers: authHeaders });
    expect(messages()).toEqual(expect.arrayContaining(['incoming request', 'request completed']));
  });
});
