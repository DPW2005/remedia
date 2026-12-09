#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage : $0 /backups/remedia_AAAA-MM-JJ_HHMM.dump"
  exit 1
fi

FICHIER="$1"
if [ ! -f "$FICHIER" ]; then
  echo "Erreur : fichier introuvable : $FICHIER"
  exit 1
fi

CLEAN_URL="${DATABASE_URL%%\?*}"

echo "[Remedia] Sauvegarde de sécurité avant restauration..."
/app/scripts/backup.sh

echo "[Remedia] Restauration depuis $FICHIER..."
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$CLEAN_URL" "$FICHIER"

echo "[Remedia] Restauration terminée avec succès."
