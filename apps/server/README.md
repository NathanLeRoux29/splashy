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

## Docker

L'image contient le serveur construit et ses dépendances, **sans aucun secret** : la configuration arrive par l'environnement au lancement.

La construire **depuis la racine du dépôt** :

```sh
docker build -f apps/server/Dockerfile -t splashy-server .
```

Les fichiers `.env`, les bases SQLite et les dossiers `data/` sont exclus du contexte de construction : ils n'entrent jamais dans l'image.

Lancer le conteneur : écrire la configuration dans un fichier dédié, **hors du dépôt** (par exemple `~/splashy/splashy.env`, lisible par toi seul : `chmod 600`), une ligne `VARIABLE=valeur` par variable, **sans guillemets**. **Ne mets pas `DB_PATH`** dans ce fichier : l'image le fixe à `/data/splashy.sqlite`, dans le volume.

```sh
docker run -d --name splashy \
  --env-file ~/splashy/splashy.env \
  -p 3001:3001 \
  -v splashy-data:/data \
  splashy-server
```

Ce que fixe l'image :

- `PORT=3001`, `HOST=0.0.0.0` et `DB_PATH=/data/splashy.sqlite` ;
- le port **3001** est exposé ; `-p 3001:3001` le rend joignable sur la machine hôte ;
- la base vit dans le **volume `/data`** : avec `-v splashy-data:/data`, un volume nommé garde la base quand le conteneur est recréé ;
- le serveur tourne sous l'utilisateur non root **uid 1000** (`node`). Le serveur applique `chmod 600` à la base à chaque démarrage : un dossier de la machine monté sur `/data` (plutôt qu'un volume nommé) doit donc appartenir à l'uid 1000 avant le premier lancement.

Le conteneur embarque un **contrôle de santé** qui appelle `/health` toutes les 30 s (délai 5 s, 3 essais, 10 s de grâce au démarrage), avec le code d'accès lu dans l'environnement du conteneur : `ACCESS_TOKEN` doit donc être présent dans le `--env-file` ou passé avec `-e`, sinon chaque contrôle écrirait un 401 dans le journal. Le conteneur passe `healthy` quand le serveur répond `200` :

```sh
docker inspect --format '{{.State.Health.Status}}' splashy
```
