# Serveur Splashy

Serveur Fastify de Splashy. Pour l'instant, il n'expose que `GET /health`.

## Configuration

```sh
cp .env.example .env
```

Puis remplacer les valeurs factices de `.env` (le fichier n'est jamais suivi par Git). `ACCESS_TOKEN` est obligatoire : le serveur refuse de démarrer avec la valeur d'exemple. Les autres variables ont une valeur par défaut (voir `.env.example`).

## Commandes

```sh
pnpm dev                  # serveur en rechargement automatique
pnpm build && pnpm start  # version compilée
pnpm test                 # tests
```

## API

Toutes les routes demandent l'en-tête `Authorization: Bearer <code>`, où `<code>` est la valeur de `ACCESS_TOKEN`.

- `GET /health` : répond `{"status":"ok"}`.

Les erreurs ont la forme `{"error":{"code":"…","message":"…"}}`.
