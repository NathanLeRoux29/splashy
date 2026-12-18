// Repris de Murphy (ae6a511:apps/server/src/db/client.ts), adapté à Splashy.
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from './schema.js';
import { createSettingsStore, type SettingsStore } from './settings.js';

export type DrizzleDb = BetterSQLite3Database<typeof schema>;

export interface Db {
  settings: SettingsStore;
  /** `true` when the database answers a `SELECT 1`; never throws. */
  ping(): boolean;
  close(): void;
}

/** The migrations folder is missing or holds invalid migrations. */
export class MigrationsError extends Error {
  constructor(migrationsFolder: string) {
    super(`Migrations introuvables ou invalides dans ${migrationsFolder}`);
    this.name = 'MigrationsError';
  }
}

export interface CreateDbOptions {
  /** Folder of generated SQL migrations. Supplied by the caller: a path computed here would break once bundled. */
  migrationsFolder: string;
}

/** A missing file is skipped: SQLite removes the -wal and -shm files when a connection closes. */
function chmodIfPresent(file: string, mode: number): void {
  try {
    fs.chmodSync(file, mode);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export function createDb(dbPath: string, options: CreateDbOptions): Db {
  if (dbPath !== ':memory:') {
    // The folder is created private (0700 survives any umask, which only removes bits). An existing
    // folder is the owner's: never changed.
    fs.mkdirSync(path.dirname(dbPath), { recursive: true, mode: 0o700 });
    // Created private from the start: the mode only applies to a new file, so the base is never
    // readable by others, not even until the chmod below, which covers an existing file.
    fs.closeSync(fs.openSync(dbPath, 'a', 0o600));
  }
  const sqlite = new Database(dbPath);
  try {
    if (dbPath !== ':memory:') {
      fs.chmodSync(dbPath, 0o600);
      // SQLite creates the -wal and -shm files with the mode of the base, but keeps those a hard
      // stop left behind as they are: they hold recent writes, so they get the same mode. They lie
      // next to the real file when DB_PATH is a symbolic link.
      const realPath = fs.realpathSync(dbPath);
      for (const file of [`${realPath}-wal`, `${realPath}-shm`]) chmodIfPresent(file, 0o600);
    }
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');
    // Deleted content is overwritten: an erased row does not stay in the file.
    sqlite.pragma('secure_delete = ON');
  } catch (error) {
    sqlite.close();
    throw error;
  }
  const db = drizzle(sqlite, { schema });
  try {
    migrate(db, { migrationsFolder: options.migrationsFolder });
  } catch {
    sqlite.close();
    // No `cause`: driver errors can embed SQL. The folder belongs to the deployment.
    throw new MigrationsError(options.migrationsFolder);
  }
  return {
    settings: createSettingsStore(db),
    ping: () => {
      try {
        return sqlite.prepare('SELECT 1').pluck().get() === 1;
      } catch {
        return false;
      }
    },
    close: () => {
      sqlite.close();
    },
  };
}
