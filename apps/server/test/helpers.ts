// Repris de Murphy (ae6a511:apps/server/test/helpers.ts), adapté à Splashy.
import type { FastifyInstance } from 'fastify';
import { onTestFinished } from 'vitest';
import { buildApp, type AppOptions, type LogStream } from '../src/app.js';
import { loadConfig, type Config } from '../src/config.js';

export const TEST_TOKEN = 'a-very-long-access-token';

export interface TestAppOverrides {
  options?: Partial<AppOptions>;
  loggerStream?: LogStream;
  logLevel?: Config['logLevel'];
}

export interface TestApp {
  app: FastifyInstance;
  authHeaders: { authorization: string };
}

/** The app with a test config, closed at the end of the test. */
export async function buildTestApp(overrides: TestAppOverrides = {}): Promise<TestApp> {
  const config = loadConfig({
    ACCESS_TOKEN: TEST_TOKEN,
    LOG_LEVEL: overrides.logLevel ?? 'silent',
  });
  const app = await buildApp({
    config,
    ...(overrides.options === undefined ? {} : { options: overrides.options }),
    ...(overrides.loggerStream === undefined ? {} : { loggerStream: overrides.loggerStream }),
  });
  onTestFinished(() => app.close());
  return { app, authHeaders: { authorization: `Bearer ${TEST_TOKEN}` } };
}
