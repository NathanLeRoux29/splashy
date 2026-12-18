// Repris de Murphy (ae6a511:apps/server/src/start.test.ts), adapté à Splashy.
import fs from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_TOKEN } from '../test/helpers.js';
import type { AppOptions } from './app.js';
import { ConfigError } from './config.js';
import { MigrationsError } from './db/client.js';
import { runServer, startServer, startupFailureMessage, type RunningServer } from './start.js';

/** A promise settled from outside. */
function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const HOME_PATH = path.join(os.homedir(), 'secret-folder', 'splashy.sqlite');

// Each test starts the real server on a socket: well under a second on a laptop, seconds on a
// loaded CI runner. 20 s spares them the default 5 s.
describe('startServer', { timeout: 20_000 }, () => {
  let dir: string;
  let dbPath: string;
  let lines: string[] = [];
  const stops: (() => Promise<unknown>)[] = [];

  function env(overrides: Record<string, string | undefined> = {}): NodeJS.ProcessEnv {
    return {
      ACCESS_TOKEN: TEST_TOKEN,
      HOST: '127.0.0.1',
      PORT: '0',
      DB_PATH: dbPath,
      LOG_LEVEL: 'info',
      ...overrides,
    };
  }

  async function start(
    overrides: Record<string, string | undefined> = {},
    options?: Partial<AppOptions>,
  ) {
    lines = [];
    const server = await startServer(env(overrides), {
      loggerStream: { write: (line: string) => void lines.push(line) },
      ...(options === undefined ? {} : { options }),
    });
    stops.push(() => server.stop());
    return server;
  }

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'splashy-start-'));
    dbPath = path.join(dir, 'data', 'splashy.sqlite');
  });

  afterEach(async () => {
    for (const stop of stops.splice(0)) await stop();
    vi.restoreAllMocks();
    fs.chmodSync(dir, 0o700);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('listens on the port the system chose, answers /health, and logs it', async () => {
    const server = await start();
    expect(server.port).toBeGreaterThan(0);
    const headers = { authorization: `Bearer ${TEST_TOKEN}` };

    const health = await fetch(`http://127.0.0.1:${String(server.port)}/health`, { headers });
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ status: 'ok' });
    expect(fs.statSync(dbPath).mode & 0o777).toBe(0o600);

    const ready = lines
      .map((line) => JSON.parse(line) as { msg?: string; port?: number })
      .find((entry) => entry.msg === 'server ready');
    expect(ready?.port).toBe(server.port);
  });

  it('stops listening on stop', async () => {
    const server = await start();
    await server.stop();
    await expect(fetch(`http://127.0.0.1:${String(server.port)}/health`)).rejects.toThrow();
  });

  it('fails with a ConfigError before opening anything when the config is invalid', async () => {
    await expect(start({ ACCESS_TOKEN: undefined })).rejects.toThrow(ConfigError);
    expect(lines).toEqual([]);
    expect(fs.existsSync(dbPath)).toBe(false);
  });

  it('closes the database when the port is already taken', async () => {
    const taken: Server = createServer();
    await new Promise<void>((resolve) => {
      taken.listen(0, '127.0.0.1', resolve);
    });
    const { port } = taken.address() as AddressInfo;
    const close = vi.spyOn(Database.prototype, 'close');
    try {
      await expect(start({ PORT: String(port) })).rejects.toMatchObject({ code: 'EADDRINUSE' });
      expect(close).toHaveBeenCalledOnce();
    } finally {
      await new Promise((resolve) => taken.close(resolve));
    }
  });

  it('closes the database on stop, after the app', async () => {
    const close = vi.spyOn(Database.prototype, 'close');
    const server = await start();
    expect(close).not.toHaveBeenCalled();
    await server.stop();
    expect(close).toHaveBeenCalledOnce();
  });

  it('fails with a French message when DB_PATH is not a SQLite database', async () => {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.writeFileSync(dbPath, 'this is not a database, but a long enough text file '.repeat(20));
    const failure: unknown = await start().catch((error: unknown) => error);
    expect(startupFailureMessage(failure)).toBe(
      "Le fichier de DB_PATH n'est pas une base SQLite valide.",
    );
  });

  it.skipIf(process.getuid?.() === 0)(
    'fails with a French message when the database folder cannot be created',
    async () => {
      fs.chmodSync(dir, 0o500);
      const failure: unknown = await start().catch((error: unknown) => error);
      expect(startupFailureMessage(failure)).toBe(
        'Accès refusé au dossier ou au fichier de la base : vérifie les droits sur DB_PATH.',
      );
    },
  );

  it('fails with a French message when the port is already taken', async () => {
    const taken: Server = createServer();
    await new Promise<void>((resolve) => {
      taken.listen(0, '127.0.0.1', resolve);
    });
    const { port } = taken.address() as AddressInfo;
    try {
      const failure: unknown = await start({ PORT: String(port) }).catch((error: unknown) => error);
      expect(startupFailureMessage(failure)).toBe(
        "Le port demandé est déjà utilisé : choisis un autre PORT ou arrête l'autre serveur.",
      );
    } finally {
      await new Promise((resolve) => taken.close(resolve));
    }
  });
});

