# Guide de déploiement — Remedia

**Gestion des cours de remise à niveau** · *CCRN · CRECK — réalisé par la COMTI*

Ce guide est rédigé pour un membre de la **COMTI** qui déploie ou reprend **Remedia** sur le poste de bureau Windows du CRECK sans connaître le code source.

---

## 1. Prérequis matériels et logiciels

- **Matériel conseillé** : PC de bureau sous **Windows 10/11 Professionnel** (64 bits, 8 Go de RAM minimum, 50 Go d'espace disque libre), relié en Ethernet (ou Wi-Fi stable) au routeur du réseau local.
- **Logiciels à installer sur le poste hôte Windows** :
  1. **Docker Desktop pour Windows** (incluant Docker Compose v2 et WSL 2 activé).
     - Dans les réglages de Docker Desktop : activez *Start Docker Desktop when you sign in to your computer*.
  2. **Git pour Windows** (`git --version` doit répondre dans PowerShell).
- **Vérification** (dans PowerShell) :
  ```powershell
  git --version
  docker --version
  docker compose version
  ```
  *Résultat attendu* : les trois commandes affichent leur numéro de version sans erreur.

---

## 2. Récupération du code et configuration du fichier `.env`

> Le dépôt GitHub `remedia` est **PRIVÉ**. Ne partagez jamais le fichier `.env` ni les sauvegardes sur un espace public.

1. Cloner le dépôt et entrer dans le dossier :
   ```powershell
   git clone https://github.com/DPW2005/remedia.git
   cd remedia
   ```
2. Copier le modèle d'environnement :
   ```powershell
   Copy-Item .env.example .env
   ```
3. Générer deux secrets forts (mot de passe base et `AUTH_SECRET`) dans PowerShell :
   ```powershell
   [Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
   ```
4. Ouvrir `.env` et renseigner chaque variable :
   - `POSTGRES_USER` : `remedia`
   - `POSTGRES_PASSWORD` : mot de passe fort généré (sans caractères spéciaux cassant les URL comme `@`, `:`, `/`, `?`)
   - `POSTGRES_DB` : `remedia`
   - `AUTH_SECRET` : secret aléatoire de 32+ caractères généré ci-dessus
   - `APP_HOST` : **adresse IP fixe du poste Windows** sur le réseau local (ex. `192.168.1.50`) ou nom local (ex. `remedia.local`)
   - `AUTH_URL` : `https://192.168.1.50` (doit correspondre exactement à `https://$APP_HOST`)
   - `COOKIE_SECURE` : `true` (obligatoire en HTTPS derrière Caddy)
   - `DEPLOYMENT_TARGET` : `docker`
   - `TZ` : `Africa/Douala`
   - `SEED_ADMIN_IDENTIFIANT` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NOM` / `SEED_ADMIN_PRENOM` : identifiants initiaux du premier administrateur
   - `BACKUP_RETENTION_COUNT` : `14` (nombre de sauvegardes locales conservées)
   - `RCLONE_REMOTE` : `gdrive:remedia-backups` (voir chapitre 7)

---

## 3. Fixer l'adresse IP du poste hôte

Pour que les téléphones et ordinateurs retrouvent toujours Remedia à la même adresse :

- **Méthode recommandée (Réservation DHCP sur le routeur)** : notez l'adresse MAC de la carte réseau du PC Windows et associez-lui une IP fixe (ex. `192.168.1.50`) dans l'interface du routeur.
- **Alternative (IP statique Windows)** : *Paramètres Windows → Réseau et Internet → Ethernet/Wi-Fi → Attribution IP → Modifier → Manuel (IPv4)*, fixez l'IP (ex. `192.168.1.50`), le masque `255.255.255.0` et la passerelle du routeur.
- Vérifiez l'IP active avec :
  ```powershell
  ipconfig
  ```
  Reportez exactement cette adresse dans `APP_HOST` et `AUTH_URL` de `.env`.

---

## 4. Premier lancement (une seule commande) et vérification

*(Déposez éventuellement le logo du CRECK dans `public\logo.png` avant le lancement.)*

Lancez toute la pile (Base `remedia-db`, Application `remedia-app`, Proxy HTTPS `remedia-caddy`) en une seule commande :

```powershell
docker compose up -d --build
```

*Résultat attendu* :
- Les 3 conteneurs démarrent (`remedia-db`, `remedia-app`, `remedia-caddy`).
- `remedia-app` applique automatiquement les migrations Prisma, crée le premier compte administrateur (avec changement de mot de passe exigé à la première connexion) et active les tâches planifiées.

Vérifiez l'état complet de l'installation :

```powershell
.\scripts\healthcheck-install.ps1
```

Connectez-vous ensuite avec l'identifiant et le mot de passe définis dans `SEED_ADMIN_*` et changez immédiatement le mot de passe comme demandé à l'écran.

---

## 5. HTTPS avec Caddy : certificat racine sur chaque appareil

Caddy protège le trafic réseau local en HTTPS grâce à son autorité de certification locale (`tls internal`), stockée dans le volume persistant `remedia_caddy_data`. Seuls les ports **80** et **443** de `remedia-caddy` sont exposés.

### Récupérer le certificat racine

- **Méthode A (depuis n'importe quel appareil du réseau local)** : ouvrez `http://<APP_HOST>/api/certificat` (exemple : `http://192.168.1.50/api/certificat`). Le navigateur télécharge `remedia-root-ca.crt`.
- **Méthode B (depuis le poste serveur Windows)** :
  ```powershell
  .\scripts\export-caddy-ca.ps1
  ```
  Le fichier `remedia-root-ca.crt` est copié dans le dossier courant.

### Installer le certificat une fois sur chaque appareil

- **Windows** :
  1. Double-cliquez sur `remedia-root-ca.crt` → **Installer le certificat...**
  2. Choisissez **Ordinateur local** (ou Utilisateur actuel) → **Placer tous les certificats dans le magasin suivant** → **Parcourir** → **Autorités de certification racines de confiance**.
  3. Validez puis redémarrez le navigateur.
- **macOS** :
  1. Double-cliquez sur `remedia-root-ca.crt` pour l'ajouter dans **Trousseaux d'accès** (*Système*).
  2. Ouvrez l'entrée **Caddy Local Authority** → section **Se fier** → sélectionnez **Toujours approuver**.
- **Android** :
  1. Téléchargez le certificat via `http://<APP_HOST>/api/certificat`.
  2. Ouvrez **Paramètres → Sécurité → Chiffrement et identifiants → Installer un certificat → Certificat CA** et sélectionnez le fichier téléchargé.
- **iOS / iPadOS (Safari)** :
  1. Téléchargez via Safari sur `http://<APP_HOST>/api/certificat` (*Autoriser* le profil).
  2. Ouvrez **Réglages → Profil téléchargé → Installer**.
  3. Puis allez dans **Réglages → Général → Informations → Réglages des certificats** et activez la confiance totale pour **Caddy Local Authority**.

### Vérification et gestion des alertes

- Ouvrez `https://<APP_HOST>` : le navigateur affiche le cadenas fermé sans avertissement.
- **Si un avertissement apparaît** : vérifiez que vous accédez bien à l'adresse exacte définie dans `APP_HOST` (et non `localhost` depuis un autre poste) et que le certificat est bien placé dans *Autorités de certification racines de confiance*.
- **Renouvellement / Expiration** : Caddy renouvelle automatiquement le certificat feuille avant expiration. Le volume `remedia_caddy_data` préserve l'AC racine lors des mises à jour de l'application afin de ne pas réinstaller le certificat sur les appareils.

---

## 6. Accès réseau local et pare-feu Windows

Sur le poste hôte Windows, autorisez les ports TCP **80** et **443** sur le réseau privé :

```powershell
New-NetFirewallRule -DisplayName "Remedia HTTP" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "Remedia HTTPS" -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow -Profile Private
```

Assurez-vous que le profil réseau Windows est réglé sur **Privé** (et non Public).

---

## 7. Sauvegardes automatiques, Google Drive (`rclone`) et restauration

### Sauvegarde automatique locale

- Chaque nuit à **02h00** (et à la demande via **Administration → Sauvegardes**), `remedia-app` exécute un `pg_dump` compressé nommé `remedia_AAAA-MM-JJ_HHMM.dump` dans le volume `remedia_backups` (`/backups`) et conserve les `BACKUP_RETENTION_COUNT` (14) dernières sauvegardes.

### Configuration unique de `rclone` pour Google Drive

1. Sur le PC Windows (avec accès temporaire à internet), lancez un conteneur `rclone` interactif lié au volume `remedia_rclone` :
   ```powershell
   docker run --rm -it -v remedia_rclone:/config/rclone rclone/rclone config
   ```
2. Suivez l'assistant :
   - `n` (New remote) → nom : `gdrive`
   - Type : `drive` (Google Drive)
   - Laissez `client_id` / `client_secret` vides (ou vos propres identifiants OAuth), scope `drive.file` ou `drive`
   - Authentifiez-vous dans le navigateur avec le compte Google de sauvegarde du CRECK.
3. Vérifiez que le fichier existe et testez :
   ```powershell
   docker exec remedia-app rclone lsd gdrive: --config /config/rclone/rclone.conf
   ```
4. Vérifiez que `RCLONE_REMOTE="gdrive:remedia-backups"` est bien défini dans `.env`. À chaque sauvegarde, si internet est présent, le dump est copié vers Drive ; sinon l'état reste `EN_ATTENTE` sans bloquer la sauvegarde locale.

### Test de restauration complet sur une machine vierge

1. Sur la nouvelle machine, clonez le dépôt et configurez `.env`.
2. Copiez le fichier `.dump` dans un répertoire temporaire et démarrez la pile :
   ```powershell
   docker compose up -d --build
   ```
3. Copiez le `.dump` dans le conteneur et restaurez :
   ```powershell
   docker cp .\remedia_2026-12-12_0200.dump remedia-app:/backups/
   docker exec -it remedia-app /app/scripts/restore.sh /backups/remedia_2026-12-12_0200.dump
   ```
4. Vérifiez dans l'interface web que les apprenants, présences, notes et utilisateurs sont restaurés. *(Vous pouvez également restaurer directement depuis l'onglet **Administration → Sauvegardes**).*

