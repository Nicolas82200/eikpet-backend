#!/usr/bin/env bash
# Deploiement de l'API EikPet sur le VPS.
# Usage : ./deploy-backend.sh [branche]   (defaut : dev)
set -euo pipefail

BRANCH="${1:-dev}"
cd "$(dirname "$0")"

echo "==> Recuperation de $BRANCH"
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git reset --hard "origin/$BRANCH"

echo "==> Build et redemarrage des conteneurs"
docker compose up -d --build

echo "==> Migrations SQL"
docker compose exec -T api npm run migrate

echo "==> Etat"
docker compose ps
curl -fsS http://127.0.0.1:3001/ >/dev/null && echo "API joignable sur 127.0.0.1:3001"
