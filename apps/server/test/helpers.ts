// Repris de Murphy (ae6a511:apps/server/test/helpers.ts), adapté à Splashy.
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { onTestFinished } from 'vitest';
import { buildApp, type AppOptions, type LogStream } from '../src/app.js';
import { loadConfig, type Config } from '../src/config.js';
import { createDb, type Db } from '../src/db/client.js';

export const TEST_TOKEN = 'a-very-long-access-token';

export interface TestAppOverrides {
  options?: Partial<AppOptions>;
  loggerStream?: LogStream;
  logLevel?: Config['logLevel'];
}

export interface TestApp {
  app: FastifyInstance;
  db: Db;
  authHeaders: { authorization: string };
}

/** The app with a test config and an in-memory database, closed at the end of the test. */
export async function buildTestApp(overrides: TestAppOverrides = {}): Promise<TestApp> {
  const config = loadConfig({
    ACCESS_TOKEN: TEST_TOKEN,
    LOG_LEVEL: overrides.logLevel ?? 'silent',
  });
  const db = createDb(':memory:', { migrationsFolder });
  onTestFinished(() => {
    db.close();
  });
  const app = await buildApp({
    config,
    db,
    ...(overrides.options === undefined ? {} : { options: overrides.options }),
    ...(overrides.loggerStream === undefined ? {} : { loggerStream: overrides.loggerStream }),
  });
  // Registered after the database's hook: runs first, the app closes before its database.
  onTestFinished(() => app.close());
  return { app, db, authHeaders: { authorization: `Bearer ${TEST_TOKEN}` } };
}

/** The folder of the SQL migrations, shared by every test that opens a database. */
export const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));
