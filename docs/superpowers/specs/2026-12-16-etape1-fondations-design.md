# Splashy — Étape 1 : fondations (design)

Statut : **validée le 2026-12-16** (discussion avec le propriétaire). Elle découle du [design global](2026-12-08-splashy-design.md), qui reste la référence pour le produit.

## But

Poser un dépôt propre et un squelette qui marche de bout en bout, sans aucun contenu : l'outillage et les protections de Murphy, un serveur qui répond, une appli installable qui s'y connecte, et le déploiement automatique sur le PC. Les étapes suivantes n'ont plus qu'à ajouter des fonctionnalités.

À la fin de l'étape, le propriétaire installe l'APK, saisit l'adresse du serveur et le code d'accès, et voit « Connecté » ; le serveur tourne dans Docker sur le PC et se met à jour seul quand `dev` avance.

## Décisions du propriétaire

| Sujet | Décision |
| --- | --- |
| Outillage | **Tout celui de Murphy** dès maintenant, adapté à Splashy, **sauf les parcours e2e Maestro**, ajoutés à l'étape où l'appli a de vrais écrans |
| Langage du serveur | **TypeScript** (Rust écarté : serveur limité par le réseau et GLM, perte des schémas partagés avec l'appli et du code de Murphy, deux chaînes d'outils à maintenir) |
| Déploiement | **Docker comme Murphy**, avec la **mise à jour automatique** (`splashy-update` + timer systemd) dès cette étape |
| Code de Murphy | **Copier et adapter** : chaque module est recopié avec ses tests quand une étape en a besoin, avec un en-tête qui indique son origine ; les deux dépôts restent indépendants |
| Contenu de l'étape | **Squelette qui marche de bout en bout** (serveur, shared, appli avec connexion), sans contenu |
| GitHub | Dépôt **public** `splashy`, créé **quand le propriétaire donne le feu vert** ; tout le reste se prépare en local d'ici là |

## Organisation du dépôt

```
apps/server        @splashy/server   Fastify + Drizzle + better-sqlite3
apps/mobile        @splashy/mobile   Expo SDK 58 + expo-router
packages/shared    @splashy/shared   schémas zod de l'API
deploy/            compose.yaml, splashy-update, splashy-update.service, splashy-update.timer
docs/superpowers/  specs/, plans/ (feuille de route)
scripts/           github-setup.sh (étiquettes, jalons)
.github/           workflows, dependabot.yml, rulesets, modèles d'issue et de PR
```

## Outillage (repris de Murphy)

- **pnpm** (version fixée par `packageManager`), `catalog:` pour les versions partagées, `minimumReleaseAge` de 7 jours, `strictDepBuilds`, `blockExoticSubdeps`, `trustPolicy: no-downgrade`.
- **Node 24** (`.nvmrc`), `engines` à `>=24.2`.
- **TypeScript** strict (`tsconfig.base.json` de Murphy), **ESLint** `strictTypeChecked` + `stylisticTypeChecked`, `switch-exhaustiveness-check`, `no-console` dans le serveur, règle d'import des icônes Lucide par chemin dans l'appli, **Prettier** (guillemets simples, virgules finales, 100 colonnes), **EditorConfig**.
- **lefthook** en pre-commit : secretlint, Prettier, ESLint sur les fichiers indexés.
- **Knip**, **secretlint**, `osv-scanner.toml` (vide au départ), `sonar-project.properties`.
- `pnpm check` = peers, format, lint, types, tests avec couverture, Knip, secretlint. Il doit passer avant toute PR.
- Couverture minimale : `packages/shared` 100 % ; serveur et appli 90 % lignes, fonctions, instructions, 85 % branches.

Adaptations :

- Lockfile neuf : dernières versions publiées depuis plus de 7 jours. Les `overrides` de Murphy ne sont pas recopiés ; une surcharge n'est ajoutée que si OSV-Scanner signale une alerte sur Splashy.
- Dependabot : l'exception sur `marked` et les exceptions Knip propres à Murphy disparaissent.

## CI, sécurité et dépendances