---

## 8. Mise à jour sans perte de données et retour arrière

### Mise à jour normale

```powershell
# 1. Créer une sauvegarde manuelle de précaution
docker exec remedia-app /app/scripts/backup.sh

# 2. Récupérer la nouvelle version du code
git pull origin main

# 3. Reconstruire et redémarrer (les volumes remedia_pgdata et remedia_caddy_data sont préservés)
docker compose up -d --build
```

### Retour arrière en cas de problème

```powershell
git checkout <tag_ou_commit_precedent>
docker compose up -d --build
# Si une migration doit être annulée, restaurez le dump créé juste avant :
docker exec -it remedia-app /app/scripts/restore.sh /backups/<fichier_avant_maj>.dump
```

---

## 9. Exploitation courante et surveillance

- **Coupure de courant** : les 3 services ont `restart: unless-stopped`. Dès que Windows et Docker Desktop redémarrent, `remedia-db`, `remedia-app` et `remedia-caddy` redémarrent automatiquement.
- **Vérification rapide de l'état** :
  ```powershell
  .\scripts\healthcheck-install.ps1
  ```
- **Consultation des journaux Docker et cron** :
  ```powershell
  docker compose logs -f --tail=100 remedia-app
  docker exec remedia-app cat /var/log/remedia/cron.log
  ```
