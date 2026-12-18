// Repris de Murphy (ae6a511:apps/server/src/start.ts), adapté à Splashy.
import type { AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { buildApp, type AppOptions, type LogStream } from './app.js';
import { ConfigError, loadConfig } from './config.js';
import { createDb, MigrationsError } from './db/client.js';
import { MIGRATIONS_FOLDER } from './migrations.js';

export interface RunningServer {
  /** The port listened on: the one the system chose when `PORT` is 0. */
  port: number;
  /** Closes the app, then the database. */
  stop(): Promise<void>;
}

export interface StartOptions {
  /** Where the log goes; standard output by default. */
  loggerStream?: LogStream;
  /** Test seam: the app's default options. */
  options?: Partial<AppOptions>;
}

/**
 * Loads the config from `env`, opens the database, then starts listening.
 * Throws a `ConfigError` before touching anything when the config is invalid;
 * on any later failure, what was opened is closed again.
 */
export async function startServer(
  env: NodeJS.ProcessEnv,
  options: StartOptions = {},
): Promise<RunningServer> {
  const config = loadConfig(env);
  const db = createDb(config.dbPath, { migrationsFolder: MIGRATIONS_FOLDER });
  let app: FastifyInstance | undefined;
  try {
    app = await buildApp({
      config,
      db,
      ...(options.loggerStream === undefined ? {} : { loggerStream: options.loggerStream }),
      ...(options.options === undefined ? {} : { options: options.options }),
    });
    await app.listen({ host: config.host, port: config.port });
  } catch (error) {
    // What went wrong first is what is reported: a failure to close must not hide it.
    try {
      await app?.close();
    } catch {
      // Nothing more to do: the database is closed next.
    } finally {
      db.close();
    }
    throw error;
  }
  const { port } = app.server.address() as AddressInfo;
  app.log.info({ port }, 'server ready');
  const running = app;
  return {
    port,
    stop: async () => {
      try {
        await running.close();
      } finally {
        db.close();
      }
    },
  };
}

const CODE_MESSAGES: Record<string, string> = {
  EADDRINUSE: "Le port demandé est déjà utilisé : choisis un autre PORT ou arrête l'autre serveur.",
  EPERM:
    "Permission refusée sur la base : le fichier de DB_PATH et son dossier doivent appartenir à l'utilisateur qui lance le serveur.",
  ENOENT: 'Fichier ou dossier introuvable : vérifie DB_PATH.',
  SQLITE_NOTADB: "Le fichier de DB_PATH n'est pas une base SQLite valide.",
  SQLITE_CANTOPEN:
    "La base ne peut pas être ouverte : vérifie que le dossier de DB_PATH existe et que l'utilisateur qui lance le serveur peut y écrire.",
  ENOTFOUND: "Adresse d'écoute invalide : vérifie HOST.",
  EADDRNOTAVAIL: "Adresse d'écoute invalide : vérifie HOST.",
};

const SAFE_CODE = /^[A-Z][A-Z0-9_]*$/;

/**
 * What to print when the server cannot start, in French. Never the raw message
 * of an error: it can hold a path of the machine, or a value of the config.
 */
export function startupFailureMessage(error: unknown): string {
  if (error instanceof ConfigError) return error.message;
  if (error instanceof MigrationsError) {
    return 'Migrations introuvables ou invalides : le dossier drizzle doit accompagner dist/server.js.';
  }
  const { code, syscall } = (typeof error === 'object' && error !== null ? error : {}) as {
    code?: unknown;
    syscall?: unknown;
  };
  if (typeof code !== 'string') return 'Démarrage impossible : erreur inattendue.';
  if (code === 'EACCES') {
    return syscall === 'listen'
      ? 'Accès refusé au port demandé : un port inférieur à 1024 demande des droits, choisis un autre PORT.'
      : 'Accès refusé au dossier ou au fichier de la base : vérifie les droits sur DB_PATH.';
  }
  const known = CODE_MESSAGES[code];
  if (known !== undefined) return known;
  return SAFE_CODE.test(code)
    ? `Démarrage impossible (code ${code}).`
    : 'Démarrage impossible : erreur inattendue.';
}

export interface ProcessIo {
  exit(code: number): void;
  /** Prints one line on the standard error. */
  writeError(message: string): void;
}

/**
 * Runs the server for the entry point and returns the handler of SIGINT and
 * SIGTERM, to register in the same synchronous step, before `start` can
 * resolve.
 *
 * - A failed startup prints its French message and exits with 1.
 * - The first signal stops the server, then exits with 0, or 1 when stopping
 *   fails. A signal received during startup waits for it: the server then
 *   stops at once.
 * - A second signal exits at once with 1.
 */
export function runServer(start: () => Promise<RunningServer>, io: ProcessIo): () => void {
  let exited = false;
  const exit = (code: number): void => {
    if (exited) return;
    exited = true;
    io.exit(code);
  };
  let server: RunningServer | undefined;
  let signalled = false;
  const stop = (running: RunningServer): void => {
    running.stop().then(
      () => {
        exit(0);
      },
      () => {
        // A fixed message: the raw error could hold a path or a value of the config.
        io.writeError("Arrêt impossible : le serveur ne s'est pas arrêté proprement.");
        exit(1);
      },
    );
  };
  start().then(
    (running) => {
      server = running;
      if (signalled) stop(running);
    },
    (error: unknown) => {
      io.writeError(startupFailureMessage(error));
      exit(1);
    },
  );
  return () => {
    if (signalled) {
      exit(1);
      return;
    }
    signalled = true;
    if (server !== undefined) stop(server);
  };
}
