import { describe, expect, it } from 'vitest';
import { migrationsFolder } from '../../test/helpers.js';
import { createDb } from './client.js';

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
});
