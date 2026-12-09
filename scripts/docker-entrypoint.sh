#!/usr/bin/env bash
set -euo pipefail

export NODE_PATH="/opt/remedia-tools/node_modules"
PRISMA_BIN="/opt/remedia-tools/node_modules/.bin/prisma"
TSX_BIN="/opt/remedia-tools/node_modules/.bin/tsx"

echo "[Remedia] Application des migrations Prisma..."
"$PRISMA_BIN" migrate deploy

echo "[Remedia] Vérification du premier administrateur et des paramètres..."
SEED_ADMIN_ONLY=true "$TSX_BIN" prisma/seed.ts

echo "[Remedia] Configuration des tâches planifiées (sauvegarde 02:00, maintenance 03:00)..."
cat << 'EOF' > /etc/crontabs/root
0 2 * * * /app/scripts/backup.sh >> /var/log/remedia/cron.log 2>&1
0 3 * * * NODE_PATH=/opt/remedia-tools/node_modules /opt/remedia-tools/node_modules/.bin/tsx /app/scripts/maintenance.ts >> /var/log/remedia/cron.log 2>&1
EOF
crond -b -l 8

echo "[Remedia] Démarrage du serveur Next.js standalone..."
exec node server.js
