import { count } from 'drizzle-orm';
import type { DrizzleDb } from './client.js';
import { settings } from './schema.js';

interface Settings {
  reserveTarget: number;
  refillThreshold: number;
  nightlyHour: number;
}

export interface SettingsStore {
  /** The settings, written with their defaults the first time. */
  get(): Settings;
  /** How many rows the table holds: always 1 once read. */
  count(): number;
}

export function createSettingsStore(db: DrizzleDb): SettingsStore {
  return {
    get() {
      db.insert(settings).values({ id: 1 }).onConflictDoNothing().run();
      const row = db.select().from(settings).get();
      if (row === undefined) throw new Error('The settings row is missing.');
      const { reserveTarget, refillThreshold, nightlyHour } = row;
      return { reserveTarget, refillThreshold, nightlyHour };
    },
    count() {
      return db.select({ value: count() }).from(settings).get()?.value ?? 0;
    },
  };
}
