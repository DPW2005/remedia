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
   - `DB_PORT` : `5433` (port PostgreSQL exposé localement sur `127.0.0.1` pour DBeaver / pgAdmin / `psql` — protocole PostgreSQL, **non ouvrable directement dans un navigateur**)
   - `DB_UI_PORT` : `8080` (port local de l'interface web Adminer pour visualiser la base dans le navigateur sur `http://127.0.0.1:8080`)
   - `AUTH_SECRET` : secret aléatoire de 32+ caractères généré ci-dessus
   - `APP_HOST` : **adresse IP fixe du poste Windows** sur le réseau local (ex. `192.168.1.50`) ou nom local (ex. `remedia.local`)
   - `APP_PORT` : `3000` (port HTTP exposé sur le poste hôte)
   - `AUTH_URL` : `http://192.168.1.50:3000` (doit correspondre exactement à `http://$APP_HOST:$APP_PORT`)
   - `COOKIE_SECURE` : `false` (obligatoire en HTTP direct pour conserver les cookies de session sur le réseau local)
   - `DEPLOYMENT_TARGET` : `docker`
   - `TZ` : `Africa/Douala`
   - `SEED_ADMIN_IDENTIFIANT` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NOM` / `SEED_ADMIN_PRENOM` : identifiants initiaux du premier administrateur
   - `BACKUP_RETENTION_COUNT` : `14` (nombre de sauvegardes locales conservées)
   - `GOOGLE_DRIVE_ACTIF`, `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN`, `GOOGLE_DRIVE_COMPTE_EMAIL`, `GOOGLE_DRIVE_FOLDER_NAME`, `GOOGLE_DRIVE_FOLDER_ID`, `GOOGLE_DRIVE_REDIRECT_URI`, `GOOGLE_DRIVE_SCOPE` : variables optionnelles de pré-configuration Google Drive OAuth 2.0 (également modifiables directement dans **Administration → Paramètres**)
   - `RCLONE_REMOTE` : optionnel (ex. `gdrive:remedia-backups`) — uniquement nécessaire si vous utilisez la méthode avancée `rclone` au lieu de la liaison native Google Drive décrite au chapitre 7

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

## 7. Sauvegardes automatiques, Google Drive et restauration

### Sauvegarde automatique locale

- Chaque nuit à **02h00** (et à la demande via **Administration → Sauvegardes**), `remedia-app` exécute un `pg_dump` compressé nommé `remedia_AAAA-MM-JJ_HHMM.dump` dans le volume `remedia_backups` (`/backups`) et conserve les `BACKUP_RETENTION_COUNT` (14) dernières sauvegardes.

### Méthode recommandée : Liaison native Google Drive (OAuth 2.0 dans l'interface)

Cette méthode permet de connecter le compte Google Drive du CRECK directement depuis l'interface d'administration, sans passer par la ligne de commande, avec reprise automatique dès que la connexion internet revient.

1. **Préparer les identifiants OAuth dans Google Cloud Console** (une seule fois, avec internet) :
   - Ouvrez [Google Cloud Console](https://console.cloud.google.com/) avec le compte Google choisi pour stocker les sauvegardes (ou un compte COMTI).
   - Créez un projet (ex. `Remedia-Backups`) puis activez l'**API Google Drive** (*API et services → Bibliothèque → Google Drive API → Activer*).
   - Configurez l'**Écran de consentement OAuth** (*Type : Externe*). Tant que l'application reste en mode *Test*, ajoutez l'adresse Gmail qui recevra les sauvegardes dans **Utilisateurs test**.
   - Dans **Identifiants → Créer des identifiants → ID client OAuth**, choisissez **Application Web**.
   - Dans **URI de redirection autorisés**, ajoutez l'adresse de callback affichée dans Remedia (**Administration → Paramètres → Connexion Google Drive**), par exemple :
     `http://localhost:3000/api/admin/drive/callback`
     > **Remarque Google OAuth en réseau local** : Google accepte `http://localhost:3000/...` en HTTP sans domaine HTTPS. Effectuez donc l'étape de liaison depuis le navigateur ouvert directement sur le poste serveur Windows via `http://localhost:3000/admin/sauvegardes` (ou utilisez une URL HTTPS si un nom de domaine/reverse proxy est en place).
   - Copiez l'**ID client** et le **Secret client** générés.

2. **Configurer les paramètres dans Remedia (`Administration → Paramètres`)** :
   - Connectez-vous en tant qu'`ADMIN` et ouvrez **Administration → Paramètres → Connexion Google Drive (Sauvegardes)**.
   - Cochez **Activer la synchronisation vers Google Drive lors des sauvegardes**.
   - Renseignez :
     - **ID client OAuth Google** et **Secret client OAuth Google** ;
     - **Nom du dossier Google Drive** (par défaut `Remedia Backups` — créé automatiquement s'il n'existe pas encore) ou l'**ID / lien du dossier cible** (optionnel) ;
     - **URI de redirection OAuth autorisée** (laisser vide par défaut si vous vous connectez via `http://localhost:3000`, ou saisir explicitement `http://localhost:3000/api/admin/drive/callback`).
   - Cliquez sur **Enregistrer les paramètres**.

3. **Lier et tester le compte (`Administration → Sauvegardes`)** :
   - Ouvrez **Administration → Sauvegardes** (depuis `http://localhost:3000` si votre URI de redirection utilise `localhost`).
   - Cliquez sur **Lier le compte Google Drive** et validez toutes les autorisations Google Drive sur l'écran de consentement (nécessaire si vous avez saisi un ID de dossier créé manuellement dans Drive). Remedia enregistre un jeton permanent hors ligne (`refresh_token`) et affiche l'e-mail du compte connecté.
   - Cliquez sur **Tester la connexion** pour vérifier l'accès au dossier cible.

4. **Fonctionnement en ligne et hors ligne** :
   - À chaque sauvegarde **manuelle** ou **automatique** (02h00), si internet est disponible, le fichier `.dump` est téléversé vers Google Drive (`SYNCHRONISEE`).
   - En cas de coupure internet, la sauvegarde locale est tout de même créée et enregistrée avec l'état `EN_ATTENTE`. Dès que la connexion revient, cliquez sur **Synchroniser en attente** dans **Administration → Sauvegardes** (ou attendez la prochaine sauvegarde réussie, qui rattrape automatiquement les fichiers restés en attente).

### Méthode alternative (avancée) : `rclone` dans Docker

Si vous préférez ne pas créer d'application OAuth Web dans Google Cloud Console, vous pouvez utiliser `rclone` en secours (utilisé automatiquement si Google Drive OAuth n'est pas configuré dans Paramètres) :

