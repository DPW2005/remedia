#!/usr/bin/env bash
set -euo pipefail

SORTIE="./remedia-root-ca.crt"
docker cp remedia-caddy:/data/caddy/pki/authorities/local/root.crt "$SORTIE"
echo "Certificat racine exporté vers $SORTIE"
