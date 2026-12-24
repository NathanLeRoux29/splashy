# Feuille de route de Splashy

Ordre des étapes de la V1. Chaque étape a un jalon GitHub du même nom. Aucune étape ne démarre sans le propriétaire : discussion des choix, maquettes s'il y a de l'interface, spec et plan, découpage en issues validé (voir `CONTRIBUTING.md`, « Démarrer une étape »).

Référence produit : [design global](../specs/2026-12-08-splashy-design.md).

| Étape | Contenu | Spec | Plan | État |
| --- | --- | --- | --- | --- |
| **1 — Fondations** | Outillage et protections de Murphy, serveur qui répond (`/health`, SQLite), appli installable qui s'y connecte, déploiement Docker avec mise à jour automatique | [spec](../specs/2026-12-16-etape1-fondations-design.md) | [plan](2026-12-17-etape1-fondations.md) | Terminée le 2026-12-20 (à valider sur le PC et le téléphone) |
| 2 — La fabrique, version actualité | Interface `Llm`, client GLM et faux modèle ; RSS de la liste blanche, lecteur de pages, rédaction et vérification par GLM, posts en base ; génération lancée à la main | [spec](../specs/2026-12-23-etape2-fabrique-actu-design.md) | [plan](2026-12-23-etape2-fabrique-actu.md) | En cours |
| 3 — Le fil | Fil plein écran, carte typographique, sources, liker / enregistrer / partager, menu ✕, Enregistrés | — | — | À discuter |
| 4 — Toutes les familles et les images | SearXNG, Wikimedia, cinéma, sport ; cartes « verre & image » | — | — | À discuter |
| 5 — Goûts et réservoir | Genres au premier lancement, Réglages, poids d'apprentissage, génération nocturne et vagues de journée | — | — | À discuter |
| Plus tard | Logo et icône définitifs ; parcours e2e Maestro au fil des écrans | — | — | — |
