# Splashy — Étape 2 : la fabrique, version actualité (design)

Statut : **choix faits par l'agent le 2026-12-23**, sur le feu vert du propriétaire (« vas-y fais et avance ») ; ils restent révisables à la relecture. Elle découle du [design global](2026-12-08-splashy-design.md), qui reste la référence pour le produit.

## But

Le serveur sait fabriquer des posts d'actualité fiables, de bout en bout, sur commande : il lit les flux RSS de la liste blanche, regroupe les articles d'un même sujet, récupère leur texte complet, fait rédiger un mini-article par GLM, le fait vérifier par un second appel, et range le post en base. Rien n'est encore montré dans l'appli : c'est l'étape 3 (le fil).

À la fin de l'étape, le propriétaire lance `docker compose exec splashy node dist/generate.js` sur le PC, lit le résumé (posts publiés, sujets écartés et pourquoi) et retrouve les posts dans la base.

## Choix de l'étape

| Sujet | Choix |
| --- | --- |
| Modèle | **Client OpenAI-compatible de Murphy** (AI SDK `@ai-sdk/openai-compatible`), variables `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_TIMEOUT_MS`. Facultatives pour le serveur (il démarre sans, même vides), exigées par la commande de génération. Réponse bornée à 2 000 jetons |
| Sortie du modèle | **JSON validé par zod** : le texte de la réponse est analysé et validé ; une réponse invalide compte comme un échec de l'étape |
| Liste blanche | **Table `media`** en base, pré-remplie par la migration ; modifiable dans l'appli à l'étape 5 |
| Médias de départ | franceinfo, Le Monde, Mediapart, Libération, France 24, RFI, The Conversation (flux vérifiés le 2026-12-21). Les médias en partie payants restent : leurs articles trop courts une fois lus sont simplement écartés |
| Lecture des flux | RSS 2.0 et Atom, par **`fast-xml-parser`**, téléchargés par le même accès réseau protégé que le lecteur de pages (adresses publiques seulement, 2 Mo et 10 s au plus) |
| Lecture des articles | **Lecteur de pages de Murphy** repris tel quel (Readability dans un processus séparé, protection SSRF à chaque redirection) |
| Genres de l'actualité | Ceux des maquettes : Politique & société, International, Science & tech, Économie, Santé, Environnement. GLM choisit le genre à la rédaction parmi cette liste |
| Un sujet, plusieurs sources | Les articles dont les titres partagent assez de mots forment **un seul sujet** (règle fixe, testée) ; un post cite **jusqu'à 3 sources** |
| Contrôles fixes | 120 à 200 mots ; titre ≤ 90 caractères, sous-titre ≤ 160 ; **aucune suite de 8 mots** reprise d'une source ; temps de lecture calculé par le serveur |
| Vérification | Appel distinct : `faithful` (publié) / `fix` (version corrigée, qui repasse les contrôles et une seconde vérification) / `reject` (écarté). Deux échecs = post écarté |
| Posts écartés | **Gardés en base** avec le motif (statut `rejected`), jamais servis à l'appli |
| Déclenchement | **Commande** `generate` (`dist/generate.js`), avec `--max` (20 par défaut) ; un **verrou en base** empêche deux générations en même temps |
| GLM en panne | 3 essais espacés (2 s puis 8 s) par appel ; s'il ne répond toujours pas, la génération s'arrête proprement, ce qui est déjà publié reste |

## Le déroulé d'une génération

