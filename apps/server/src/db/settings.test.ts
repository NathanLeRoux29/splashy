import { describe, expect, it } from 'vitest';
import { migrationsFolder } from '../../test/helpers.js';
import { createDb, type DrizzleDb } from './client.js';
import { createSettingsStore } from './settings.js';

describe('settings', () => {
  it('starts with the defaults of the spec', () => {
    const db = createDb(':memory:', { migrationsFolder });
    expect(db.settings.get()).toEqual({ reserveTarget: 80, refillThreshold: 15, nightlyHour: 5 });
  });

  it('keeps a single row however often it is read', () => {
    const db = createDb(':memory:', { migrationsFolder });
    db.settings.get();
    db.settings.get();
    expect(db.settings.count()).toBe(1);
  });

  it('fails loudly when the row is missing after the insert', () => {
    const empty = {
      insert: () => ({ values: () => ({ onConflictDoNothing: () => ({ run: () => undefined }) }) }),
      select: () => ({ from: () => ({ get: () => undefined }) }),
    } as unknown as DrizzleDb;
    expect(() => createSettingsStore(empty).get()).toThrow('The settings row is missing.');
  });
});
