// Repris de Murphy (ae6a511:apps/server/src/routes/health.ts), adapté à Splashy.
import type { HealthResponse } from '@splashy/shared';
import type { FastifyPluginCallback } from 'fastify';

export const healthRoutes: FastifyPluginCallback = (app, _options, done) => {
  // The container healthcheck calls it every 30 s: no request lines below `warn`.
  app.get('/health', { logLevel: 'warn' }, (): HealthResponse => ({ status: 'ok' }));
  done();
};
