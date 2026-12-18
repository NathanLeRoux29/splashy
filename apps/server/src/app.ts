// Repris de Murphy (ae6a511:apps/server/src/app.ts), adapté à Splashy.
import Fastify, { type FastifyInstance } from 'fastify';
import type { Config } from './config.js';
import { registerCore } from './core.js';
import type { Db } from './db/client.js';
import { clientErrorHandler, frameworkErrorHandler } from './errors.js';
import { acceptEmptyJsonBody } from './jsonBody.js';
import { buildLoggerOptions } from './logger.js';
import { healthRoutes } from './routes/health.js';

/** Where log lines go; satisfied by a pino destination stream. */
export interface LogStream {
  write(line: string): void;
}

export interface AppOptions {
  rateLimitMax: number;
}

export interface AppDeps {
  config: Config;
  /** Owned by the caller: `buildApp` never closes it. */
  db: Db;
  options?: Partial<AppOptions>;
  loggerStream?: LogStream;
}

const DEFAULT_OPTIONS: AppOptions = {
  rateLimitMax: 300,
};

function resolveOptions(overrides: Partial<AppOptions> = {}): AppOptions {
  const options = { ...DEFAULT_OPTIONS, ...overrides };
  for (const name of Object.keys(DEFAULT_OPTIONS) as (keyof AppOptions)[]) {
    const max = Number.MAX_SAFE_INTEGER;
    if (!Number.isInteger(options[name]) || options[name] <= 0 || options[name] > max) {
      throw new Error(`Option ${name} must be an integer between 1 and ${String(max)}.`);
    }
  }
  return options;
}

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const options = resolveOptions(deps.options);
  const loggerOptions = buildLoggerOptions(deps.config);
  const app = Fastify({
    logger:
      deps.loggerStream === undefined
        ? loggerOptions
        : { ...loggerOptions, stream: deps.loggerStream },
    trustProxy: false,
    forceCloseConnections: true,
    frameworkErrors: frameworkErrorHandler,
    clientErrorHandler,
  });
  await registerCore(app, {
    rateLimitMax: options.rateLimitMax,
    accessToken: deps.config.accessToken,
  });
  acceptEmptyJsonBody(app);
  await app.register(healthRoutes, { db: deps.db });
  return app;
}
