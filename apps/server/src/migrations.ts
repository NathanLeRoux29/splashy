// Repris de Murphy (ae6a511:apps/server/src/migrations.ts), adapté à Splashy.
import { fileURLToPath } from 'node:url';

/**
 * The folder of the SQL migrations, `drizzle/` next to `src/` and to `dist/`: right from the
 * sources as from the bundle of `dist/`, a single file at the root of `dist/`.
 */
export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../drizzle', import.meta.url));
