// Repris de Murphy (ae6a511:apps/server/tsdown.config.ts), adapté à Splashy.
import { defineConfig, type UserConfig } from 'tsdown';

const common = {
  outDir: 'dist',
  format: 'esm',
  platform: 'node',
  target: 'node24',
  // A few files, overwritten by each build: nothing to clean.
  clean: false,
  dts: false,
} satisfies UserConfig;

export default defineConfig({
  ...common,
  entry: { server: 'src/server.ts' },
  // `dist/<name>.js`: the package is ESM.
  fixedExtension: false,
  deps: {
    // The workspace package is shipped as TypeScript sources: it must be bundled.
    alwaysBundle: ['@splashy/shared'],
    // Module natif : jamais empaqueté.
    neverBundle: ['better-sqlite3'],
    // Nothing else from node_modules is bundled: every import left is a runtime dependency.
    onlyBundle: [],
  },
});
