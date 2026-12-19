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

## Sur le PC

Le dossier [`deploy/`](../../deploy/) du dépôt rassemble tout ce qu'il faut pour que le serveur se lance avec le PC, revienne seul après un plantage et se mette à jour tout seul après chaque fusion sur `dev` :

- [`deploy/compose.yaml`](../../deploy/compose.yaml) : le conteneur `splashy`, construit depuis `apps/server/Dockerfile` ;
- [`deploy/splashy-update`](../../deploy/splashy-update) : le script de mise à jour, lancé par un minuteur ;
- [`deploy/splashy-update.service`](../../deploy/splashy-update.service) et [`deploy/splashy-update.timer`](../../deploy/splashy-update.timer) : les unités systemd utilisateur qui le lancent toutes les 5 minutes et au démarrage du PC.

Tout vit dans `~/splashy` (réglable avec la variable `SPLASHY_HOME`) : `src`, le clone du dépôt qui sert au déploiement, **distinct du dossier de développement** ; `splashy.env`, la configuration, hors du dépôt ; `data`, la base SQLite ; `backups`, les 5 dernières sauvegardes des données ; `update.log`, l'état des mises à jour. Aucun chemin absolu dans ces fichiers : tout passe par `SPLASHY_HOME`. Le script de mise à jour ne touche jamais un dossier de développement : il ne travaille que dans son clone.

Si tu poses `SPLASHY_HOME` ailleurs que dans `~/splashy`, ajuste aussi le `ExecStart=` de `splashy-update.service` (ou ajoute-lui une ligne `Environment=SPLASHY_HOME=…`) : le chemin du script à lancer y est écrit avec `%h/splashy`.

### Installation, pas à pas

1. **Le clone.** Crée le dossier et clone le dépôt dedans :

   ```sh
   mkdir -p ~/splashy
   git clone https://github.com/<propriétaire>/splashy.git ~/splashy/src
   ```

   Remplace `<propriétaire>` par le nom du compte GitHub. Ce clone ne sert qu'au déploiement : il suit `origin/dev`, et rien d'autre n'y est lancé que la construction de l'image et le lancement du conteneur.

2. **`splashy.env`.** Un vrai `ACCESS_TOKEN` (voir la section [Configuration](#configuration)), lisible par toi seul :

   ```sh
   mkdir -p ~/splashy
   (umask 077 && touch ~/splashy/splashy.env)
   ```

   Puis édite `~/splashy/splashy.env` : une ligne `VARIABLE=valeur` par variable, **sans guillemets**. **N'y mets pas `DB_PATH`** (l'image le fixe à `/data/splashy.sqlite`) ni `HOST` ni `PORT` ; `TZ` est fixée par `deploy/compose.yaml`, inutile de l'y écrire.

3. **Les données.** Prépare le dossier monté sur `/data` :

   ```sh
   mkdir -p ~/splashy/data
   sudo chown 1000:1000 ~/splashy/data
   chmod 700 ~/splashy/data
   ```

4. **Le premier lancement.** Construis l'image `splashy-server` (voir la section [Docker](#docker)), puis :

   ```sh
   docker compose -f ~/splashy/src/deploy/compose.yaml up -d
   ```

   Le conteneur `splashy` se lance avec la configuration de `~/splashy/splashy.env` et la base dans `~/splashy/data`. Vérifie le contrôle de santé : `docker inspect --format '{{.State.Health.Status}}' splashy`.

5. **La première mise à jour.** Le script `splashy-update` construit l'image depuis `origin/dev`, sauvegarde les données, relance le conteneur et revient en arrière si le serveur ne répond pas. Lance-le une fois à la main :

   ```sh
   ~/splashy/src/deploy/splashy-update
   tail -f ~/splashy/update.log
   ```

   En cas d'échec, le journal `update.log` dit ce qui s'est passé ; le serveur en place n'a jamais été arrêté avant que la nouvelle image soit construite.

6. **Le minuteur.** Installe les deux unités dans ta session systemd :

   ```sh
   mkdir -p ~/.config/systemd/user
   ln -s ~/splashy/src/deploy/splashy-update.service ~/splashy/src/deploy/splashy-update.timer ~/.config/systemd/user/
   systemctl --user daemon-reload
   systemctl --user enable --now splashy-update.timer
   ```

   Vérifie avec `systemctl --user list-timers splashy-update.timer`. Pour que le minuteur vive sans connexion graphique, la session doit rester active (« linger ») : `loginctl show-user "$USER" --property=Linger` doit répondre `yes`, sinon `sudo loginctl enable-linger "$USER"`.

### Journal et sauvegardes

| Quoi                              | Comment                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------- |
| Journaux du serveur               | `docker logs -f splashy`                                                              |
| Journal des mises à jour          | `tail -f ~/splashy/update.log`                                                        |
| Sortie de la dernière mise à jour | `journalctl --user -u splashy-update.service`                                         |
| Dernier commit en place           | `cat ~/splashy/.update-state` (et chaque ligne de `update.log`)                       |
| Commit en attente de réessai      | `cat ~/splashy/.update-failed` (vide ou absent : rien en attente)                     |
| Reprise après interruption        | un `data.old` résiduel est remis en place ou retiré au passage suivant (`update.log`) |

Le script écrit dans `~/splashy/update.log` les changements et les erreurs : le commit visé, la construction, la sauvegarde, le résultat, les retours en arrière. Les passages de 5 minutes sans rien à faire n'y écrivent rien, et seules les 1000 dernières lignes sont gardées. Jamais de secret dedans.

Chaque mise à jour, réussie ou non, laisse une sauvegarde des données dans `~/splashy/backups/<date>-<commit>/`, où `<commit>` est le commit **quitté** à ce moment-là (`<date>-initial` à la toute première installation) ; les 5 dernières sont gardées, et le script ne garde que les images des deux derniers commits. Pour revenir à un commit précis :

```sh
SPLASHY_IMAGE=<commit> docker compose -f ~/splashy/src/deploy/compose.yaml up -d --no-build splashy
```

La mise à jour suivante repartira du dernier `origin/dev` : tant que `dev` n'a pas avancé, le minuteur ne défait pas ton retour arrière.