describe('startupFailureMessage', () => {
  /** An error as Node raises it, its raw message holding a private path. */
  function failure(code: string, syscall?: string): Error {
    return Object.assign(new Error(`${code}: something went wrong with ${HOME_PATH}`), {
      code,
      ...(syscall === undefined ? {} : { syscall }),
    });
  }

  it('gives the message of a ConfigError as it is: it names the variables, never a value', () => {
    expect(startupFailureMessage(new ConfigError('Configuration invalide : ACCESS_TOKEN'))).toBe(
      'Configuration invalide : ACCESS_TOKEN',
    );
  });

  it.each([
    {
      error: failure('EADDRINUSE', 'listen'),
      message:
        "Le port demandé est déjà utilisé : choisis un autre PORT ou arrête l'autre serveur.",
    },
    {
      error: failure('EACCES', 'listen'),
      message:
        'Accès refusé au port demandé : un port inférieur à 1024 demande des droits, choisis un autre PORT.',
    },
    {
      error: failure('EACCES', 'mkdir'),
      message: 'Accès refusé au dossier ou au fichier de la base : vérifie les droits sur DB_PATH.',
    },
    {
      error: failure('EPERM', 'chmod'),
      message:
        "Permission refusée sur la base : le fichier de DB_PATH et son dossier doivent appartenir à l'utilisateur qui lance le serveur.",
    },
    {
      error: failure('ENOENT', 'open'),
      message: 'Fichier ou dossier introuvable : vérifie DB_PATH.',
    },
    {
      error: new MigrationsError(path.join(os.homedir(), 'drizzle')),
      message:
        'Migrations introuvables ou invalides : le dossier drizzle doit accompagner dist/server.js.',
    },
    {
      error: failure('SQLITE_NOTADB'),
      message: "Le fichier de DB_PATH n'est pas une base SQLite valide.",
    },
    {
      error: failure('SQLITE_CANTOPEN'),
      message:
        "La base ne peut pas être ouverte : vérifie que le dossier de DB_PATH existe et que l'utilisateur qui lance le serveur peut y écrire.",
    },
    {
      error: failure('ENOTFOUND', 'getaddrinfo'),
      message: "Adresse d'écoute invalide : vérifie HOST.",
    },
    {
      error: failure('EADDRNOTAVAIL', 'listen'),
      message: "Adresse d'écoute invalide : vérifie HOST.",
    },
    { error: failure('EMFILE', 'open'), message: 'Démarrage impossible (code EMFILE).' },
    {
      error: failure('weird code with spaces'),
      message: 'Démarrage impossible : erreur inattendue.',
    },
    {
      error: new Error(`unexpected in ${HOME_PATH}`),
      message: 'Démarrage impossible : erreur inattendue.',
    },
    { error: 'weird', message: 'Démarrage impossible : erreur inattendue.' },
  ])('says "$message", never the raw message nor a path', ({ error, message }) => {
    const text = startupFailureMessage(error);
    expect(text).toBe(message);
    expect(text).not.toContain(os.homedir());
  });
});