- `ci.yml` : contrôle obligatoire **`quality`**, qui réunit `vérifications` (format, lint, types, Knip, secretlint) et `tests` en deux morceaux (appli, serveur + shared) ; SonarCloud ignoré tant que le secret `SONAR_TOKEN` manque. Une PR de documentation seule ne lance que le format et secretlint. La ligne qui lit `apps/mobile/e2e/selection.json` est retirée tant que Maestro n'existe pas.
- `security.yml` : **CodeQL**, **Semgrep**, **OSV-Scanner** (et passage hebdomadaire sur `main`), **Gitleaks**.
- `docker.yml` : construction de l'image sur PR quand un fichier lu par l'image change, publication sur `ghcr.io` depuis `main`.
- `pr-main.yml` : contrôle **`source-branch`** (une PR vers `main` part de `dev`).
- Toutes les actions épinglées par empreinte SHA, `persist-credentials: false`, permissions minimales.
- **Dependabot** : npm, github-actions, docker ; délai de 7 jours ; mineures et correctifs groupés ; versions majeures de TypeScript et de `@types/node` ignorées ; paquets du SDK Expo ignorés (ils montent avec `expo install --fix`).
- Modèles d'issue (bug, fonctionnalité) et de PR repris de Murphy.

## Le serveur (`apps/server`)

Les décisions (sélection, poids, verdict de vérification) seront des fonctions pures ; tout ce qui touche l'extérieur (GLM, RSS, SearXNG, Wikimedia, SQLite, horloge) passe par une petite interface. Les tests branchent des faux, `start.ts` branche les vrais.

```
src/
  server.ts, start.ts   point d'entrée, assemblage des vrais services
  app.ts                buildApp(deps) : Fastify, plugins, routes
  config.ts             environnement validé par zod
  logger.ts, auth.ts, rateLimit.ts
  db/                   schema.ts, migrations, un repo par table
  routes/               health
  llm/, factory/, scheduler/, learning/, web/   (étapes suivantes)
test/
  helpers.ts
```

Contenu de l'étape 1 :

- **Configuration** par variables d'environnement validées par zod ; le serveur refuse de démarrer si une valeur manque ou si le code d'accès vaut encore l'exemple. `.env.example` avec des valeurs factices : `ACCESS_TOKEN`, `PORT` (3001), `HOST`, `DB_PATH`, `LOG_LEVEL`. Les variables du modèle (`LLM_*`) arrivent à l'étape 2, avec le premier code qui l'appelle.
- **Journaux** bornés, sans secret ni contenu complet.
- **Code d'accès** demandé sur toutes les routes (`Authorization: Bearer`), comparé à temps constant ; limitation de débit.
- **SQLite** en WAL, fichier et fichiers annexes en `0600`, migrations Drizzle générées, suivies par Git et appliquées au démarrage. Première table : **`settings`**, une seule ligne : réserve de posts (80), seuil de relance (15), heure de la génération nocturne (5 h).
- **Route `/health`** : lit la base (`SELECT 1`) et répond `{ "status": "ok" }` au format du schéma de `@splashy/shared`, ou une erreur 503 si la base ne répond pas ; c'est aussi le contrôle de santé du conteneur.
- L'**interface `Llm`**, le client compatible OpenAI repris de Murphy et le **faux modèle** des tests arrivent à l'étape 2, avec la fabrique qui les utilise : à l'étape 1, rien ne les appellerait (et Knip le refuserait).
- **Dockerfile** repris de Murphy : image `node:24-slim` épinglée par empreinte, utilisateur non root, `npm`/`corepack`/`yarn` retirés, volume `/data`, contrôle de santé sur `/health`.

Un seul processus sert l'API et, plus tard, le planificateur ; seule l'extraction HTML (étape 2) tournera dans un processus à part, comme dans Murphy.

## `packages/shared`

Seulement ce que le serveur et l'appli doivent comprendre de la même façon, avec zod pour seule dépendance (ni React, ni Node) :

- `health.ts` : schéma de la réponse de `/health` ;
- `apiError.ts` : enveloppe des erreurs de l'API (`{ error: { code, message } }`) ;
- `accessToken.ts` : règles du code d'accès (longueur minimale, valeur d'exemple refusée).

Le catalogue des familles et des genres, les posts, les interactions et les réglages y entreront à leurs étapes.

## L'appli (`apps/mobile`)

