#!/usr/bin/env bash
# Deploiement de l'API EikPet sur le VPS (/var/www/eikpet-backend).
# Usage : ./deploy-backend.sh [branche]   (defaut : dev)
#
# Les migrations SQL ne sont pas jouees ici : le CMD du Dockerfile lance
# scripts/migrate.js avant de demarrer Nest, donc elles s'appliquent toutes
# seules au demarrage du conteneur.
set -euo pipefail

BRANCH="${1:-dev}"
cd "$(dirname "$0")"

echo "==> Recuperation de $BRANCH"
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git reset --hard "origin/$BRANCH"

echo "==> Build et redemarrage"
docker compose up -d --build

echo "==> Verification"
docker compose ps
# Nest met quelques secondes a ecouter apres le demarrage du conteneur.
for i in $(seq 1 15); do
  if curl -fsS http://127.0.0.1:3001/ >/dev/null 2>&1; then
    echo "API joignable sur 127.0.0.1:3001"
    exit 0
  fi
  sleep 2
done
echo "ERREUR : l'API ne repond pas apres 30s. Voir : docker compose logs eikpet-backend" >&2
exit 1
