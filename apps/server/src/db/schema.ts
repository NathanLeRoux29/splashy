import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable } from 'drizzle-orm/sqlite-core';

/**
 * The owner's settings, one row (id 1): the reserve of unread posts the night aims at, the stock
 * under which a day wave starts, and the hour of the nightly generation (Europe/Paris).
 */
export const settings = sqliteTable(
  'settings',
  {
    id: integer('id').primaryKey(),
    reserveTarget: integer('reserve_target').notNull().default(80),
    refillThreshold: integer('refill_threshold').notNull().default(15),
    nightlyHour: integer('nightly_hour').notNull().default(5),
  },
  (table) => [
    check('settings_single_row', sql`${table.id} = 1`),
    check('settings_nightly_hour', sql`${table.nightlyHour} BETWEEN 0 AND 23`),
    check(
      'settings_threshold_below_reserve',
      sql`${table.refillThreshold} < ${table.reserveTarget}`,
    ),
  ],
);
