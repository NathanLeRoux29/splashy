// Repris de Murphy (ae6a511:apps/server/src/db/client.test.ts), adapté à Splashy.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { migrationsFolder } from '../../test/helpers.js';
import { createDb, MigrationsError } from './client.js';

// Each test migrates a real SQLite database on disk: tens of milliseconds on a laptop, over 10 s
// on a CI runner loaded with other tests. 20 s spares them the default 5 s.
describe('createDb', { timeout: 20_000 }, () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'splashy-db-'));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('answers a ping once open, and refuses it once closed', () => {
    const db = createDb(':memory:', { migrationsFolder });
    expect(db.ping()).toBe(true);
    db.close();
    expect(db.ping()).toBe(false);
  });

  it('uses WAL journaling on a file database', () => {
    const file = path.join(dir, 'wal.sqlite');
    createDb(file, { migrationsFolder }).close();
    const raw = new Database(file);
    expect(raw.pragma('journal_mode', { simple: true })).toBe('wal');
    raw.close();
  });

  it('turns on the foreign keys, and overwrites what is deleted', () => {
    const pragma = vi.spyOn(Database.prototype, 'pragma');
    createDb(':memory:', { migrationsFolder }).close();
    const asked = pragma.mock.calls.map(([statement]) => statement);
    expect(asked).toContain('foreign_keys = ON');
    expect(asked).toContain('secure_delete = ON');
  });

  it('keeps data after close and reopen, and creates the parent folder', () => {
    const file = path.join(dir, 'nested', 'splashy.sqlite');
    const first = createDb(file, { migrationsFolder });
    expect(first.settings.get().reserveTarget).toBe(80);
    first.close();
    const second = createDb(file, { migrationsFolder });
    expect(second.settings.count()).toBe(1);
    second.close();
  });

  it('applies migrations twice in a row without error', () => {
    const file = path.join(dir, 'twice.sqlite');
    createDb(file, { migrationsFolder }).close();
    expect(() => {
      createDb(file, { migrationsFolder }).close();
    }).not.toThrow();
  });

  it('fails with a French error naming the folder when migrations are wrong, and closes the handle', () => {
    const file = path.join(dir, 'splashy.sqlite');
    const wrong = path.join(dir, 'no-such-migrations');
    expect(() => createDb(file, { migrationsFolder: wrong })).toThrow(MigrationsError);
    expect(() => createDb(file, { migrationsFolder: wrong })).toThrow(
      `Migrations introuvables ou invalides dans ${wrong}`,
    );
    // the handle is closed: an exclusive-locking connection can be opened and the file is usable
    const raw = new Database(file);
    expect(() => raw.pragma('locking_mode = exclusive')).not.toThrow();
    raw.close();
  });

  it('keeps no cause on a MigrationsError: a driver error can embed a path or SQL', () => {
    const failure = (() => {
      try {
        createDb(path.join(dir, 'splashy.sqlite'), { migrationsFolder: path.join(dir, 'nope') });
      } catch (error) {
        return error as MigrationsError;
      }
      throw new Error('createDb did not throw');
    })();
    expect(failure.cause).toBeUndefined();
  });

  it.skipIf(process.platform === 'win32')(
    'creates the file private from the start, not readable by others before a chmod',
    () => {
      // Without any chmod, under a permissive umask: the mode must come from the creation.
      const previous = process.umask(0o022);
      vi.spyOn(fs, 'chmodSync').mockImplementation(() => undefined);
      try {
        const file = path.join(dir, 'splashy.sqlite');
        createDb(file, { migrationsFolder }).close();
        expect(fs.statSync(file).mode & 0o777).toBe(0o600);
      } finally {
        process.umask(previous);
      }
    },
  );

  it.skipIf(process.platform === 'win32')(
    'closes the handle when the chmod of the base is refused',
    () => {
      const file = path.join(dir, 'splashy.sqlite');
      vi.spyOn(fs, 'chmodSync').mockImplementation(() => {
        throw Object.assign(new Error('EPERM: chmod'), { code: 'EPERM', syscall: 'chmod' });
      });
      const close = vi.spyOn(Database.prototype, 'close');
      expect(() => createDb(file, { migrationsFolder })).toThrow(
        expect.objectContaining({ code: 'EPERM' }),
      );
      expect(close).toHaveBeenCalledOnce();
    },
  );

  it.skipIf(process.platform === 'win32')('restricts permissions of the folder and file', () => {
    const folder = path.join(dir, 'private');
    const file = path.join(folder, 'splashy.sqlite');
    createDb(file, { migrationsFolder }).close();
    expect(fs.statSync(folder).mode & 0o777).toBe(0o700);
    expect(fs.statSync(file).mode & 0o777).toBe(0o600);
  });

  /** The mode of the base and of its write-ahead log files, as SQLite left them on disk. */
  function modes(file: string) {
    return ['', '-wal', '-shm'].map((suffix) => fs.statSync(file + suffix).mode & 0o777);
  }

  /**
   * Leaves at `file` a base with its -wal and -shm files, as a hard stop does, in the 0644 an
   * older version gave them.
   */
  function leaveHardStopFiles(file: string): void {
    const running = path.join(dir, 'running.sqlite');
    const db = createDb(running, { migrationsFolder });
    db.settings.get();
    for (const suffix of ['', '-wal', '-shm']) {
      fs.copyFileSync(running + suffix, file + suffix);
      fs.chmodSync(file + suffix, 0o644);
    }
    db.close();
  }

  it.skipIf(process.platform === 'win32')(
    'restricts the write-ahead log files to the owner while the server writes',
    () => {
      // Under this umask, a file SQLite created with the default mode would be readable by others.
      const previous = process.umask(0o022);
      try {
        const file = path.join(dir, 'splashy.sqlite');
        const db = createDb(file, { migrationsFolder });
        db.settings.get();
        expect(modes(file)).toEqual([0o600, 0o600, 0o600]);
        db.close();
      } finally {
        process.umask(previous);
      }
    },
  );

  it.skipIf(process.platform === 'win32')(
    'restricts the write-ahead log files a hard stop left readable by others',
    () => {
      const file = path.join(dir, 'splashy.sqlite');
      leaveHardStopFiles(file);

      const restarted = createDb(file, { migrationsFolder });
      expect(modes(file)).toEqual([0o600, 0o600, 0o600]);
      // The log left behind was read back: these files hold the data.
      expect(restarted.settings.count()).toBe(1);
      restarted.close();
    },
  );

  it.skipIf(process.platform === 'win32')(
    'restricts the write-ahead log files next to the real base when DB_PATH is a symbolic link',
    () => {
      // SQLite puts the -wal and -shm files next to the file the link points to.
      fs.mkdirSync(path.join(dir, 'real'));
      const real = path.join(dir, 'real', 'splashy.sqlite');
      leaveHardStopFiles(real);
      const link = path.join(dir, 'splashy.sqlite');
      fs.symlinkSync(real, link);

      const restarted = createDb(link, { migrationsFolder });
      expect(modes(real)).toEqual([0o600, 0o600, 0o600]);
      expect(restarted.settings.count()).toBe(1);
      restarted.close();
    },
  );

  describe('when a write-ahead log file changes while the base opens', () => {
    /** Makes `chmod` of the -wal file fail with `code`, as if that happened to it meanwhile. */
    function failChmodOfWal(code: string) {
      const chmod = fs.chmodSync.bind(fs);
      vi.spyOn(fs, 'chmodSync').mockImplementation((file, mode) => {
        if (String(file).endsWith('-wal')) {
          throw Object.assign(new Error(`${code}: chmod`), { code, syscall: 'chmod' });
        }
        chmod(file, mode);
      });
    }

    it.skipIf(process.platform === 'win32')(
      'opens the base when another connection removed the file just before its chmod',
      () => {
        const file = path.join(dir, 'splashy.sqlite');
        leaveHardStopFiles(file);
        failChmodOfWal('ENOENT');

        const restarted = createDb(file, { migrationsFolder });
        expect(restarted.settings.count()).toBe(1);
        restarted.close();
      },
    );

    it.skipIf(process.platform === 'win32')(
      'fails with the error when the chmod is refused, so that startup names the cause',
      () => {
        const file = path.join(dir, 'splashy.sqlite');
        leaveHardStopFiles(file);
        failChmodOfWal('EPERM');

        expect(() => createDb(file, { migrationsFolder })).toThrow(
          expect.objectContaining({ code: 'EPERM', syscall: 'chmod' }),
        );
      },
    );
  });
});
