# Splashy

Splashy remplace le temps passé sur Instagram par un fil plein écran d'articles courts, fiables et sourcés. Ces articles sont générés pendant la nuit par une IA à partir de médias de confiance, et chacun renvoie vers l'article d'origine.

## Structure du dépôt

- `apps/server` : le serveur Node local qui génère et sert le fil (arrive dans les tâches suivantes de l'étape 1).
- `apps/mobile` : l'appli Android (Expo) (arrive dans les tâches suivantes de l'étape 1).
- `packages/shared` : le paquet partagé entre serveur et appli (schémas zod, code d'accès).
- `deploy` : les fichiers de déploiement du serveur (arrive plus tard).
- `docs` : la spec, les plans et la feuille de route.

## Démarrer

```sh
corepack enable
pnpm install
pnpm check
```

## Documentation

- [Spec de conception](docs/superpowers/specs/2026-12-08-splashy-design.md)
- [Feuille de route](docs/superpowers/plans/feuille-de-route.md)
- [Contribuer](CONTRIBUTING.md)