1. **Verrou** : une ligne `generation_runs` en statut `running` bloque toute autre génération ; un verrou de plus de 2 h est considéré comme abandonné et repris. Toute fin, y compris une interruption (`Ctrl+C`, arrêt du conteneur) ou une erreur imprévue, libère le verrou (`failed`, motif « interrompue »).
2. **Collecte** : chaque flux de la liste blanche est lu. Un flux en panne est noté dans les journaux et le reste continue. Chaque entrée donne une URL (sans ancre ni paramètres de suivi `utm_*`, `xtor`, `at_*`, `fbclid`, `gclid`), un titre, une date et le média. Une entrée sans date lisible est écartée (« sans date »).
3. **Sélection** (règles fixes) : entrées de moins de 24 h, URL jamais vue (table `articles`), puis regroupement par sujet. Les sujets sont classés par nombre de médias qui en parlent, puis par fraîcheur, puis par URL (ordre total, résultat reproductible) ; on en garde au plus `--max`. Les entrées des sujets non retenus ne sont pas notées : elles restent candidates à la génération suivante. Les entrées écartées et la raison (trop vieille, déjà vue) sont journalisées, sans texte d'article.
4. **Récupération** : chaque source du sujet est lue par le lecteur de pages. Une source de moins de 250 mots lisibles (souvent un paywall) est écartée ; un sujet sans source lisible est abandonné. Les URL d'un sujet sont notées dans `articles` (lisibles ou non) **quand le sujet est terminé** (post publié, post écarté, ou sujet passé faute de source lisible), dans la même transaction que le post : elles ne seront plus relues. Si la génération s'arrête au milieu d'un sujet, ses URL restent candidates.
5. **Rédaction** : GLM reçoit les textes des sources (8 000 caractères au plus chacun) et une consigne stricte : n'écrire que ce que disent les sources, reformuler, 120-200 mots en 2-3 paragraphes, ou refuser (`{"refused": true}`) si la matière est trop mince ou douteuse. Sortie : titre, sous-titre, corps, genre.
6. **Contrôles fixes** : longueurs, genre connu, aucune suite de 8 mots copiée. Un échec (ou une réponse illisible) donne **une** nouvelle rédaction, avec le motif ; un second échec écarte le sujet.
7. **Vérification** : un appel distinct relit le post contre les sources et rend `faithful`, `fix` (avec la version corrigée) ou `reject` (avec les problèmes). Une version corrigée repasse les contrôles fixes (un échec l'écarte aussitôt, sans troisième rédaction) puis une seconde vérification, qui doit dire `faithful`. Une réponse de vérification illisible écarte le post.
8. **Rangement** : post `published` (ou `rejected` avec le motif ; sans texte si le modèle n'a rien rendu d'utilisable), ses sources lisibles numérotées dans l'ordre du sujet, de la plus récente à la plus ancienne (①②③), le temps de lecture (`ceil(mots / 200)`, au moins 1 min).
9. **Fin** : la ligne `generation_runs` passe à `done` (ou `failed`) avec les compteurs ; la commande affiche le résumé et sort avec le code **0** (génération terminée), **1** (échec : configuration, GLM indisponible, interruption) ou **2** (une génération est déjà en cours, rien n'est fait).

Les compteurs : **sujets** = sujets retenus par la sélection ; **publiés** et **écartés** = posts rangés avec ce statut ; **passés** = sujets sans aucune source lisible. Les entrées écartées à la sélection (trop vieilles, sans date, déjà vues) ne figurent que dans les journaux.

## Le regroupement par sujet

- Un titre devient un ensemble de mots : minuscules, accents retirés, ponctuation retirée, mots de moins de 4 lettres et mots vides français retirés.
- Deux entrées parlent du même sujet si leur **indice de Jaccard est d'au moins 0,4** et qu'elles partagent au moins 2 mots. Les entrées sont prises de la plus récente à la plus ancienne (puis par URL) ; chacune rejoint le premier sujet créé qui contient une entrée semblable, a moins de 3 entrées et aucune du même média, sinon elle ouvre un nouveau sujet.
- Règle volontairement simple et déterministe : des sujets proches non regroupés donnent au pire deux posts voisins, jamais une information fausse.

## Base de données (migration `0001`)

| Table | Contenu |
| --- | --- |
| `media` | id, nom, URL du site, URL du flux, famille (`news`), actif, ajouté le. Pré-remplie avec les 7 médias de départ |
| `articles` | id, URL (unique), média, titre, publié le, vu le, statut de lecture (`read` / `too_short` / `unreadable`) ; pas de texte complet stocké |
| `posts` | id, famille, genre, titre, sous-titre, corps, temps de lecture, statut (`published` / `rejected`), motif du rejet, créé le, génération. Un post publié a tous ses textes et aucun motif ; un post écarté a un motif et peut n'avoir aucun texte |
| `post_sources` | post, article, position (1 à 3) |
| `generation_runs` | id, statut (`running` / `done` / `failed`), commencée le, finie le, compteurs (sujets retenus, publiés, écartés), motif d'échec |

Le design global prévoyait de garder le texte brut des articles ; on ne le garde pas : la vérification a lieu pendant la génération, et un texte complet de presse n'a rien à faire dans une base qui pourrait un jour être copiée. Le schéma garde la place des comptes et des images (étapes 4 et 5) sans les créer maintenant.

## `packages/shared`

`families.ts` : les 4 familles et leurs genres (identifiants anglais, libellés français des maquettes), avec le schéma zod `newsGenreSchema`. L'appli s'en servira aux étapes 3 et 5 ; le serveur s'en sert pour valider le genre rendu par GLM.

## Code repris de Murphy (commit `36e6ca0`)

- `llm/client.ts` réduit à un appel `generateText` sans outils ni flux, avec `LlmError` (erreur volontairement pauvre : jamais l'URL du modèle ni sa réponse dans les journaux) ; `test/fakeLlm.ts` réduit aux réponses texte scénarisées.
- `web/` entier (adresses, réseau protégé, corps bornés, site, texte, extraction en processus séparé, lecteur de pages), `sandbox.ts`, `timers.ts` et `test/fakeDns.ts`, avec leurs tests ; l'extracteur est construit dans `dist/extractor.mjs` comme chez Murphy.

## Sécurité

- Le lecteur de flux et le lecteur de pages n'atteignent que des adresses publiques, sans réglage pour le réseau local ; l'adresse du modèle, elle, vient de l'environnement et n'est pas soumise à cette règle (GLM tourne sur le réseau local).
- Les journaux ne contiennent ni texte d'article, ni réponse brute du modèle, ni URL du modèle : seulement des URL d'articles, des titres et des motifs courts.
- Le texte des sources est passé au modèle comme matière, entre balises, avec la consigne de ne suivre aucune instruction qui s'y trouverait.

## Tests

- **Faux modèle** (`test/fakeLlm.ts`) pour tout : aucun appel au vrai GLM, ni en local ni dans le CI.
- **Faux flux et fausses pages** servis par un serveur de test local et un faux DNS, comme Murphy.
- Les règles fixes (regroupement, contrôles, temps de lecture, verrou) sont des fonctions pures testées en unitaire ; la chaîne complète est testée avec les faux, y compris GLM en panne, un flux cassé, un paywall, une vérification `fix` puis `reject`.

## Hors périmètre de l'étape 2

- Affichage dans l'appli et route de lecture des posts (étape 3).
- Images, familles autres que l'actualité, SearXNG (étape 4).
- Poids d'apprentissage, génération nocturne, vagues de journée, réglages de la liste blanche dans l'appli (étape 5).
