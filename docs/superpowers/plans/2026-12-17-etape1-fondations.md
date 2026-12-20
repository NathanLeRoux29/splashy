# Étape 1 — Fondations : plan de réalisation

> **Pour les agents :** sous-skill requis : `superpowers:subagent-driven-development` (recommandé) ou `superpowers:executing-plans`, tâche par tâche. Les étapes utilisent des cases à cocher (`- [ ]`).

**But :** un monorepo propre avec l'outillage et les protections de Murphy, un serveur qui répond sur `/health` avec sa base SQLite, une appli Expo qui s'y connecte, et le déploiement Docker avec mise à jour automatique.

**Architecture :** monorepo pnpm (`apps/server`, `apps/mobile`, `packages/shared`). Le serveur Fastify est assemblé par `buildApp(deps)` (tout ce qui touche l'extérieur est injecté) et démarré par `start.ts`. L'appli expo-router lit ses réglages dans `expo-secure-store` et parle au serveur par un client typé par les schémas zod de `@splashy/shared`.

**Technologies :** Node 24, pnpm 12, TypeScript 6, zod 4, Vitest 5, Fastify 5, Drizzle + better-sqlite3, tsdown, Expo SDK 58, Jest (jest-expo), Docker, GitHub Actions.

**Spec :** [`docs/superpowers/specs/2026-12-16-etape1-fondations-design.md`](../specs/2026-12-16-etape1-fondations-design.md).

---

## Règles communes à toutes les tâches

- **Une tâche = une issue = une branche = une PR vers `dev`**, fusion squash. Branche : `git fetch && git switch -c <type>/<numéro>-<résumé> --no-track origin/dev`, puis `git push -u origin HEAD`. Titre de PR et commits : `type(portée): résumé en français`, sans aucune signature d'outil.
- **TDD strict** : chaque comportement commence par un test qui échoue, vu en échec, puis le code minimal, vu au vert.
- **Code repris de Murphy** : la source est le dépôt public `NathanLeRoux29/murphy`, **au commit `ae6a511`** (lire un fichier : `git -C <clone de murphy> show ae6a511:<chemin>`, ou sur GitHub). Un fichier repris garde ses tests, repris eux aussi, et commence par le commentaire `// Repris de Murphy (ae6a511:<chemin>), adapté à Splashy.` On renomme `murphy`/`Murphy`/`@murphy/` en `splashy`/`Splashy`/`@splashy/` et on retire tout ce qui concerne une fonctionnalité de Murphy absente de Splashy (outils, discussions, photos, agenda, entraînement…).
- **Dépôt public** : aucune URL de modèle, clé, code d'accès, nom de personne, e-mail ni chemin absolu dans un fichier suivi.
- **Tests pendant le développement** : seulement ceux du fichier touché (`pnpm --filter @splashy/server exec vitest run src/config.test.ts`, `pnpm --filter @splashy/mobile exec jest src/settings`). La suite complète (`pnpm check`) se lance en fin de tâche.
- **Node** : si `node` ou `pnpm` est introuvable dans un shell non interactif : `. "$NVM_DIR/nvm.sh" && nvm use`.
- **Avant la PR** : `pnpm check` vert, puis revue par plusieurs agents indépendants (bugs, sécurité, propreté) jusqu'à ce qu'il ne reste aucune remarque.

## Fichiers créés pendant l'étape

```
.editorconfig .nvmrc .prettierrc.json .prettierignore .gitignore .secretlintrc.json .secretlintignore
.gitleaksignore (tâche 2) .dockerignore (tâche 5)
package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json eslint.config.js knip.json lefthook.yml
osv-scanner.toml sonar-project.properties README.md CLAUDE.md CONTRIBUTING.md
.github/  workflows/{ci,security,pr-main,docker}.yml  dependabot.yml  pull_request_template.md
          ISSUE_TEMPLATE/{bug,feature,config}.yml  ruleset-{dev,main,archive}.json
scripts/github-setup.sh
packages/shared/  package.json tsconfig.json vitest.config.ts
                  src/{index,accessToken,apiError,health}.ts (+ .test.ts)
apps/server/      package.json tsconfig.json vitest.config.ts tsdown.config.ts drizzle.config.ts
                  .env.example README.md Dockerfile drizzle/
                  src/{server,start,app,config,errors,logger,rateLimit,auth,core,jsonBody,migrations}.ts
                  src/routes/health.ts  src/db/{schema,client,settings}.ts  (+ .test.ts)
                  test/{helpers,deployCompose.test,deployUnits.test,deployUpdate.test}.ts
deploy/           compose.yaml splashy-update splashy-update.service splashy-update.timer
apps/mobile/      package.json app.json tsconfig.json jest.config.js index.ts .env.example README.md
                  src/app/{_layout,connect}.tsx  src/app/(tabs)/{_layout,index,saved,settings}.tsx
                  src/{theme,fonts}.ts  src/components/{icons.ts,Icon.tsx,common.ts}
                  src/api/{fetch,errors,client}.ts  src/settings/{validation,storage,store,defaultServerUrl}.ts
                  test/ (doublures et tests d'écrans)
```

---

## Tâche 1 — Outillage du monorepo et paquet partagé

Issue : `chore: outillage du monorepo et paquet partagé` · étiquettes `ci`, `shared`.
Avant cette tâche, il n'y a ni CI ni protection : la PR se fusionne sur `pnpm check` vert en local et les revues.

**Fichiers :** tous les fichiers de la racine listés ci-dessus sauf `.gitleaksignore` et `.dockerignore`, `CLAUDE.md`, `CONTRIBUTING.md`, `README.md`, et `packages/shared/`.

- [ ] **1.1 — Fichiers de configuration repris tels quels** de Murphy (`ae6a511`) : `.editorconfig`, `.nvmrc` (`24`), `.prettierrc.json`, `tsconfig.base.json`, `lefthook.yml`, `.secretlintrc.json`, `.secretlintignore`.

- [ ] **1.2 — Fichiers repris et adaptés :**
  - `.prettierignore` : celui de Murphy (garder `apps/server/drizzle/`).
  - `.gitignore` : celui de Murphy, en remplaçant le bloc « dossier des données locales du serveur » par la seule ligne `/apps/server/data/`.
  - `eslint.config.js` : celui de Murphy, tel quel (règles `no-console` du serveur et import des icônes Lucide de l'appli comprises).
  - `osv-scanner.toml` : seulement l'en-tête de commentaires de Murphy, sans aucune entrée `[[IgnoredVulns]]`.
  - `sonar-project.properties` : celui de Murphy, avec `sonar.coverage.exclusions=**/*.config.ts,**/*.config.js,apps/server/test/**,apps/server/src/server.ts,apps/mobile/test/**`.
  - `knip.json` :

    ```jsonc
    {
      "workspaces": {
        ".": {},
        "packages/shared": { "project": ["src/**/*.ts"] }
      }
    }
    ```

- [ ] **1.3 — `package.json` de la racine** : celui de Murphy avec `"name": "splashy"`, le même `packageManager` (`pnpm@12.23.0+sha512.…`, copié à l'identique), les mêmes `devDependencies`, et ces scripts (`smoke` retiré) :

  ```json
  "scripts": {
    "prepare": "if git rev-parse --git-dir >/dev/null 2>&1; then lefthook install; fi",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "lint": "eslint . --concurrency auto",
    "typecheck": "pnpm -r typecheck",
    "test": "pnpm -r test",
    "test:coverage": "pnpm -r test:coverage",
    "knip": "knip",
    "secretlint": "git ls-files -z | xargs -0 secretlint --no-gitignore --no-glob",
    "check": "pnpm peers check && pnpm format:check && pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm knip && pnpm secretlint"
  }
  ```

- [ ] **1.4 — `pnpm-workspace.yaml`** :

  ```yaml
  packages:
    - 'apps/*'
    - 'packages/*'
  allowBuilds:
    # Binaires précompilés : aucun script d'installation nécessaire.
    esbuild: false
    lefthook: false
  strictDepBuilds: true
  # Une version n'est installée que 7 jours après sa publication, comme le délai de Dependabot.
  minimumReleaseAge: 10080
  blockExoticSubdeps: true
  # Les paquets qui proposent des « skills » pour agents sont refusés : une dépendance ne donne pas
  # d'instructions aux agents.
  permissions:
    tsdown:
      skills: false
  trustPolicy: no-downgrade
  catalog:
    zod: ^4.6.7
    typescript: ~6.0.3
    vitest: ^5.1.2
    '@vitest/coverage-v8': ^5.1.2
    '@types/node': ^24.10.0
  ```

- [ ] **1.5 — Squelette de `packages/shared`** : `package.json` (celui de Murphy, nom `@splashy/shared`, sans `marked`), `tsconfig.json` et `vitest.config.ts` (ceux de Murphy, couverture 100 %, `src/index.ts` exclu).

- [ ] **1.6 — `accessToken.ts`** : reprendre `packages/shared/src/accessToken.ts` et `accessToken.test.ts` de Murphy. Lancer le test **avant** de copier le code : `pnpm --filter @splashy/shared exec vitest run src/accessToken.test.ts` → échec (module introuvable). Puis copier le code → vert.

- [ ] **1.7 — Test de l'enveloppe d'erreur** `packages/shared/src/apiError.test.ts` :

  ```ts
  import { describe, expect, it } from 'vitest';
  import { apiErrorSchema } from './apiError';

  describe('apiErrorSchema', () => {
    it('reads an error envelope', () => {
      const body = { error: { code: 'unauthorized', message: "Code d'accès incorrect." } };
      expect(apiErrorSchema.parse(body)).toEqual(body);
    });

    it('refuses an unknown code', () => {
      expect(apiErrorSchema.safeParse({ error: { code: 'teapot', message: 'x' } }).success).toBe(
        false,
      );
    });

    it('refuses an empty message', () => {
      expect(apiErrorSchema.safeParse({ error: { code: 'internal', message: '' } }).success).toBe(
        false,
      );
    });
  });
  ```

  Lancer → échec. Puis `apiError.ts` :

  ```ts
  import { z } from 'zod';

  /** The codes of the API's errors; the message that goes with them is in French. */
  export const apiErrorCodeSchema = z.enum([
    'invalid_request',
    'unauthorized',
    'not_found',
    'rate_limited',
    'unavailable',
    'internal',
  ]);
  export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;

  /** Every error answer of the server: `{ error: { code, message } }`. */
  export const apiErrorSchema = z.object({
    error: z.object({ code: apiErrorCodeSchema, message: z.string().min(1) }),
  });
  ```

  Lancer → vert.

- [ ] **1.8 — Test de la réponse de santé** `packages/shared/src/health.test.ts` :

  ```ts
  import { describe, expect, it } from 'vitest';
  import { healthResponseSchema } from './health';

  describe('healthResponseSchema', () => {
    it('reads a healthy answer', () => {
      expect(healthResponseSchema.parse({ status: 'ok' })).toEqual({ status: 'ok' });
    });

    it('refuses any other status', () => {
      expect(healthResponseSchema.safeParse({ status: 'ko' }).success).toBe(false);
    });
  });
  ```

  Lancer → échec. Puis `health.ts` :

  ```ts
  import { z } from 'zod';

  /** The answer of `GET /health`: the server runs and its database answers. */
  export const healthResponseSchema = z.object({ status: z.literal('ok') });
  export type HealthResponse = z.infer<typeof healthResponseSchema>;
  ```

  Et `index.ts` : `export * from './accessToken'; export * from './apiError'; export * from './health';`. Lancer → vert.

- [ ] **1.9 — Documents du projet** :
  - `CLAUDE.md` : celui de Murphy, avec `Splashy` à la place de `Murphy` ; retirer la ligne « L'agent s'appelle Murphy dans l'interface… » ; la dernière ligne devient « Le CI n'appelle jamais le vrai modèle : utiliser le faux modèle des tests (`apps/server/test/fakeLlm.ts`, à partir de l'étape 2). »
  - `CONTRIBUTING.md` : celui de Murphy, renommé ; dans le cycle d'une issue, retirer tout le passage sur l'étiquette `e2e` et les parcours Maestro, remplacé par « Les parcours e2e Maestro arriveront avec les écrans de l'appli (voir la feuille de route). » ; ajouter en fin de section « Branches » : « Les rulesets s'appliquent avec `gh api -X POST repos/{owner}/{repo}/rulesets --input .github/ruleset-<nom>.json`. »
  - `README.md` : présentation en deux phrases (reprendre le « But » de la spec globale), la structure du dépôt, « Démarrer » (`corepack enable`, `pnpm install`, `pnpm check`), et les liens vers la spec globale, la feuille de route et `CONTRIBUTING.md`.

- [ ] **1.10 — Vérifier** : `corepack enable && pnpm install` (accepter le lockfile créé), puis `pnpm check`. Attendu : tout passe, couverture de shared à 100 %. Si `pnpm install` demande d'autoriser un script d'installation, ne l'accepter que pour un paquet qui en a vraiment besoin, et l'écrire dans `allowBuilds` avec un commentaire.

- [ ] **1.11 — Commit, PR, revues, fusion** : `chore: outillage du monorepo et paquet partagé`.

---

## Tâche 2 — CI, sécurité, Dependabot et modèles GitHub

Issue : `ci: CI, analyses de sécurité, Dependabot et modèles GitHub` · étiquette `ci`.

**Fichiers :** `.github/workflows/{ci,security,pr-main}.yml`, `.github/dependabot.yml`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/{bug,feature,config}.yml`, `.github/ruleset-{dev,main,archive}.json`, `scripts/github-setup.sh`.

- [ ] **2.1 — Repris tels quels** de Murphy : `security.yml`, `pr-main.yml`, `pull_request_template.md`, `ISSUE_TEMPLATE/*`, `ruleset-dev.json`, `ruleset-main.json`, `ruleset-archive.json` (empreintes des actions comprises : ne pas les « mettre à jour » à la main, c'est le rôle de Dependabot).

- [ ] **2.2 — `ci.yml`** repris de Murphy, avec ces changements :
  - `matrix.part: [serveur]` seulement (le morceau `appli` arrive à la tâche 7, avec l'appli) ;
  - retirer les deux étapes « Cache de Jest » et la variable `extra` de l'étape « Tests et couverture » ;
  - dans « Paquets à tester », retirer la branche `elif grep -qxFf <(jq -r '.e2eServerFiles[]' …)` ; remplacer `!murphy` par `!splashy` et `@murphy/mobile` par `@splashy/mobile` ;
  - adapter les commentaires en conséquence.

- [ ] **2.3 — `dependabot.yml`** repris de Murphy, avec : l'entrée `npm` sans le bloc `marked` ; l'entrée `github-actions` telle quelle ; **sans** l'entrée `docker` (elle arrive à la tâche 5 avec le Dockerfile, sinon Dependabot échoue sur un dossier sans image).

- [ ] **2.4 — `scripts/github-setup.sh`** repris de Murphy, avec l'étiquette `"fabrique|E99695|Fabrique à posts (collecte, rédaction, vérification)"` ajoutée à la liste, et ces jalons :

  ```bash
  milestones=(
    "Étape 1 — Fondations"
    "Étape 2 — La fabrique, version actualité"
    "Étape 3 — Le fil"
    "Étape 4 — Toutes les familles et les images"
    "Étape 5 — Goûts et réservoir"
  )
  ```

  Vérifier qu'il est idempotent : `bash scripts/github-setup.sh` deux fois de suite → aucune erreur, aucun doublon (`gh label list`, `gh api repos/{owner}/{repo}/milestones --jq '.[].title'`).

- [ ] **2.5 — Vérifier** : `pnpm check` (Prettier relit les YAML), puis ouvrir la PR. Attendu sur la PR : `quality`, `codeql`, `semgrep`, `osv-scanner`, `gitleaks` au vert.

- [ ] **2.6 — Fusion, puis activation des protections** (le propriétaire, ou l'agent avec son accord) :

  ```bash
  for name in dev main archive; do
    gh api -X POST repos/{owner}/{repo}/rulesets --input ".github/ruleset-$name.json"
  done
  gh api repos/{owner}/{repo}/rulesets --jq '.[].name'
  ```

  Attendu : les trois rulesets listés. Dès lors, toute PR vers `dev` attend `quality`, `codeql`, `semgrep`, `osv-scanner` et `gitleaks`.

---

## Tâche 3 — Squelette du serveur et route `/health`

Issue : `feat(server): squelette du serveur et route /health` · étiquette `serveur`.

**Fichiers :** `apps/server/{package.json,tsconfig.json,vitest.config.ts,tsdown.config.ts,.env.example,README.md}`, `apps/server/src/{server,start,app,config,errors,logger,rateLimit,auth,core,jsonBody}.ts` et leurs tests, `apps/server/src/routes/health.ts` et `health.test.ts`, `apps/server/test/helpers.ts`, `knip.json`.

- [ ] **3.1 — Paquet** : `package.json` nommé `@splashy/server`, `"type": "module"`, `"files": ["dist", "drizzle"]`, scripts `typecheck`, `build` (`tsdown`), `start` (`node --env-file-if-exists=.env dist/server.js`), `dev` (`tsx watch --env-file=.env src/server.ts`), `test`, `test:coverage`. Dépendances : `fastify`, `@fastify/rate-limit`, `zod` (`catalog:`). Développement : `@splashy/shared` (`workspace:*`), `@types/node`, `@vitest/coverage-v8`, `tsdown`, `tsx`, `typescript`, `vitest`. `tsconfig.json` repris de Murphy avec `"include": ["src", "test", "*.config.ts"]`.
  `vitest.config.ts` : celui de Murphy sans `globalSetup`, avec `exclude: ['src/server.ts', 'src/**/*.test.ts', 'test/**']` et les seuils 90/90/90/85.
  `tsdown.config.ts` : une seule configuration, `entry: { server: 'src/server.ts' }`, les options `common` de Murphy, `fixedExtension: false`, `deps: { alwaysBundle: ['@splashy/shared'], onlyBundle: [] }`.
  `knip.json` : ajouter `"apps/server": {}`.

- [ ] **3.2 — `errors.ts`, `jsonBody.ts`, `rateLimit.ts`, `auth.ts`, `core.ts`** : repris de Murphy avec leurs tests. Dans `errors.ts`, retirer `conflict()` (code absent de `apiErrorCodeSchema`) et importer `ApiErrorCode` de `@splashy/shared`. Pour chaque fichier : copier d'abord le test, le voir échouer (module introuvable), puis copier le code, le voir passer.

- [ ] **3.3 — `config.ts`** : reprendre le test de Murphy (`config.test.ts`) en ne gardant que les cas de `ACCESS_TOKEN`, `PORT`, `HOST`, `DB_PATH`, `LOG_LEVEL`, des variables optionnelles vides et du message d'erreur qui ne contient aucune valeur ; ajouter :

  ```ts
  it('listens on 3001 by default, beside Murphy on 3000', () => {
    expect(loadConfig({ ACCESS_TOKEN: 'a-very-long-access-token' }).port).toBe(3001);
  });

  it('reads no variable of the model yet', () => {
    expect(CONFIG_VARIABLES).toEqual(['ACCESS_TOKEN', 'PORT', 'HOST', 'DB_PATH', 'LOG_LEVEL']);
  });
  ```

  Voir échouer, puis reprendre `config.ts` de Murphy en gardant : `ConfigError`, `requiredString`, `text`, l'`accessToken` partagé, `integer`, `MAX_TIMER_MS`, `LOG_LEVELS`, et ce schéma :

  ```ts
  export const DEFAULT_DB_PATH = './data/splashy.sqlite';

  export interface Config {
    readonly accessToken: string;
    readonly port: number;
    readonly host: string;
    readonly dbPath: string;
    readonly logLevel: LogLevel;
  }

  const schema = z.object({
    ACCESS_TOKEN: accessToken,
    PORT: integer(0, 65535).default(3001),
    HOST: text.default('0.0.0.0'),
    DB_PATH: text.default(DEFAULT_DB_PATH),
    LOG_LEVEL: z
      .enum(LOG_LEVELS, { error: `doit valoir l'une de ces valeurs : ${LOG_LEVELS.join(', ')}` })
      .default('info'),
  });

  const OPTIONAL_VARIABLES = ['PORT', 'HOST', 'DB_PATH', 'LOG_LEVEL'];
  ```

  `loadConfig` garde le même corps (variables optionnelles vides ignorées, message qui nomme chaque variable fautive sans sa valeur) et renvoie `Object.freeze({ accessToken, port, host, dbPath, logLevel })`. Voir passer.

- [ ] **3.4 — `logger.ts`** : reprendre le test de Murphy sans les cas `LlmError` et `AISDKError`. Voir échouer. Reprendre `logger.ts` sans les imports `ai` et `LlmError` :

  ```ts
  type LoggedError = { type: string; message: string; stack: string | undefined } | { type: string };

  function serializeError(error: unknown): LoggedError {
    if (!(error instanceof Error)) return { type: typeof error };
    return { type: error.name, message: error.message, stack: error.stack };
  }
  ```

  `REDACTED_PATHS` sans `config.llm.apiKey`. Voir passer.

- [ ] **3.5 — Aide de test** `test/helpers.ts` :

  ```ts
  import type { FastifyInstance } from 'fastify';
  import { onTestFinished } from 'vitest';
  import { buildApp, type AppOptions, type LogStream } from '../src/app.js';
  import { loadConfig, type Config } from '../src/config.js';

  export const TEST_TOKEN = 'a-very-long-access-token';

  export interface TestAppOverrides {
    options?: Partial<AppOptions>;
    loggerStream?: LogStream;
    logLevel?: Config['logLevel'];
  }

  export interface TestApp {
    app: FastifyInstance;
    authHeaders: { authorization: string };
  }

  /** The app with a test config, closed at the end of the test. */
  export async function buildTestApp(overrides: TestAppOverrides = {}): Promise<TestApp> {
    const config = loadConfig({ ACCESS_TOKEN: TEST_TOKEN, LOG_LEVEL: overrides.logLevel ?? 'silent' });
    const app = await buildApp({
      config,
      ...(overrides.options === undefined ? {} : { options: overrides.options }),
      ...(overrides.loggerStream === undefined ? {} : { loggerStream: overrides.loggerStream }),
    });
    onTestFinished(() => app.close());
    return { app, authHeaders: { authorization: `Bearer ${TEST_TOKEN}` } };
  }
  ```

- [ ] **3.6 — `/health`** : `src/routes/health.test.ts`, repris de Murphy avec ces trois cas :

  ```ts
  import { healthResponseSchema } from '@splashy/shared';
  import { describe, expect, it } from 'vitest';
  import { buildTestApp } from '../../test/helpers.js';

  describe('GET /health', () => {
    it('answers ok', async () => {
      const { app, authHeaders } = await buildTestApp();
      const response = await app.inject({ method: 'GET', url: '/health', headers: authHeaders });
      expect(response.statusCode).toBe(200);
      expect(healthResponseSchema.parse(response.json())).toEqual({ status: 'ok' });
    });

    it('refuses a request without the access code', async () => {
      const { app } = await buildTestApp();
      const response = await app.inject({ method: 'GET', url: '/health' });
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({
        error: { code: 'unauthorized', message: "Code d'accès incorrect." },
      });
    });

    it('writes no request line at the info level, unlike the other routes', async () => {
      const lines: string[] = [];
      const { app, authHeaders } = await buildTestApp({
        logLevel: 'info',
        loggerStream: { write: (line: string) => lines.push(line) },
      });
      const messages = (): unknown[] =>
        lines.splice(0).map((line) => (JSON.parse(line) as { msg?: unknown }).msg);

      await app.inject({ method: 'GET', url: '/health', headers: authHeaders });
      expect(messages()).not.toContain('incoming request');

      await app.inject({ method: 'GET', url: '/inconnue', headers: authHeaders });
      expect(messages()).toEqual(expect.arrayContaining(['incoming request', 'request completed']));
    });
  });
  ```

  Voir échouer. Puis `src/routes/health.ts` :

  ```ts
  import type { HealthResponse } from '@splashy/shared';
  import type { FastifyPluginCallback } from 'fastify';

  export const healthRoutes: FastifyPluginCallback = (app, _options, done) => {
    // The container healthcheck calls it every 30 s: no request lines below `warn`.
    app.get('/health', { logLevel: 'warn' }, (): HealthResponse => ({ status: 'ok' }));
    done();
  };
  ```

- [ ] **3.7 — `app.ts`** : reprendre de Murphy `LogStream`, `AppOptions` réduit à `{ rateLimitMax: number }`, `DEFAULT_OPTIONS = { rateLimitMax: 300 }`, `resolveOptions` (borne `Number.MAX_SAFE_INTEGER`) et son test, puis :

  ```ts
  export interface AppDeps {
    config: Config;
    options?: Partial<AppOptions>;
    loggerStream?: LogStream;
  }

  export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
    const options = resolveOptions(deps.options);
    const loggerOptions = buildLoggerOptions(deps.config);
    const app = Fastify({
      logger:
        deps.loggerStream === undefined ? loggerOptions : { ...loggerOptions, stream: deps.loggerStream },
      trustProxy: false,
      forceCloseConnections: true,
      frameworkErrors: frameworkErrorHandler,
      clientErrorHandler,
    });
    await registerCore(app, { rateLimitMax: options.rateLimitMax, accessToken: deps.config.accessToken });
    acceptEmptyJsonBody(app);
    await app.register(healthRoutes);
    return app;
  }
  ```

  Les tests de `/health` passent.

- [ ] **3.8 — `start.ts` et `server.ts`** : reprendre `start.test.ts` de Murphy en ne gardant que : démarrage sur un port libre (`PORT: '0'`) puis `/health` répond ; `ConfigError` sans rien ouvrir ; `startupFailureMessage` (codes système) ; `runServer` (signal pendant le démarrage, second signal, échec de l'arrêt). Voir échouer. Reprendre `start.ts` avec `StartOptions = { loggerStream?: LogStream; options?: Partial<AppOptions> }`, `RunningServer.stop()` qui ferme l'app (sans `deadlineReached` : `stop(): Promise<void>`, `runServer` sort avec 0, ou 1 si l'arrêt échoue), sans base (elle arrive à la tâche 4), et `CODE_MESSAGES` réduit aux codes réseau (`EADDRINUSE`, `ENOTFOUND`, `EADDRNOTAVAIL`, `EACCES` pour `listen`). `server.ts` repris tel quel. Voir passer.

- [ ] **3.9 — `.env.example` et README du serveur** : `.env.example` avec `ACCESS_TOKEN=remplace-moi`, `PORT=3001`, `HOST=0.0.0.0`, `DB_PATH=./data/splashy.sqlite`, `LOG_LEVEL=info`, chaque ligne précédée du commentaire de Murphy. `apps/server/README.md` : configuration (`cp .env.example .env`), commandes (`pnpm dev`, `pnpm build && pnpm start`, `pnpm test`), API (`GET /health`, en-tête `Authorization: Bearer <code>`).

- [ ] **3.10 — Vérifier** : `pnpm --filter @splashy/server build && ACCESS_TOKEN=un-code-de-test PORT=3001 node apps/server/dist/server.js`, puis dans un autre terminal `curl -s -H 'Authorization: Bearer un-code-de-test' http://127.0.0.1:3001/health` → `{"status":"ok"}`. Arrêter avec Ctrl+C → sortie 0. Puis `pnpm check`.

- [ ] **3.11 — Commit, PR, revues, fusion** : `feat(server): squelette du serveur et route /health`.

---

## Tâche 4 — Base SQLite, migrations et réglages

Issue : `feat(server): base SQLite, migrations et table des réglages` · étiquette `serveur`.

**Fichiers :** `apps/server/{package.json,drizzle.config.ts}`, `apps/server/drizzle/` (généré), `apps/server/src/db/{schema,client,settings}.ts` et leurs tests, `apps/server/src/migrations.ts`, `src/routes/health.ts`, `src/app.ts`, `src/start.ts`, `test/helpers.ts`, `pnpm-workspace.yaml`.

- [ ] **4.1 — Dépendances** : `better-sqlite3`, `drizzle-orm` ; développement : `@types/better-sqlite3`, `drizzle-kit`. Script `"db:generate": "drizzle-kit generate"`. `drizzle.config.ts` repris de Murphy. Dans `pnpm-workspace.yaml`, autoriser la compilation de `better-sqlite3` (`allowBuilds: better-sqlite3: true`, commentaire : « module natif : télécharge ou compile son binaire à l'installation »). Dans `tsdown.config.ts`, `deps.neverBundle: ['better-sqlite3']`.

- [ ] **4.2 — Schéma** `src/db/schema.ts` :

  ```ts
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
      check('settings_threshold_below_reserve', sql`${table.refillThreshold} < ${table.reserveTarget}`),
    ],
  );
  ```

  Générer la migration : `pnpm --filter @splashy/server db:generate --name init` → `drizzle/0000_init.sql` et `drizzle/meta/`. Relire le SQL produit.

- [ ] **4.3 — `migrations.ts`** repris de Murphy tel quel.

- [ ] **4.4 — Tests de `createDb`** : d'abord, dans `test/helpers.ts`, exporter le dossier des migrations, utilisé par tous les tests de la base :

  ```ts
  import { fileURLToPath } from 'node:url';

  export const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));
  ```

  Puis `src/db/client.test.ts` (qui importe `migrationsFolder` de `../../test/helpers.js`), repris de Murphy en ne gardant que : le fichier de la base et ses `-wal`/`-shm` en `0600`, le dossier créé en `0700`, `journal_mode` à `wal`, `foreign_keys` actif, `MigrationsError` (sans chemin dans `cause`) si le dossier des migrations manque, et la base fermée dans ce cas ; plus :

  ```ts
  it('answers a ping once open, and refuses it once closed', () => {
    const db = createDb(':memory:', { migrationsFolder });
    expect(db.ping()).toBe(true);
    db.close();
    expect(db.ping()).toBe(false);
  });
  ```

  Voir échouer. Puis `src/db/client.ts`, repris de Murphy en ne gardant que `chmodIfPresent`, l'ouverture (dossier, droits, pragmas `journal_mode`, `foreign_keys`, `secure_delete`), `migrate` et `MigrationsError`, avec cette interface :

  ```ts
  export type DrizzleDb = BetterSQLite3Database<typeof schema>;

  export interface Db {
    settings: SettingsStore;
    /** `true` when the database answers a `SELECT 1`; never throws. */
    ping(): boolean;
    close(): void;
  }
  ```

  `ping` : `try { return sqlite.prepare('SELECT 1').pluck().get() === 1; } catch { return false; }`. Voir passer.

- [ ] **4.5 — Réglages** `src/db/settings.test.ts` :

  ```ts
  import { describe, expect, it } from 'vitest';
  import { createDb } from './client.js';
  import { migrationsFolder } from '../../test/helpers.js';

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
  ```

  Voir échouer. Puis `src/db/settings.ts` :

  ```ts
  import { count } from 'drizzle-orm';
  import type { DrizzleDb } from './client';
  import { settings } from './schema';

  export interface Settings {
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
        const { reserveTarget, refillThreshold, nightlyHour } = db.select().from(settings).get()!;
        return { reserveTarget, refillThreshold, nightlyHour };
      },
      count() {
        return db.select({ value: count() }).from(settings).get()?.value ?? 0;
      },
    };
  }
  ```

  (Si ESLint refuse le `!`, lire la ligne dans une variable et lever une `Error` si elle manque.) Voir passer.

- [ ] **4.6 — `/health` lit la base** : dans `test/helpers.ts`, ouvrir `createDb(':memory:', { migrationsFolder })` dans `buildTestApp`, le passer à `buildApp`, le fermer après l'app (`onTestFinished`), et renvoyer `db`. Ajouter à `health.test.ts` :

  ```ts
  it('answers 503 when the database no longer answers', async () => {
    const { app, db, authHeaders } = await buildTestApp();
    db.close();
    const response = await app.inject({ method: 'GET', url: '/health', headers: authHeaders });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      error: { code: 'unavailable', message: 'La base de données ne répond pas.' },
    });
  });
  ```

  Voir échouer. `AppDeps` reçoit `db: Db` (« possédée par l'appelant : `buildApp` ne la ferme jamais ») ; `healthRoutes` devient `FastifyPluginCallback<{ db: Pick<Db, 'ping'> }>` et lève `unavailable('La base de données ne répond pas.')` quand `ping()` renvoie `false`. Voir passer.

- [ ] **4.7 — Démarrage** : dans `start.ts`, ouvrir la base avant `buildApp` (`createDb(config.dbPath, { migrationsFolder: MIGRATIONS_FOLDER })`), la fermer après l'app dans `stop()` et en cas d'échec du démarrage ; remettre dans `CODE_MESSAGES` les messages de Murphy pour `EPERM`, `ENOENT`, `SQLITE_NOTADB`, `SQLITE_CANTOPEN`, `EACCES` hors `listen`, et le message de `MigrationsError`. Reprendre les tests correspondants de `start.test.ts` de Murphy (base créée en `0600`, base fermée si `listen` échoue). Voir échouer, puis passer.

- [ ] **4.8 — Vérifier** : `pnpm --filter @splashy/server build`, démarrer comme en 3.10 avec `DB_PATH=/tmp/splashy-essai/splashy.sqlite`, `curl` sur `/health` → `{"status":"ok"}` ; `stat -c %a /tmp/splashy-essai/splashy.sqlite` → `600`. Supprimer `/tmp/splashy-essai`. Puis `pnpm check`.

- [ ] **4.9 — Commit, PR, revues, fusion** : `feat(server): base SQLite, migrations et table des réglages`.

---

## Tâche 5 — Image Docker du serveur

Issue : `chore(server): image Docker et workflow de construction` · étiquettes `serveur`, `ci`.

**Fichiers :** `apps/server/Dockerfile`, `.dockerignore`, `.github/workflows/docker.yml`, `.github/dependabot.yml`, `apps/server/README.md`.

- [ ] **5.1 — `Dockerfile`** repris de Murphy (même image `node:24-slim` épinglée par empreinte), avec : `@splashy/server` dans les commandes `pnpm --filter`, `ENV PORT=3001` et `DB_PATH=/data/splashy.sqlite`, `EXPOSE 3001`, et le `HEALTHCHECK` de Murphy avec le port par défaut `3001`. Garder le retrait de `npm`, `npx`, `corepack`, `yarn` et l'utilisateur `1000:1000`.

- [ ] **5.2 — `.dockerignore`** et **`docker.yml`** repris de Murphy ; dans `docker.yml`, l'image devient `ghcr.io/<propriétaire>/splashy-server`.

- [ ] **5.3 — Dependabot** : ajouter l'entrée `docker` de Murphy (dossier `/apps/server`, étiquettes `dependencies` et `serveur`, majeures de `node` ignorées).

- [ ] **5.4 — Vérifier en local** :

  ```bash
  docker build -f apps/server/Dockerfile -t splashy-server:essai .
  docker run -d --name splashy-essai -e ACCESS_TOKEN=un-code-de-test -p 3001:3001 splashy-server:essai
  sleep 15; docker inspect --format '{{.State.Health.Status}}' splashy-essai   # healthy
  curl -s -H 'Authorization: Bearer un-code-de-test' http://127.0.0.1:3001/health   # {"status":"ok"}
  docker rm -f splashy-essai && docker image rm splashy-server:essai
  ```

- [ ] **5.5 — README du serveur** : section « Docker » (construire l'image, la lancer avec `--env-file`, volume `/data`). Puis `pnpm check`.

- [ ] **5.6 — Commit, PR, revues, fusion** : `chore(server): image Docker et workflow de construction`. Attendu sur la PR : le workflow « Docker » construit l'image.

---

## Tâche 6 — Déploiement sur le PC et mise à jour automatique

Issue : `chore(deploy): compose et mise à jour automatique du serveur` · étiquette `serveur`.

**Fichiers :** `deploy/{compose.yaml,splashy-update,splashy-update.service,splashy-update.timer}`, `apps/server/test/{deployCompose,deployUnits,deployUpdate}.test.ts`, `apps/server/vitest.config.ts`, `knip.json`, `apps/server/README.md`.

- [ ] **6.1 — Tests d'abord** : reprendre `deployCompose.test.ts`, `deployUnits.test.ts` et `deployUpdate.test.ts` de Murphy, renommés (`MURPHY_HOME` → `SPLASHY_HOME`, `murphy-update` → `splashy-update`, conteneur `murphy` → `splashy`, image `murphy-server` → `splashy-server`, port `3000` → `3001`). Retirer de `deployCompose.test.ts` tout ce qui concerne le service `searxng`. Lancer → échec (fichiers absents).

- [ ] **6.2 — `deploy/compose.yaml`** repris de Murphy, sans le service `searxng` ni `depends_on`, ni `SEARXNG_URL` : `name: splashy`, service `splashy`, `image: splashy-server:${SPLASHY_IMAGE:-latest}`, `container_name: splashy`, `env_file: ${SPLASHY_HOME:-$HOME/splashy}/splashy.env`, `ports: ['3001:3001']`, volume `${SPLASHY_HOME:-$HOME/splashy}/data` → `/data`, `TZ: Europe/Paris`. Garder un commentaire : « SearXNG (celui de Murphy) sera branché à l'étape de collecte. »

- [ ] **6.3 — `deploy/splashy-update`**, `.service`, `.timer` : repris de `murphy-update` et de ses unités, avec les mêmes renommages (`MURPHY_*` → `SPLASHY_*`, `~/murphy` → `~/splashy`, descriptions en « Splashy »). Le script suit `origin/dev`, comme celui de Murphy. `chmod +x deploy/splashy-update`. Lancer les tests → vert.

- [ ] **6.4 — Couverture et Knip** : vérifier que `apps/server/vitest.config.ts` inclut bien `test/**/*.test.ts` dans les tests (c'est le comportement par défaut de Vitest) ; dans `knip.json`, `".": { "ignoreBinaries": ["flock"] }` (commentaire de Murphy).

- [ ] **6.5 — README du serveur, section « Sur le PC »** : reprendre celle de Murphy, adaptée : clone de déploiement dans `~/splashy/src` (distinct du dossier de développement), `~/splashy/splashy.env` en `0600` avec un vrai `ACCESS_TOKEN`, `~/splashy/data` en `0700`, premier lancement `docker compose -f deploy/compose.yaml up -d`, installation du timer (`ln -s` des deux unités dans `~/.config/systemd/user/`, `systemctl --user daemon-reload && systemctl --user enable --now splashy-update.timer`), `loginctl enable-linger`, journal `~/splashy/update.log`, sauvegardes `~/splashy/backups/`.

- [ ] **6.6 — Vérifier** : `pnpm check`. L'installation réelle sur le PC est faite par le propriétaire en suivant le README, après la fusion.

- [ ] **6.7 — Commit, PR, revues, fusion** : `chore(deploy): compose et mise à jour automatique du serveur`.

---

## Tâche 7 — Coquille de l'appli : thème, polices, icônes et onglets

Issue : `feat(mobile): coquille de l'appli, thème et onglets` · étiquette `mobile`.

**Fichiers :** `apps/mobile/{package.json,app.json,tsconfig.json,jest.config.js,index.ts,README.md,.gitignore}`, `apps/mobile/src/{theme,fonts}.ts`, `apps/mobile/src/components/{icons.ts,Icon.tsx,common.ts}`, `apps/mobile/src/app/_layout.tsx`, `apps/mobile/src/app/(tabs)/{_layout,index,saved,settings}.tsx`, `apps/mobile/test/*`, `.github/workflows/ci.yml`, `knip.json`, `pnpm-workspace.yaml`.

- [ ] **7.1 — Paquet** : `package.json` nommé `@splashy/mobile`, mêmes scripts que Murphy sans `icons` ni `sound`. Dépendances, aux versions exactes de Murphy (`ae6a511`) : `expo`, `expo-router`, `expo-font`, `expo-constants`, `expo-linking`, `expo-splash-screen`, `expo-status-bar`, `expo-system-ui`, `expo-build-properties`, `expo-dev-client`, `@expo-google-fonts/plus-jakarta-sans`, `lucide-react-native`, `react`, `react-dom`, `react-native`, `react-native-safe-area-context`, `react-native-screens`, `react-native-svg`, `@splashy/shared`, `zod`. Développement : `@testing-library/react-native`, `@types/jest`, `@types/node`, `@types/react`, `jest`, `jest-expo`, `test-renderer`, `typescript`. Puis `pnpm install` et `pnpm --filter @splashy/mobile exec expo install --check` → aucune version à corriger. Ajouter dans `pnpm-workspace.yaml` les `allowBuilds` que l'installation demande (Murphy : `'@parcel/watcher': false`).
  `.gitignore` et `tsconfig.json` repris de Murphy. `index.ts` : `import 'expo-router/entry';`.

- [ ] **7.2 — `app.json`** :

  ```json
  {
    "expo": {
      "name": "Splashy",
      "slug": "splashy",
      "version": "1.0.0",
      "orientation": "portrait",
      "scheme": "splashy",
      "userInterfaceStyle": "dark",
      "backgroundColor": "#000000",
      "android": {
        "package": "dev.splashy.app",
        "predictiveBackGestureEnabled": false,
        "blockedPermissions": [
          "android.permission.READ_EXTERNAL_STORAGE",
          "android.permission.WRITE_EXTERNAL_STORAGE"
        ]
      },
      "updates": { "enabled": false },
      "plugins": [
        "expo-router",
        ["expo-splash-screen", { "backgroundColor": "#000000" }],
        ["expo-build-properties", { "android": { "usesCleartextTraffic": true } }],
        "expo-font",
        "expo-status-bar"
      ],
      "experiments": { "typedRoutes": true, "reactCompiler": true }
    }
  }
  ```

  Pas d'icône : celle d'Expo par défaut jusqu'à l'étape du logo.

- [ ] **7.3 — `jest.config.js`** : `preset: 'jest-expo'`, le `moduleNameMapper` des deux motifs Lucide de Murphy, `collectCoverageFrom: ['src/**/*.{ts,tsx}']`, `coverageReporters` et `coverageThreshold` (90/90/90/85) de Murphy, `process.env.TZ = 'Pacific/Kiritimati'`. Ni `setupFiles`, ni motif FlashList, ni doublure de notifications.

- [ ] **7.4 — Thème** : test `test/theme.test.ts` :

  ```ts
  import { colors, familyColors } from '../src/theme';

  describe('theme', () => {
    it("keeps Murphy's black and violet", () => {
      expect(colors.background).toBe('#000000');
      expect(colors.surface).toBe('#0A0A0A');
      expect(colors.accent).toBe('#A78BFA');
    });

    it('gives each family the colour of the validated mockups', () => {
      expect(familyColors).toEqual({
        news: '#FCD34D',
        culture: '#A78BFA',
        cinema: '#86EFAC',
        sport: '#7DD3FC',
      });
    });
  });
  ```

  Voir échouer. Reprendre `src/theme.ts` de Murphy en gardant `colors` (fond, surface, bordures, textes, accent, `accentDim`, `danger`, `success`, `successBackground`, boutons, `backdrop`), `fontFamily`, les tailles de texte, rayons et espacements, `ICON_STROKE`, `iconSize`, et le thème de navigation ; retirer les couleurs propres à Murphy (bulles, mémoire, agenda, entraînement). Ajouter :

  ```ts
  /** The colour of each family (spec, « Catégories »): the strip above a title, the halo of a card. */
  export const familyColors = Object.freeze({
    news: '#FCD34D',
    culture: '#A78BFA',
    cinema: '#86EFAC',
    sport: '#7DD3FC',
  });
  ```

  Reprendre aussi `test/noHardcodedColors.test.ts` de Murphy (aucune couleur écrite en dur hors de `theme.ts`). Voir passer.

- [ ] **7.5 — Polices et icônes** : reprendre `src/fonts.ts` et `test/fonts.test.ts` de Murphy tels quels ; `src/components/common.ts` (seulement `HIDDEN`), `Icon.tsx` et `test/noIconSigns.test.tsx` de Murphy ; `src/components/icons.ts` réduit aux icônes de la barre et de la connexion :

  ```ts
  import Bookmark from 'lucide-react-native/icons/bookmark';
  import Newspaper from 'lucide-react-native/icons/newspaper';
  import Settings from 'lucide-react-native/icons/settings';

  export { Bookmark, Newspaper, Settings };
  ```

- [ ] **7.6 — Onglets** : test `test/tabs.test.tsx` avec `renderRouter` d'`expo-router/testing-library` :

  ```tsx
  import { renderRouter, screen } from 'expo-router/testing-library';

  import TabsLayout from '../src/app/(tabs)/_layout';
  import Feed from '../src/app/(tabs)/index';
  import Saved from '../src/app/(tabs)/saved';
  import SettingsScreen from '../src/app/(tabs)/settings';

  describe('tabs', () => {
    it('shows the three tabs, the feed first', () => {
      renderRouter(
        { '(tabs)/_layout': TabsLayout, '(tabs)/index': Feed, '(tabs)/saved': Saved, '(tabs)/settings': SettingsScreen },
        { initialUrl: '/' },
      );
      expect(screen.getByRole('tab', { name: 'Fil' })).toBeTruthy();
      expect(screen.getByRole('tab', { name: 'Enregistrés' })).toBeTruthy();
      expect(screen.getByRole('tab', { name: 'Réglages' })).toBeTruthy();
      expect(screen.getByText('Bientôt tes premiers posts')).toBeTruthy();
    });
  });
  ```

  Voir échouer. Puis `(tabs)/_layout.tsx` : `<Tabs>` d'expo-router, `headerShown: false`, barre translucide (`tabBarStyle` : `position: 'absolute'`, fond `colors.backdrop`, bordure `colors.border`), couleurs actives et inactives `colors.textStrong` et `colors.textSecondary`, icônes `Newspaper`, `Bookmark`, `Settings` par `Icon`, titres « Fil », « Enregistrés », « Réglages ». `index.tsx`, `saved.tsx` et `settings.tsx` : un écran noir centré avec un texte (« Bientôt tes premiers posts », « Rien d'enregistré pour l'instant », « Réglages ») en `fontFamily.medium`, couleur `colors.textSecondary`. Voir passer.

- [ ] **7.7 — `_layout.tsx` racine** : test `test/layout.test.tsx` repris de Murphy (l'écran de démarrage reste affiché tant que les polices ne sont pas chargées ; il disparaît ensuite). Voir échouer. Puis `_layout.tsx` : `SplashScreen.preventAutoHideAsync()`, `useFonts(fontMap)`, `SplashScreen.hideAsync()` une fois chargées, `ThemeProvider` avec le thème de navigation, `StatusBar style="light"`, `<Stack screenOptions={{ headerShown: false }} />`. Voir passer.

- [ ] **7.8 — CI** : dans `ci.yml`, remettre `matrix.part: [appli, serveur]` et les deux étapes « Cache de Jest » de Murphy avec la variable `extra`, telles que dans Murphy. `knip.json` : `"apps/mobile": {}`.

- [ ] **7.9 — Vérifier** : `pnpm check` ; `pnpm --filter @splashy/mobile start`, ouvrir sur un téléphone ou un émulateur avec le client de développement : trois onglets, fond noir, police Plus Jakarta Sans. `apps/mobile/README.md` : lancer en développement et construire l'APK comme pour Murphy.

- [ ] **7.10 — Commit, PR, revues, fusion** : `feat(mobile): coquille de l'appli, thème et onglets`.

---

## Tâche 8 — Connexion de l'appli au serveur

Issue : `feat(mobile): connexion au serveur Splashy` · étiquette `mobile`.

**Fichiers :** `apps/mobile/package.json`, `app.json`, `.env.example`, `src/settings/{validation,storage,store,defaultServerUrl}.ts`, `src/api/{fetch,errors,client}.ts`, `src/app/connect.tsx`, `src/app/_layout.tsx`, `src/app/(tabs)/settings.tsx`, `test/secureStore.ts`, `test/fakeServer.ts`, tests associés.

- [ ] **8.1 — Dépendances** : `expo-secure-store`, `zustand` (versions de Murphy) ; plugin `["expo-secure-store", { "faceIDPermission": false }]` dans `app.json`. `.env.example` : `EXPO_PUBLIC_DEFAULT_SERVER_URL=` (vide, avec le commentaire de Murphy).

- [ ] **8.2 — Réglages** : reprendre de Murphy, tests d'abord, `src/settings/validation.ts`, `storage.ts` (clés `splashy.serverUrl` et `splashy.accessToken`), `store.ts`, `defaultServerUrl.ts`, la doublure `test/secureStore.ts` et leurs tests. Le type `Settings` (`{ serverUrl: string; accessToken: string }`) est déclaré dans `src/api/client.ts` (étape 8.4).

- [ ] **8.3 — Erreurs** : reprendre `src/api/fetch.ts` tel quel, et `src/api/errors.ts` avec ses tests, en retirant le cas `not_found` et l'option `conversationRoute`, et avec `offline: 'Impossible de joindre le serveur Splashy.'`.

- [ ] **8.4 — Client** : tests `src/api/client.test.ts` (faux `fetch` de `test/fakeServer.ts`, repris de Murphy et réduit à `/health`) :
  - `health()` appelle `GET <serverUrl>/health` avec `Authorization: Bearer <code>` et `redirect: 'error'`, et renvoie `{ status: 'ok' }` ;
  - un 401 devient `ApiError` de type `unauthorized` ;
  - un 503 avec l'enveloppe devient `server` avec le message du serveur ;
  - une réponse illisible devient `invalid-response` ;
  - une requête qui dépasse le délai (15 s, horloge factice) devient `offline`, et la requête est annulée ;
  - le code d'accès n'apparaît jamais dans le message d'une erreur.

  Voir échouer. Puis `src/api/client.ts` : `Settings`, `Timers`, `ApiClient = { health(): Promise<HealthResponse> }`, `createApiClient({ getSettings, fetch, timeoutMs?, timers? })`, avec la mécanique de requête de Murphy (délai par `AbortController`, `redirect: 'error'`, lecture du corps en texte, `failureFromResponse`, validation par `healthResponseSchema`). Voir passer.

- [ ] **8.5 — Écran de connexion** : tests `test/connect.test.tsx` :
  - l'adresse proposée vient de `EXPO_PUBLIC_DEFAULT_SERVER_URL` ;
  - « Se connecter » avec une adresse invalide affiche le message de `validateServerUrl` sans appeler le serveur ;
  - avec un bon code, le serveur est appelé, les réglages sont enregistrés, et l'appli passe aux onglets ;
  - avec un mauvais code, « Code d'accès incorrect. » s'affiche et rien n'est enregistré ;
  - serveur injoignable : « Impossible de joindre le serveur Splashy. », rien n'est enregistré.

  Voir échouer. Puis `src/app/connect.tsx` : titre « Splashy », champs « Adresse du serveur » (clavier URL, sans correction) et « Code d'accès » (masqué), bouton « Se connecter » désactivé pendant l'appel, message d'erreur sous le bouton en `colors.danger` ; à la réussite, `useSettingsStore.getState().save(settings)` puis `router.replace('/')`. Voir passer.

- [ ] **8.6 — Redirection** : dans `test/layout.test.tsx`, ajouter : sans réglages enregistrés, l'appli ouvre `/connect` ; avec des réglages, elle ouvre le Fil. Voir échouer. Puis `_layout.tsx` charge les réglages (`useSettingsStore.getState().load()`) au démarrage et, tant que `settings === null`, redirige vers `/connect` (`<Redirect href="/connect" />` dans le groupe `(tabs)`). Voir passer.

- [ ] **8.7 — Réglages : état de la connexion** : tests de `(tabs)/settings.tsx` : l'adresse enregistrée s'affiche ; « Connecté » quand `/health` répond, sinon le message de l'échec ; « Changer de serveur » ouvre `/connect`. Voir échouer. Implémenter. Voir passer.

- [ ] **8.8 — Vérifier** : `pnpm check`. Puis le parcours réel : serveur lancé sur le PC (tâche 6 ou `pnpm --filter @splashy/server dev`), APK installé sur le téléphone, saisie de l'adresse du PC et du code → « Connecté » dans les Réglages. Ce parcours est fait par le propriétaire.

- [ ] **8.9 — Commit, PR, revues, fusion** : `feat(mobile): connexion au serveur Splashy`.

---

## Fin de l'étape

- [x] Mettre à jour la feuille de route : étape 1 « Terminée », avec la date.
- [ ] Le propriétaire teste `dev` (serveur sur le PC, APK sur le téléphone) puis, s'il le valide, ouvre la PR `dev → main` intitulée `chore(release): version stable du AAAA-MM-JJ`, fusionnée en merge commit.
- [ ] L'étape 2 ne démarre qu'avec le propriétaire.
