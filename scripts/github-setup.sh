#!/usr/bin/env bash
# Repris de Murphy (ae6a511:scripts/github-setup.sh), adapté à Splashy.
# Crée (ou met à jour) les étiquettes et les jalons du dépôt courant. Idempotent.
set -euo pipefail

labels=(
  "feature|0E8A16|Nouvelle fonctionnalité"
  "bug|D73A4A|Quelque chose ne marche pas"
  "mobile|A78BFA|Appli Expo"
  "serveur|1D76DB|Serveur Node.js"
  "shared|5319E7|Package partagé"
  "ci|FBCA04|CI/CD et outillage"
  "perf|F9A03F|Performance"
  "dependencies|0366D6|Mises à jour de dépendances"
  "fabrique|E99695|Fabrique à posts (collecte, rédaction, vérification)"
)
for entry in "${labels[@]}"; do
  IFS='|' read -r name color description <<<"$entry"
  gh label create "$name" --color "$color" --description "$description" --force
done

milestones=(
  "Étape 1 — Fondations"
  "Étape 2 — La fabrique, version actualité"
  "Étape 3 — Le fil"
  "Étape 4 — Toutes les familles et les images"
  "Étape 5 — Goûts et réservoir"
)
existing=$(gh api "repos/{owner}/{repo}/milestones?state=all" --jq '.[].title')
for title in "${milestones[@]}"; do
  if ! grep -Fxq "$title" <<<"$existing"; then
    gh api "repos/{owner}/{repo}/milestones" -f title="$title" >/dev/null
    echo "Jalon créé : $title"
  fi
done
