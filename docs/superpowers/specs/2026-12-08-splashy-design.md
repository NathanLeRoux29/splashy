# Splashy — design global (V1)

Statut : **validée le 2026-12-08** (discussion avec le propriétaire, [maquettes validées](maquettes/)). Le découpage en étapes et en issues reste à faire.

## But

Remplacer le temps passé sur Instagram par un feed utile et fiable : l'appli recrée le geste du scroll plein écran, mais le contenu est généré la nuit par l'IA à partir de médias de confiance — actualités, culture générale et histoire, cinéma, sport — toujours sourcés, avec un lien vers l'article original. La V1 est pour le propriétaire seul, mais la base est structurée pour s'ouvrir à d'autres plus tard (comme Murphy).

## Décisions du propriétaire

| Sujet | Décision |
| --- | --- |
| Nom | **Splashy** |
| Plateforme | **Appli Android** (APK signé, comme Murphy) + **serveur local** sur le PC du propriétaire |
| Dépôt | **Public**, hébergé comme Murphy ; règles Murphy (branches `dev`/`main`, commits conventionnels en français, TDD strict, revues par agents, `pnpm check`) |
| Génération | **GLM auto-hébergé** (`glm53-flash`, 512k de contexte) du propriétaire, via le serveur |
| Sources | **Mix** : flux **RSS** de la liste blanche pour l'actualité, **recherche web** (SearXNG, infra Murphy) pour l'histoire et la culture, critiques de presse pour le cinéma, résultats et analyses pour le sport |
| Contenu d'un post | **Mini-article de 120-200 mots** (titre, sous-titre, 2-3 paragraphes) rédigé à partir du **texte complet** des articles, pas seulement des résumés RSS ; temps de lecture affiché |
| Pipeline | **Option C** : chaîne en étapes fixes + **passe de vérification** systématique (anti-fake-news) |
| Cadence | **Génération nocturne** (cible 5 h, réglable) + **réservoir** : vague de journée quand le stock passe sous un seuil |
| Visuels | **Verre & image** quand il y a une image (Wikimedia sous licence libre avec crédit, ou générée), **carte typographique** sinon ; jamais de photo de presse |
| Catégories | **4 familles** (Actualité 🟡, Culture générale & histoire 🟣, Cinéma & séries 🟢, Sport 🔵) contenant des **genres cochables** ; le filtrage et l'apprentissage se font au niveau du **genre** |
| Apprentissage | **Poids simples par genre** alimentés par les signaux de l'appli ; déterministe, testable, pas de boîte noire ni de modèle d'IA séparé |
| Utilisateurs | **Solo, sans compte** pour la V1 ; schéma de base prêt pour des comptes plus tard |
| Style | **Thème de Murphy** : fond noir, cartes `#0A0A0A`, accent violet `#A78BFA`, Plus Jakarta Sans, icônes **Lucide**, jetons de thème centralisés |

## Ce qui fait la qualité

1. **Fidélité aux sources** : un post n'affirme que ce que disent ses sources. La passe de vérification relit chaque post contre le texte des articles et peut le corriger ou le rejeter ; deux échecs de vérification = post jeté, jamais publié.
2. **Attribution systématique** : chaque post porte sa source (pastille numérotée ①②③, comme Murphy), le nom du média et le lien « lire l'article ». Les posts cinéma croisent plusieurs sources, empilées sur la carte.
3. **Respect du droit d'auteur** : reformulation uniquement (aucune copie de phrase), images sous licence libre avec crédit de l'auteur stocké en base, ou images générées. Aucune photo de presse.
4. **Le feed ne meurt jamais** : le réservoir de la nuit plus les vagues de journée ; si l'actualité du jour est épuisée, la vague remonte dans le fond (la culture générale ne « périme » pas).
5. **Le contenu suit les goûts sans se fermer** : les poids apprennent des signaux (liker, enregistrer, cliquer la source, passer, « voir moins », bloquer) genre par genre ; bloquer un média est définitif, mais aucune sélection ne disparaît à jamais.

## Architecture

```
APK Android (Expo/React Native) ──► serveur Splashy (Fastify + SQLite, sur le PC)
                                        │
                                        ├─ collecte ──► flux RSS des médias (liste blanche)
                                        │           ──► SearXNG (Docker, réutilisé de Murphy) ──► Yahoo, Yandex
                                        │           ──► Wikimedia Commons (API, images libres)
                                        ├─ lecteur de pages (Readability, réutilisé de Murphy)
                                        ├─ rédaction + vérification ──► GLM auto-hébergé
                                        └─ planificateur (job nocturne, vagues de journée)
```

