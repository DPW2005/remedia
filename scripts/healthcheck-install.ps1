Write-Host "=== Vérification de l'installation Remedia ===" -ForegroundColor Cyan

Write-Host "`n1. État des conteneurs :"
docker compose ps

Write-Host "`n2. Santé de la base PostgreSQL :"
docker exec remedia-db pg_isready -U remedia -d remedia

Write-Host "`n3. Santé de l'application Next.js :"
docker exec remedia-app curl -fsS http://127.0.0.1:3000/api/health
Write-Host ""

Write-Host "`n4. Dernières sauvegardes locales :"
docker exec remedia-app ls -lht /backups

Write-Host "`n5. Espace disque disponible :"
Get-PSDrive -PSProvider FileSystem | Select-Object Name, @{Name="Libre(Go)";Expression={[math]::Round($_.Free/1GB,2)}}, @{Name="Total(Go)";Expression={[math]::Round(($_.Used+$_.Free)/1GB,2)}}