```
app.json              « Splashy », dev.splashy.app, schéma splashy://, thème sombre, logo provisoire
src/app/
  _layout.tsx         polices, thème, redirection vers connect si aucun serveur n'est réglé
  connect.tsx         adresse + code d'accès → appel /health → « Connecté »
  (tabs)/_layout.tsx  barre du bas translucide : Fil, Enregistrés, Réglages
  (tabs)/index.tsx    Fil vide (« Bientôt tes premiers posts »)
  (tabs)/saved.tsx    Enregistrés vide
  (tabs)/settings.tsx serveur réglé et état de la connexion, bouton pour le changer
src/api/              client.ts (fetch, Bearer, délai, validation zod), errors.ts, health.ts
src/theme.ts          jetons de Murphy + couleurs des 4 familles ; seul fichier avec des couleurs en dur
src/fonts.ts          Plus Jakarta Sans
src/components/       icons.ts (Lucide par chemin), Icon.tsx
src/settings/         adresse et code d'accès dans expo-secure-store
test/                 doublures Jest
```

- Expo SDK 58 (comme Murphy), React Compiler, typed routes ; tests avec jest-expo et Testing Library.
- Trafic HTTP en clair autorisé (serveur sur le réseau local), comme Murphy.
- L'APK se construit comme celui de Murphy. Le logo définitif reste à créer.

## Déploiement sur le PC

- `deploy/compose.yaml` : service `splashy`, image construite depuis `apps/server/Dockerfile`, port **3001**, `restart: unless-stopped`, fuseau `Europe/Paris`. Tout passe par `SPLASHY_HOME` (par défaut `~/splashy`) : `splashy.env`, `data/`, `backups/`, et le clone de déploiement `src/`, distinct du dossier de développement. Aucun chemin absolu ni secret dans le dépôt.
- `deploy/splashy-update` (repris de `murphy-update`, avec ses tests) et son timer systemd toutes les 5 minutes : si `origin/dev` a avancé, construction de l'image, sauvegarde de `data/` (5 dernières gardées), relance, attente du contrôle de santé, **retour à l'image et aux données précédentes** si le serveur ne démarre pas, journal sans secret.
- SearXNG n'est pas branché à cette étape : il le sera à l'étape de collecte, sur le réseau Docker de Murphy, pour ne pas lancer un second SearXNG.

## GitHub (au feu vert du propriétaire)

1. Créer le dépôt public `splashy`, pousser `main`, créer `dev` et en faire la branche par défaut.
2. Activer : mises à jour de sécurité Dependabot, secret scanning et protection au push ; ne pas supprimer les branches après fusion.
3. Lancer `scripts/github-setup.sh` : étiquettes de Murphy plus `fabrique`, un jalon par étape.
4. Fusionner les PR de l'étape 1 dans `dev` ; **activer les rulesets** (`dev` en squash, `main` en merge commit avec `source-branch`, `archive/**` interdites) **juste après la fusion de la PR qui crée la CI**, sinon les contrôles obligatoires n'existent pas encore et toutes les PR restent bloquées.

Avant le premier push, le propriétaire choisit l'adresse e-mail des commits (adresse personnelle ou adresse `noreply` de GitHub) : elle devient publique avec le dépôt.

## Feuille de route proposée

Chaque étape démarre par une discussion avec le propriétaire, des maquettes s'il y a de l'interface et un découpage en issues validé.

1. **Fondations** : ce document.
2. **La fabrique, version actualité** : interface `Llm`, client GLM et faux modèle, RSS de la liste blanche, lecteur de pages, rédaction et vérification par GLM, posts en base, génération lancée à la main.
3. **Le fil** : fil plein écran, carte typographique, sources, liker / enregistrer / partager, menu ✕, Enregistrés.
4. **Toutes les familles et les images** : SearXNG, Wikimedia, cinéma, sport, cartes « verre & image ».
5. **Goûts et réservoir** : genres au premier lancement, Réglages, poids d'apprentissage, génération nocturne et vagues de journée.
6. Ensuite : logo et icône définitifs, parcours Maestro au fil des écrans.

## Tests

- TDD strict : chaque comportement du serveur, de shared et de l'appli commence par un test qui échoue.
- Serveur : `buildApp` testé par injection (`app.inject`), base SQLite en mémoire ou temporaire.
- Script de mise à jour : tests repris de Murphy (faux `docker`, faux `git`).
- `pnpm check` vert en local, puis CI verte, avant chaque fusion ; revues par agents (bugs, sécurité, propreté).

## Hors périmètre de l'étape 1

- Tout contenu : collecte, fabrique, posts, fil, genres, apprentissage, réservoir.
- Parcours e2e Maestro.
- Logo et icône définitifs.
- Branchement de SearXNG.