describe('runServer', () => {
  /** A running server whose stop settles from outside. */
  function fakeServer() {
    const stopped = deferred();
    const stop = vi.fn(() => stopped.promise);
    const running: RunningServer = { port: 1, stop };
    return { running, stop, stopped };
  }

  function io() {
    return { exit: vi.fn(), writeError: vi.fn() };
  }

  it('stops the server on a signal, then exits with 0', async () => {
    const fake = fakeServer();
    const out = io();
    const onSignal = runServer(() => Promise.resolve(fake.running), out);
    await Promise.resolve();

    onSignal();
    expect(fake.stop).toHaveBeenCalledOnce();
    expect(out.exit).not.toHaveBeenCalled();
    fake.stopped.resolve();
    await vi.waitFor(() => {
      expect(out.exit).toHaveBeenCalledExactlyOnceWith(0);
    });
    expect(out.writeError).not.toHaveBeenCalled();
  });

  it('exits with 1 when stopping fails', async () => {
    const fake = fakeServer();
    const out = io();
    const onSignal = runServer(() => Promise.resolve(fake.running), out);
    await Promise.resolve();
    onSignal();
    fake.stopped.reject(new Error('boom'));
    await vi.waitFor(() => {
      expect(out.exit).toHaveBeenCalledExactlyOnceWith(1);
    });
    expect(out.writeError).toHaveBeenCalledExactlyOnceWith(
      "Arrêt impossible : le serveur ne s'est pas arrêté proprement.",
    );
  });

  it('exits at once with 1 on a second signal, and only once', async () => {
    const fake = fakeServer();
    const out = io();
    const onSignal = runServer(() => Promise.resolve(fake.running), out);
    await Promise.resolve();
    onSignal();
    onSignal();
    expect(fake.stop).toHaveBeenCalledOnce();
    expect(out.exit).toHaveBeenCalledExactlyOnceWith(1);

    fake.stopped.resolve();
    await fake.stopped.promise;
    await Promise.resolve();
    expect(out.exit).toHaveBeenCalledOnce();
  });

  it('stops as soon as it has started when the signal came during startup', async () => {
    const fake = fakeServer();
    const started = deferred<RunningServer>();
    const out = io();
    const onSignal = runServer(() => started.promise, out);

    onSignal();
    expect(out.exit).not.toHaveBeenCalled();
    started.resolve(fake.running);
    await vi.waitFor(() => {
      expect(fake.stop).toHaveBeenCalledOnce();
    });
    fake.stopped.resolve();
    await vi.waitFor(() => {
      expect(out.exit).toHaveBeenCalledExactlyOnceWith(0);
    });
  });

  it('prints the failure in French and exits with 1 when the server cannot start', async () => {
    const out = io();
    runServer(() => Promise.reject(new ConfigError('Configuration invalide : PORT')), out);
    await vi.waitFor(() => {
      expect(out.exit).toHaveBeenCalledExactlyOnceWith(1);
    });
    expect(out.writeError).toHaveBeenCalledExactlyOnceWith('Configuration invalide : PORT');
  });

  it('exits with 1 when the startup interrupted by a signal fails', async () => {
    const started = deferred<RunningServer>();
    const out = io();
    const onSignal = runServer(() => started.promise, out);
    onSignal();
    started.reject(new ConfigError('Configuration invalide : PORT'));
    await vi.waitFor(() => {
      expect(out.exit).toHaveBeenCalledExactlyOnceWith(1);
    });
  });

  // The real server starts, then stops: well under a second on a laptop, over 10 s on a loaded CI
  // runner. 15 s to wait for the exit, 20 s for the test, rather than 1 s and 5 s by default.
  it(
    'closes the real server and its database on a signal received during startup',
    { timeout: 20_000 },
    async () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'splashy-run-'));
      const close = vi.spyOn(Database.prototype, 'close');
      try {
        const out = io();
        const onSignal = runServer(
          () =>
            startServer({
              ACCESS_TOKEN: TEST_TOKEN,
              HOST: '127.0.0.1',
              PORT: '0',
              DB_PATH: path.join(dir, 'splashy.sqlite'),
              LOG_LEVEL: 'silent',
            }),
          out,
        );
        onSignal();
        await vi.waitFor(
          () => {
            expect(out.exit).toHaveBeenCalledExactlyOnceWith(0);
          },
          { timeout: 15_000 },
        );
        expect(close).toHaveBeenCalledOnce();
      } finally {
        close.mockRestore();
        fs.rmSync(dir, { recursive: true, force: true });
      }
    },
  );
});
