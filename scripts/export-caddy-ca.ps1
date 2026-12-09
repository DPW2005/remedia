$ErrorActionPreference = "Stop"

$Sortie = ".\remedia-root-ca.crt"
Write-Host "Extraction du certificat racine Caddy depuis le conteneur remedia-caddy..."
docker cp remedia-caddy:/data/caddy/pki/authorities/local/root.crt $Sortie
Write-Host "Certificat exporté vers : $Sortie" -ForegroundColor Green
Write-Host "Installez-le en tant qu'Autorité de certification racine de confiance sur chaque appareil."
