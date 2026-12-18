// Repris de Murphy (ae6a511:apps/mobile/jest.config.js), adapté à Splashy.

// Un fuseau fixe, et pas UTC : les tests ne dépendent plus du fuseau de la machine qui les
// lance.
process.env.TZ = 'Pacific/Kiritimati';

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // renderRouter installe une nouvelle horloge à chaque test : des microtâches mises sur l'horloge
  // d'un test précédent ne seraient jamais exécutées.
  fakeTimers: { doNotFake: ['nextTick', 'queueMicrotask'] },
  // Les icônes Lucide sont rendues pour de vrai, mais leur build CJS : le preset résout la
  // condition « react-native » du paquet, qui donne ses modules ES (.mjs), que Jest ne peut pas
  // charger. Les icônes sont importées chacune par son chemin (src/components/icons.ts, pour ne pas
  // embarquer toute la bibliothèque) : les deux motifs suivent.
  moduleNameMapper: {
    '^lucide-react-native/icons/(.*)$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/icons/$1.js',
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}'],
  coverageReporters: ['text', ['lcov', { projectRoot: '../..' }]],
  coverageThreshold: {
    global: { lines: 90, functions: 90, statements: 90, branches: 85 },
  },
};