1. Sur le PC Windows (avec accès temporaire à internet), lancez un conteneur `rclone` interactif lié au volume `remedia_rclone` :
   ```powershell
   docker run --rm -it -v remedia_rclone:/config/rclone rclone/rclone config
   ```
2. Suivez l'assistant : `n` → nom `gdrive` → type `drive` → authentifiez-vous dans le navigateur.
3. Vérifiez dans `remedia-app` :
   ```powershell
   docker exec remedia-app rclone lsd gdrive: --config /config/rclone/rclone.conf
   ```
4. Renseignez `RCLONE_REMOTE="gdrive:remedia-backups"` dans `.env` et redémarrez (`docker compose up -d remedia-app`).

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
| Sauvegarde ou synchronisation Drive en échec | Disque plein, internet coupé, jeton OAuth révoqué ou `rclone.conf` expiré | Vérifier l'espace disque via `healthcheck-install.ps1` ; si OAuth utilisé, cliquer sur **Tester la connexion** / **Changer de compte** dans `/admin/sauvegardes` ; si `rclone` utilisé, ré-authentifier `rclone` |
| Erreur `redirect_uri_mismatch` lors de la liaison Google Drive | L'URI utilisée par le navigateur ne correspond pas à Google Cloud Console | Ouvrir Remedia via `http://localhost:3000/admin/sauvegardes` et copier exactement l'URI affichée dans **Paramètres → Connexion Google Drive** dans Google Cloud Console |
| Mot de passe administrateur perdu | Compte verrouillé ou mot de passe oublié | Réinitialiser via `docker exec -it remedia-app /opt/remedia-tools/node_modules/.bin/tsx -e "..."` ou demander à un autre `ADMIN` de réinitialiser dans `/admin/utilisateurs` |