- **Nettoyage Docker** (images orphelines uniquement — ne jamais lancer `docker volume prune` qui supprimerait la base !) :
  ```powershell
  docker image prune -f
  ```

---

## 10. Tableau de dépannage

| Problème | Cause probable | Solution |
| :--- | :--- | :--- |
| Application inaccessible depuis un téléphone | Pare-feu Windows ou mauvaise IP `APP_HOST` | Ouvrir les ports 80/443 en profil **Privé** ; vérifier `ipconfig` et `APP_HOST` dans `.env` |
| Avertissement certificat HTTPS dans le navigateur | Certificat racine non installé ou accès par une autre IP/nom | Installer `remedia-root-ca.crt` dans *Autorités racines de confiance* ; accéder via `https://<APP_HOST>` |
| `remedia-db` ne démarre pas | Port/volume verrouillé ou `POSTGRES_PASSWORD` modifié après init | Vérifier `docker compose logs remedia-db` ; ne pas changer `POSTGRES_PASSWORD` dans `.env` sans `ALTER USER` en base |
| Sauvegarde en échec | Disque plein ou `rclone.conf` expiré | Vérifier l'espace disque via `healthcheck-install.ps1` ; ré-authentifier `rclone` si erreur Drive |
| Mot de passe administrateur perdu | Compte verrouillé ou mot de passe oublié | Réinitialiser via `docker exec -it remedia-app /opt/remedia-tools/node_modules/.bin/tsx -e "..."` ou demander à un autre `ADMIN` de réinitialiser dans `/admin/utilisateurs` |

