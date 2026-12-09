#!/usr/bin/env bash
set -euo pipefail

export NODE_PATH="/opt/remedia-tools/node_modules"
TSX_BIN="/opt/remedia-tools/node_modules/.bin/tsx"

echo "[Remedia] Exécution de la sauvegarde automatique..."
"$TSX_BIN" /app/scripts/run-backup.ts
