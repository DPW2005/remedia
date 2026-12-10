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
   - `APP_PORT` : `3000` (port HTTP exposé sur le poste hôte)
   - `AUTH_URL` : `http://192.168.1.50:3000` (doit correspondre exactement à `http://$APP_HOST:$APP_PORT`)
   - `COOKIE_SECURE` : `false` (obligatoire en HTTP direct pour conserver les cookies de session sur le réseau local)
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

Lancez toute la pile (Base `remedia-db` et Application `remedia-app`) en une seule commande :

```powershell
docker compose up -d --build
```

*Résultat attendu* :
- Les 2 conteneurs démarrent (`remedia-db`, `remedia-app`).
- `remedia-app` applique automatiquement les migrations Prisma, crée le premier compte administrateur (avec changement de mot de passe exigé à la première connexion) et active les tâches planifiées.

Vérifiez l'état complet de l'installation :

```powershell
.\scripts\healthcheck-install.ps1
```

Connectez-vous ensuite sur `http://<APP_HOST>:3000` avec l'identifiant et le mot de passe définis dans `SEED_ADMIN_*` et changez immédiatement le mot de passe comme demandé à l'écran.

---

## 5. Accès direct en HTTP sur le réseau local

L'application est servie directement en **HTTP** sur le port **3000** (`http://<APP_HOST>:3000`, exemple : `http://192.168.1.50:3000`), sans certificat à installer sur les téléphones ni sur les ordinateurs.

- Pour qu'un appareil du réseau local reste connecté, vérifiez que `COOKIE_SECURE="false"` et `AUTH_URL="http://<APP_HOST>:3000"` sont bien configurés dans `.env`.

---

## 6. Accès réseau local et pare-feu Windows

Sur le poste hôte Windows, autorisez le port TCP **3000** sur le réseau privé :

```powershell
New-NetFirewallRule -DisplayName "Remedia HTTP 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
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
git pull origin picsou

# 3. Reconstruire et redémarrer (le volume remedia_pgdata est préservé)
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

- **Coupure de courant** : les 2 services ont `restart: unless-stopped`. Dès que Windows et Docker Desktop redémarrent, `remedia-db` et `remedia-app` redémarrent automatiquement.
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
| Application inaccessible depuis un téléphone | Pare-feu Windows ou mauvaise IP `APP_HOST` | Ouvrir le port TCP `3000` en profil **Privé** ; vérifier `ipconfig`, `APP_HOST` et `http://<APP_HOST>:3000` |
| Déconnexion immédiate juste après la page de connexion | `COOKIE_SECURE` resté à `true` en HTTP | Vérifier `COOKIE_SECURE="false"` et `AUTH_URL="http://<APP_HOST>:3000"` dans `.env`, puis relancer `docker compose up -d remedia-app` |
| `remedia-db` ne démarre pas | Port/volume verrouillé ou `POSTGRES_PASSWORD` modifié après init | Vérifier `docker compose logs remedia-db` ; ne pas changer `POSTGRES_PASSWORD` dans `.env` sans `ALTER USER` en base |
| Sauvegarde en échec | Disque plein ou `rclone.conf` expiré | Vérifier l'espace disque via `healthcheck-install.ps1` ; ré-authentifier `rclone` si erreur Drive |
| Mot de passe administrateur perdu | Compte verrouillé ou mot de passe oublié | Réinitialiser via `docker exec -it remedia-app /opt/remedia-tools/node_modules/.bin/tsx -e "..."` ou demander à un autre `ADMIN` de réinitialiser dans `/admin/utilisateurs` |

---

## 11. Version test sur Vercel avec Supabase (PostgreSQL)

Pour déployer une version de démonstration en ligne sur **Vercel** reliée à une base **Supabase** :

