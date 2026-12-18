// Repris de Murphy (ae6a511:apps/server/vitest.config.ts), adapté à Splashy.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', ['lcov', { projectRoot: '../..' }]],
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts', 'src/**/*.test.ts', 'test/**'],
      thresholds: {
        lines: 90,
        functions: 90,
        statements: 90,
        branches: 85,
      },
    },
  },
});