---

## 11. Déploiement à distance pour test (Vercel + PostgreSQL hébergé)

Cette procédure permet de déployer Remedia sur **Vercel** avec une base **PostgreSQL** hébergée (**Neon** ou **Supabase**) et d'y créer l'administrateur initial.

### Étape A — Créer la base de données PostgreSQL (Neon ou Supabase)

- **Option 1 : Neon (recommandé pour Vercel, sans configuration de pooler complexe)**
  1. Créez un compte sur [neon.tech](https://neon.tech) → **New Project** (nom `remedia-test`, région Europe/Frankfurt ou Paris).
  2. Dans **Connection Details**, sélectionnez **Connection string** (format `postgresql://...@...neon.tech/neondb?sslmode=require`) et copiez-la : ce sera votre `DATABASE_URL`.
- **Option 2 : Supabase**
  1. Créez un projet sur [supabase.com](https://supabase.com).
  2. Allez dans **Connect** (en haut) → **URI** :
     - Pour **Vercel (`DATABASE_URL` runtime)** : utilisez l'URI **Transaction pooler** (port `6543`, avec `?pgbouncer=true`).
     - Pour **exécuter les migrations depuis votre PC (`prisma migrate deploy`)** : utilisez temporairement l'URI **Session pooler** (port `5432`) ou **Direct connection**.

### Étape B — Pousser votre code sur GitHub (dépôt privé)

Assurez-vous de **ne jamais committer `.env`** (vérifiez avec `git status`) et poussez votre branche sur GitHub (`git push origin <votre-branche>`).

### Étape C — Appliquer les migrations et créer l'administrateur de départ

Depuis votre PC Windows (dans le dossier du projet), utilisez un terminal PowerShell dédié (les variables définies ici ne modifient pas votre `.env` local) :

```powershell
# 1. Pointer temporairement vers la base distante (Direct / Session 5432 pour Supabase, ou l'URL Neon)
$env:DATABASE_URL="postgresql://UTILISATEUR:MOT_DE_PASSE@HOTE:5432/BASE?sslmode=require"

# 2. Appliquer toutes les migrations Prisma sur la base distante
npx prisma migrate deploy

# 3. Définir l'administrateur de départ
$env:SEED_ADMIN_IDENTIFIANT="admin"
$env:SEED_ADMIN_PASSWORD="MonMotDePasseFort123!"
$env:SEED_ADMIN_NOM="ADMIN"
$env:SEED_ADMIN_PRENOM="CCRN"

# 4a. Initialiser UNIQUEMENT l'administrateur de départ + paramètres par défaut + année scolaire courante :
$env:SEED_ADMIN_ONLY="true"
npm run prisma:seed

# OU 4b. Si vous voulez à la place toutes les données de démonstration (103 apprenants, cours, notes...) :
# $env:SEED_ADMIN_ONLY="false"
# npm run prisma:seed
```

> À la première connexion avec `SEED_ADMIN_ONLY="true"`, Remedia demande automatiquement à l'administrateur de personnaliser son mot de passe.

### Étape D — Créer et configurer le projet sur Vercel

1. Connectez-vous sur [vercel.com](https://vercel.com) → **Add New… → Project** → importez votre dépôt GitHub privé `remedia` (`Framework Preset : Next.js`).
2. **Avant de cliquer sur Deploy**, dépliez **Environment Variables** et ajoutez (pour `Production`, et `Preview` si souhaité) :
   - `DATABASE_URL` = l'URL PostgreSQL hébergée (pour Supabase, celle du **Transaction pooler** port `6543` avec `?pgbouncer=true&sslmode=require`)
   - `AUTH_SECRET` = chaîne aléatoire de 32+ caractères (générable sur Windows avec `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)
   - `AUTH_URL` = l'URL de votre projet Vercel (ex. `https://remedia-test.vercel.app`)
   - `COOKIE_SECURE` = `true` *(obligatoire en HTTPS sur Vercel)*
   - `DEPLOYMENT_TARGET` = `vercel`
   - `TZ` = `Africa/Douala`
3. Laissez **Build Command** (`npm run build` qui exécute `prisma generate && next build`) et **Install Command** (`npm install`) par défaut, puis cliquez sur **Deploy**. *(Lors d’un tout premier build après changement de schéma Prisma sur un projet Vercel existant, utilisez éventuellement **Redeploy** avec **Use existing Build Cache** décoché.)*
4. Une fois le déploiement terminé, copiez l'URL réelle attribuée par Vercel (ex. `https://remedia-xxxx.vercel.app`). Si elle diffère de la valeur saisie en étape 2, mettez à jour `AUTH_URL` dans **Vercel → Settings → Environment Variables**, puis cliquez sur **Redeploy**.

### Étape E — Vérification à distance & limites Vercel

1. Ouvrez `https://<votre-url>.vercel.app/api/health` : la réponse JSON doit afficher `"statut": "ok"`.
2. Ouvrez `https://<votre-url>.vercel.app/connexion` et connectez-vous avec `admin` et le mot de passe défini à l'étape C.
3. **Limites sur Vercel** : le système de fichiers étant éphémère en serverless, les sauvegardes locales (`pg_dump`), la synchronisation Google Drive et le téléversement du logo depuis **Paramètres** sont volontairement désactivés sur Vercel (remplacez `public/logo.png` dans Git si besoin). Tous les modules métier (Apprenants, Badges PDF, Tuteurs, Cours, Séances, Examens, Rapports PDF/Excel) fonctionnent normalement.

---

## 12. Passation entre commissions COMTI

### Liste de contrôle à transmettre

- [ ] **Comptes applicatifs** : identifiants `ADMIN` principaux et coordonnées des responsables CCRN.
- [ ] **Secrets et emplacement** : fichier `.env` du poste serveur Windows (et copie chiffrée sur support hors ligne sécurisé du bureau COMTI).
- [ ] **Dépôt GitHub privé `remedia`** : transfert des droits d'administration/collaborateurs GitHub aux nouveaux membres COMTI et révocation des anciens accès.
- [ ] **Compte Google Drive de sauvegarde** : accès au compte Google cible, identifiants OAuth Google Cloud (ID client / Secret client configurés dans **Administration → Paramètres**) et/ou vérification de `rclone.conf` ; contrôle d'une sauvegarde récente à l'état `SYNCHRONISEE`.
- [ ] **Matériel & réseau** : poste hôte Windows, identifiants de session Windows, IP réservée sur le routeur (`APP_HOST`).
- [ ] **Calendrier annuel** :
  - *Fin d'année (juin/juillet)* : sauvegarde complète, vérification des examens, clôture de l'année dans `/admin/annee-scolaire`.
  - *Rentrée (septembre)* : ouverture de la nouvelle année, passage/reconduction des apprenants et cours, mise à jour de l'emploi du temps et vérification des anomalies.

### Procédure de rotation des mots de passe et secrets lors de la passation

1. Chaque membre sortant remet ses accès ; créez les comptes des nouveaux membres COMTI/CCRN et désactivez/supprimez les anciens comptes dans **Administration → Utilisateurs**.
2. Changez le mot de passe du compte `ADMIN` principal et du compte Windows du serveur.
3. Changez le mot de passe du compte Google Drive utilisé pour les sauvegardes. Dans **Administration → Sauvegardes**, cliquez sur **Déconnecter** puis **Lier le compte Google Drive** (ou relancez `rclone config reconnect gdrive:` si vous utilisez `rclone`) ; pensez aussi à renouveler le Secret client OAuth dans Google Cloud Console / **Paramètres** si nécessaire.
4. Régénérez `AUTH_SECRET` dans `.env` et redémarrez l'application (`docker compose up -d remedia-app`) pour invalider tous les anciens jetons de session.
