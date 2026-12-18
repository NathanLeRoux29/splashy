// Repris de Murphy (ae6a511:apps/server/drizzle.config.ts), adapté à Splashy.
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './drizzle',
});