1. **Créer la base Supabase** :
   - Créez un projet Supabase (région proche, ex. Europe Ouest).
   - Ouvrez **Project Settings → Database → Connection string** et notez les **deux** URLs PostgreSQL :
     - **Transaction pooler (port `6543`)** → pour `DATABASE_URL` (utilisée par l'application serverless Vercel), en ajoutant `?pgbouncer=true&connection_limit=1` ;
     - **Direct connection (port `5432`)** → pour `DIRECT_URL` (utilisée par `prisma migrate deploy`).
2. **Importer le dépôt dans Vercel** :
   - Importez le dépôt GitHub privé `remedia` (branche souhaitée, ex. `picsou` ou `main`).
   - Vercel exécute automatiquement `prisma generate` lors de l'installation (`postinstall`) puis avant le build (`prisma generate && next build`).
3. **Liste complète des variables d'environnement à renseigner sur Vercel** (*Project Settings → Environment Variables*) :

   | Variable | Obligatoire | Valeur / Exemple | Rôle |
   | :--- | :--- | :--- | :--- |
   | `DATABASE_URL` | Oui | `postgresql://postgres.[REF]:[MDP]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1` | Connexion poolée pour l'application |
   | `DIRECT_URL` | Oui | `postgresql://postgres:[MDP]@db.[REF].supabase.co:5432/postgres` | Connexion directe pour Prisma (`migrate deploy`) |
   | `AUTH_SECRET` | Oui | Chaîne aléatoire 32+ caractères (`openssl rand -base64 32`) | Signature des sessions Auth.js v5 |
   | `AUTH_URL` | Oui | `https://votre-projet.vercel.app` | URL canonique HTTPS du déploiement Vercel |
   | `COOKIE_SECURE` | Oui | `true` | Active les cookies `__Secure-` sur HTTPS |
   | `DEPLOYMENT_TARGET` | Oui | `vercel` | Désactive les fonctions serveur local (complété par `VERCEL=1`) |
   | `TZ` | Recommandé | `Africa/Douala` | Cohérence horaire des dates, logs et relevés |
   | `SEED_ADMIN_IDENTIFIANT` | Si seed ponctuel | `admin` | Identifiant du premier administrateur |
   | `SEED_ADMIN_PASSWORD` | Si seed ponctuel | Mot de passe fort | Mot de passe initial (à changer à la 1ère connexion) |
   | `SEED_ADMIN_NOM` | Si seed ponctuel | `ADMIN` | Nom du compte initial |
   | `SEED_ADMIN_PRENOM` | Si seed ponctuel | `CCRN` | Prénom du compte initial |
   | `SEED_ADMIN_ONLY` | Si seed ponctuel | `true` (base vierge) ou `false` (données démo) | Choisit entre admin seul ou jeu de démonstration |

4. **Appliquer les migrations (dont l'activation RLS) et initialiser la base Supabase** depuis votre poste (avec `DATABASE_URL` et `DIRECT_URL` pointant temporairement vers Supabase) :
   ```powershell
   npx prisma migrate deploy
   npm run prisma:seed
   ```
   - La migration `enable_rls_public_tables` active **Row Level Security (RLS)** sans politique sur toutes les tables du schéma `public` : l'API REST/PostgREST de Supabase (`anon` et `authenticated`) n'expose donc aucune donnée, tandis que Prisma (connecté avec le rôle propriétaire `postgres`) conserve un accès complet.
5. **Fonctions désactivées automatiquement sur Vercel** :
   - Sauvegardes locales (`pg_dump`), restauration (`pg_restore`) et téléchargement `.dump` (`/admin/sauvegardes`) : désactivés avec message explicite renvoyant vers les sauvegardes automatiques Supabase.
   - Synchronisation Google Drive (`rclone`) et tâches planifiées serveur (`crond` 02h00 / 03h00 : sauvegarde automatique et purge/détection nocturne) : désactivées (utilisez les boutons de purge manuelle dans Journaux / Corbeille si besoin).
   - Mise à jour du logo `/public/logo.png` depuis l'interface : désactivée (le système de fichiers Vercel est éphémère ; remplacez `public/logo.png` directement dans Git).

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
