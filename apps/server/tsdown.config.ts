// Repris de Murphy (ae6a511 et 36e6ca0:apps/server/tsdown.config.ts), adapté à Splashy.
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

/** The bundle of the server: a single file at the root of `dist/`. */
const serverBundle = {
  ...common,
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
} satisfies UserConfig;

/**
 * The bundle of a process that may read its own file and nothing else: every package in it,
 * Node's own modules alone imported.
 */
const isolatedBundle = {
  ...common,
  fixedExtension: true,
  deps: {
    alwaysBundle: [/./],
    onlyBundle: false,
    // Node's own modules only: anything else could not be read.
    onlyImport: [],
  },
} satisfies UserConfig;

export default defineConfig([
  { ...serverBundle, name: 'server', entry: { server: 'src/server.ts' } },
  // The page extraction runs in a process of its own, which may read one file and nothing else
  // (src/web/extraction.ts): `dist/extractor.mjs`, its packages bundled in. `.mjs`, so that Node
  // needs no `package.json` to know it is a module.
  { ...isolatedBundle, name: 'extractor', entry: { extractor: 'src/web/extractor.ts' } },
]);