---

## 11. Version test sur Vercel

Pour déployer une version de démonstration en ligne sur Vercel :

1. Créez une base PostgreSQL hébergée (**Neon** ou **Supabase**).
2. Importez le dépôt privé `remedia` dans Vercel.
3. Configurez les variables d'environnement dans Vercel :
   - `DATABASE_URL` : URL PostgreSQL de Neon/Supabase
   - `AUTH_SECRET` : secret aléatoire 32+ caractères
   - `AUTH_URL` : URL Vercel (ex. `https://remedia-demo.vercel.app`)
   - `COOKIE_SECURE` : `true`
   - `DEPLOYMENT_TARGET` : `vercel`
   - `TZ` : `Africa/Douala`
4. Appliquez les migrations et le seed depuis votre poste avec `DATABASE_URL` pointant vers la base hébergée :
   ```powershell
   npx prisma migrate deploy
   npm run prisma:seed
   ```
5. **Limites sur Vercel** : Caddy n'est pas utilisé (HTTPS natif Vercel) ; les sauvegardes locales (`pg_dump`), la synchronisation `rclone` et la mise à jour du logo par téléversement sont automatiquement désactivées (message explicite affiché).

---

## 12. Passation entre commissions COMTI

### Liste de contrôle à transmettre

- [ ] **Comptes applicatifs** : identifiants `ADMIN` principaux et coordonnées des responsables CCRN.
- [ ] **Secrets et emplacement** : fichier `.env` du poste serveur Windows (et copie chiffrée sur support hors ligne sécurisé du bureau COMTI).
- [ ] **Dépôt GitHub privé `remedia`** : transfert des droits d'administration/collaborateurs GitHub aux nouveaux membres COMTI et révocation des anciens accès.
- [ ] **Compte Google Drive de sauvegarde** : identifiants du compte portant `gdrive:remedia-backups` et vérification de `rclone.conf`.
- [ ] **Matériel & réseau** : poste hôte Windows, identifiants de session Windows, IP réservée sur le routeur (`APP_HOST`).
- [ ] **Calendrier annuel** :
  - *Fin d'année (juin/juillet)* : sauvegarde complète, vérification des examens, clôture de l'année dans `/admin/annee-scolaire`.
  - *Rentrée (septembre)* : ouverture de la nouvelle année, passage/reconduction des apprenants et cours, mise à jour de l'emploi du temps et vérification des anomalies.

### Procédure de rotation des mots de passe et secrets lors de la passation

1. Chaque membre sortant remet ses accès ; créez les comptes des nouveaux membres COMTI/CCRN et désactivez/supprimez les anciens comptes dans **Administration → Utilisateurs**.
2. Changez le mot de passe du compte `ADMIN` principal et du compte Windows du serveur.
3. Changez le mot de passe du compte Google Drive utilisé pour `rclone` et relancez `rclone config reconnect gdrive:`.
4. Régénérez `AUTH_SECRET` dans `.env` et redémarrez l'application (`docker compose up -d remedia-app`) pour invalider tous les anciens jetons de session.
