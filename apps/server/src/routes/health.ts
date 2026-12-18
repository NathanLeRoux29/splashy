// Repris de Murphy (ae6a511:apps/server/src/routes/health.ts), adapté à Splashy.
import type { HealthResponse } from '@splashy/shared';
import type { FastifyPluginCallback } from 'fastify';
import type { Db } from '../db/client.js';
import { unavailable } from '../errors.js';

export const healthRoutes: FastifyPluginCallback<{ db: Pick<Db, 'ping'> }> = (
  app,
  { db },
  done,
) => {
  // The container healthcheck calls it every 30 s: no request lines below `warn`.
  app.get('/health', { logLevel: 'warn' }, (): HealthResponse => {
    if (!db.ping()) throw unavailable('La base de données ne répond pas.');
    return { status: 'ok' };
  });
  done();
};