- Monorepo `pnpm` : `apps/server`, `apps/mobile`, `packages/shared` (types zod partagés). Node 24, vitest, le même outillage que Murphy.
- SQLite (better-sqlite3) : posts (titre, sous-titre, corps, famille, genre, sources, image, statut, temps de lecture), sources (média, URL, auteur de l'image et licence), interactions (liker, enregistrer, passé, signalé), poids par genre, réglages (réservoir, seuil, genres actifs, médias bloqués).
- Les clés et URL de services viennent de l'environnement, jamais du dépôt (règle Murphy : aucun secret suivi par Git).

## La fabrique à posts (pipeline C)

Un job programmé tourne la nuit :

1. **Collecte** — pour chaque famille active : RSS de la liste blanche (actu), recherche SearXNG + API Wikimedia (culture, histoire), pages de critiques (cinéma), résultats et analyses (sport). Chaque matière est stockée avec son URL, son texte brut et son média.
2. **Sélection** — règles fixes : fraîcheur (24 h pour l'actu), non déjà traité (URL déjà vue), quotité par genre selon les poids. Le propriétaire voit ce qui a été retenu et écarté dans les journaux.
3. **Récupération** — le serveur télécharge l'article complet et en tire le texte (Readability).
4. **Rédaction par GLM** — consigne stricte : écrire un mini-article de 120-200 mots qui ne s'appuie que sur les faits des sources ; si le texte est trop mince ou douteux, refuser le sujet. Sortie JSON structurée (titre, sous-titre, corps, temps de lecture).
5. **Vérification par GLM** — un appel distinct relit le post contre le texte des sources : fidèle / à corriger (avec la version corrigée, qui repasse une vérification) / à rejeter. Rejeté = jamais publié.
6. **Illustration** — recherche d'image sous licence libre (API Wikimedia, crédit stocké) ou image générée ; l'actu reste en carte typographique.
7. **Publication** — statut `publié`, daté, prêt pour le matin.

## Le réservoir

- Chaque nuit, le job vise une réserve de **80 posts non lus** (réglable dans l'appli).
- L'appli signale au serveur le stock restant ; sous **15**, le serveur relance une vague de journée (même pipeline, ~20 posts).
- Une vague en cours en bloque une autre. Si l'actu du jour est épuisée, la vague reprend dans le fond : culture, histoire, cinéma (contenus non périssables).

## L'appli (maquettes validées)

- **Fil plein écran** : un post = un écran, swipe vertical. Post avec image : image plein écran, voile noir pour la lisibilité, dégradé discret de la couleur de famille en haut, carte source en verre translucide. Post sans image : carte typographique avec halo discret de la famille. Filet de couleur de famille au-dessus du titre. Corps scrollable à l'intérieur de la carte (« glisse pour lire la suite », indicateur qui disparaît). Temps de lecture affiché.
- **Actions Lucide** : liker (♡), enregistrer (🔖), partager (↗ externe), ✕ qui ouvre le menu. Pagination par points.
- **Menu « ✕ »** (panneau du bas, façon Murphy) : Passer (signal léger), Voir moins de ce genre (signal fort), Bloquer ce média (définitif), Signaler un problème (sous-menu : info inexacte / source douteuse / hors sujet / autre). Un post signalé disparaît du fil.
- **Barre du bas translucide** : Fil / Enregistrés / Réglages.
- **Enregistrés** : groupés par famille, source et date d'enregistrement, swipe pour retirer.
- **Réglages** : genres en accordéon (même écran que le premier lancement), liste blanche des médias avec ajout, réserve et seuil du réservoir.
- **Premier lancement** : promesse de l'appli, puis « Choisir mes genres » (accordéon) ou « Recevoir un peu de tout ».

## Anti-fake-news

- **Liste blanche** : seuls les médias choisis (Le Monde, Mediapart, …) alimentent l'actu et le sport ; la liste est modifiable dans Réglages.
- **Passe de vérification systématique** : c'est le filtre principal, appliqué à tous les posts (voir la fabrique).
- **Sources visibles et ouvertes** : chaque post montre d'où vient l'information et y mène.
- **Signalement** : le propriétaire peut signaler un post (le post disparaît, le signalement est conservé en base pour revue).
- **Aucun sujet sans source fiable** : si GLM ne trouve pas de source de la liste blanche ou de page crédible, le sujet est abandonné, pas inventé.

## Apprentissage (V1)

- Un **poids par genre** (et par média), mis à jour par les signaux : liker / enregistrer / clic source montent ; passer descend légèrement ; « voir moins » descend fort ; bloquer un média le retire.
- La **sélection** de la fabrique utilise ces poids pour la quotité par genre. Formule simple et documentée (exponentielle décroissante), testée en unitaire : pas de surprise, pas de boucle de rétroaction incontrôlée.
- Les genres cochés restent la base : l'apprentissage ajuste des proportions, il ne supprime rien.

## Erreurs et cas limites

- **GLM indisponible** : réessais espacés, file d'attente ; le feed existant continue de fonctionner hors ligne (posts déjà en base).
- **Média en panne ou flux RSS cassé** : la catégorie en manque, le reste vit ; signalé dans les journaux, pas dans l'interface.
- **Réservoir vide** : message sympa dans le fil, le serveur relance une vague.
- **Post rejeté par la vérification** : jamais visible, jeté après deux échecs (ou corrigé une fois avant rejet).
- **Image non trouvée sous licence libre** : le post sort en carte typographique, pas d'image de substitution approximative.

## Sécurité

Les mêmes vigilances que Murphy, reprises telles quelles : le lecteur de pages ne touche que des adresses publiques (liste blanche d'adresses, ports 80/443, vérification SSRF à chaque redirection, aucun réglage pour autoriser le réseau local), délais et tailles limités, analyse HTML dans un fil séparé. L'API de l'appli ne sert que le propriétaire : aucune donnée personnelle en base. Les journaux ne contiennent ni contenu d'article complet ni réponse de modèle en clair excessive (rotation, tailles bornées).

## Tests

- **TDD strict** comme Murphy : aucun code de production sans test qui a d'abord échoué.
- **Faux modèle GLM** pour tous les tests du serveur (aucun appel réseau au vrai modèle, jamais).
- **Faux collecteurs** (RSS, SearXNG, Wikimedia) injectés dans les tests de la fabrique et du réservoir.
- **Revues par agents** (bugs, sécurité, propreté) avant chaque fusion ; CI ; `pnpm check`.
- **Parcours Maestro** pour les écrans touchés, comme Murphy.

## Hors périmètre de la V1

- Comptes multiples et authentification (la base le prévoit, le code ne le fait pas).
- Agents nocturnes autonomes (option B) : la chaîne en étapes fixes est retenue.
- Commentaires, likes partagés, tout ce qui est social : l'appli n'a pas de « autres » pour l'instant.
- Photos de presse : jamais, même à titre d'exception.
- Notifications push : à décider plus tard.
