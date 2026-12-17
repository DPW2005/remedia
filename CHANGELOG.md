# Changelog — Remedia

Toutes les évolutions notables de l'application **Remedia** (CCRN · CRECK — COMTI) sont consignées dans ce fichier.

## [v0.3-badges] — Gestion et impression des badges des élèves

- **Modèle de données & Paramètres** :
  - Ajout de `Apprenant.aBadge` (`Boolean @default(false)`, migration `20261216222500_apprenant_badge`) dans les formulaires d'apprenants, la liste `/apprenants` (colonne + filtre + export Excel), l'import Excel (`a_son_badge`), le modèle `modele-import-remedia.xlsx` et `prisma/seed.ts`.
  - Ajout des réglages `ADMIN` dans `/admin/parametres` : dimensions du badge (défaut B7 `88 × 125 mm`), écart (`12 mm`), signature, année affichée, contacts CRECK et texte complet du règlement intérieur (verso).
- **Modèle vectoriel partagé & PDF A4 Recto et verso** :
  - Génération 100 % vectorielle partagée (`BadgeRectoSvg` / `BadgeVersoSvg` dans `src/components/badges/badge-card-svg.tsx`, tokens centralisés dans `src/lib/badges/template.ts`) utilisant le logo local et la police embarquée `Roboto` (hors ligne).
  - Route `POST /api/badges/pdf` générant à la demande (sans stockage disque) un PDF A4 2×2 **Recto et verso** symétrique avec repères de coupe extérieurs et calcul d'ordre partagé avec l'écran.
- **Page dédiée `/apprenants/badges`** :
  - Sous-menu **Badges** sous **Apprenants** accessible aux rôles `UTILISATEUR`, `DELEGUE` et `ADMIN`.
  - Filtres (niveau, classe, spécialité, statut du badge, statut élève, recherche) et tri multi-critères partagés synchronisés dans l'URL, sélection globale multi-pages, aperçu isolé et aperçu multi-feuilles A4, avertissement données manquantes/réimpression, marquage ou retrait `aBadge` individuel et en lot avec journalisation dans `Log` (sans aucune donnée médicale).
- **Anomalies, Tests & Guides** :
  - Ajout des informations `APPRENANT_SANS_BADGE` et `BADGE_DONNEES_MANQUANTES` dans `/admin/anomalies`.
  - Ajout des tests unitaires Vitest (`tests/unit/badges.test.ts`), du scénario E2E Playwright (`tests/e2e/badges.spec.ts`) et mise à jour des guides utilisateur et administrateur.

## [1.0.0] — Livraison complète

### Branche `picsou` — Mode HTTP direct & Préparation Vercel/Supabase
- Suppression du reverse proxy Caddy (`remedia-caddy`, `caddy/Caddyfile`), de la distribution de certificat (`/api/certificat`, `scripts/export-caddy-ca.*`) et des volumes associés.
- Exposition HTTP directe du service `remedia-app` sur le port `3000` (`${APP_PORT:-3000}:3000`), avec `COOKIE_SECURE=false` et `AUTH_URL=http://${APP_HOST:-localhost}:${APP_PORT:-3000}` par défaut.
- Gestion du thème **Clair / Sombre / Système** (`ThemeProvider`, `ThemeToggle`, palette sombre CRECK, graphiques Recharts adaptés) et icône d'onglet reliée à `public/logo.png`.
- Préparation Vercel + Supabase : ajout de `directUrl = env("DIRECT_URL")` dans `prisma/schema.prisma`, `postinstall: "prisma generate"` et `build: "prisma generate && next build"`, garde-fous unifiés (`estModeVercel()` gérant `DEPLOYMENT_TARGET=vercel` et `VERCEL=1`), migration `enable_rls_public_tables` activant RLS sans politique sur toutes les tables `public`, et documentation complète dans `.env.example` et `docs/GUIDE_DEPLOIEMENT.md`.

### Étape 11 — Sauvegardes, Docker Compose, E2E et Guides
- `/admin/sauvegardes`, `/api/backups/[id]/download` : sauvegardes `pg_dump` compressées (`remedia_AAAA-MM-JJ_HHMM.dump`), rotation, synchronisation `rclone` Google Drive, restauration avec double confirmation (`RESTAURER`) et sauvegarde préalable automatique ; désactivation propre sur Vercel.
- `/api/certificat` : distribution en réseau local du certificat racine Caddy (`remedia-root-ca.crt`).
- `Dockerfile`, `compose.yaml` (projet `remedia` : `remedia-db`, `remedia-app`, `remedia-caddy`), `caddy/Caddyfile` (`tls internal`, HSTS prudent, redirection HTTP → HTTPS sauf `/api/certificat`), tâches planifiées `crond` (sauvegarde 02h00, purge logs/corbeille et détection anomalies 03h00).
- Scripts d'exploitation et de diagnostic (`docker-entrypoint.sh`, `backup.sh`, `restore.sh`, `maintenance.ts`, `export-caddy-ca.ps1/.sh`, `healthcheck-install.ps1`).
- Recette E2E Playwright (`playwright.config.ts`, `tests/e2e/recette.spec.ts` incluant 360 / 768 / 1280 px).
- Rédaction complète de `docs/GUIDE_DEPLOIEMENT.md` (12 chapitres dont passation COMTI), `docs/ARCHITECTURE_ET_REPRISE.md`, `docs/GUIDE_ADMINISTRATEUR.md` et `README.md`.

### Étape 10 — Import en masse Excel, Statistiques d'activité et Rapports périodiques
- `/admin/import` & `/api/import/modele` : téléchargement du modèle Excel 3 feuilles, prévisualisation avec erreurs ligne par ligne, détection de doublons, import transactionnel strict ou partiel (Apprenants, Tuteurs, Notes).
- `/admin/activite` : nombre d'opérations par jour et par utilisateur (30 j), dernière activité et détection des saisies de présences en retard (`delai_retard_appel_heures`).
- `/admin/rapports` & `/api/exports/rapport` : génération en un clic d'un bilan mensuel, trimestriel ou personnalisé aux formats PDF (`pdfmake`) et Excel (`exceljs`) pour le bureau du CRECK.
- Tests Vitest (`import-activite.test.ts`) et mise à jour de `docs/GUIDE_ADMINISTRATEUR.md`.

### Étape 9 — Année scolaire, Corbeille et Anomalies
- Migration PostgreSQL `20261209163800_matricule_par_annee` pour autoriser la reconduction du même matricule scolaire sur une nouvelle année.
- `/admin/annee-scolaire` : ouverture/clôture d'année scolaire et procédure de passage (reconduction des matières/cours/créneaux et passage individuel des apprenants vers leur nouvelle classe).
- `/admin/corbeille` : liste des suppressions logiques, restauration avec gestion des dépendances par `lotSuppressionId`, suppression définitive et purge automatique des éléments expirés.
- `/admin/anomalies` : détection automatique et filtrable des 7 catégories d'anomalies métier avec liens directs vers les fiches à corriger.
- Tests Vitest (`anomalies.test.ts`) et mise à jour de `docs/GUIDE_ADMINISTRATEUR.md`.

### Étape 8 — Administration : Utilisateurs, Logs, Paramètres et Sessions/Sécurité
- Barre de navigation dédiée `/admin/*` filtrée dynamiquement selon les permissions serveur du rôle connecté.
- `/admin/utilisateurs` : gestion complète pour `ADMIN` (création, édition, activation/désactivation, suppression, réinitialisation mot de passe avec révocation de session) et lecture seule pour `DELEGUE`.
- `/admin/logs` : affichage 100/200 entrées, recherche, filtres utilisateur et dates, purge des logs expirés.
- `/admin/sessions` : déconnexion forcée (révocation immédiate), déverrouillage manuel des comptes et suivi des tentatives échouées.
- `/admin/parametres` : seuil d'admission, jours de cours, classes actives, commission, rétention, sécurité et téléversement du logo local.
- Tests Vitest (`admin-validators.test.ts`) et création de `docs/GUIDE_ADMINISTRATEUR.md`.

### Étape 7 — Tableau de bord analytique
- Tableau de bord complet (`/`) filtré par année scolaire : effectifs (actifs, suspendus, exclus), mise en avant des classes prioritaires (`3ème, PS, PA4, TS, TA4`), courbe Recharts d'évolution de l'effectif via `HistoriqueApprenant`, histogramme des inscriptions par mois, taux de présence global et par classe avec filtre sur la période, répartition par sexe et par établissement, apprenants les plus absents, suivi des séances et moyennes aux examens.
- Tests Vitest (`dashboard.test.ts`).

### Étape 6 — Examens, notes, résultats par classe et exports PDF/Excel
- Gestion des examens et évaluations (`/examens`) et saisie rapide des notes (`/examens/[examenId]/evaluations/[evaluationId]`) avec distinction entre `0` et note manquante (`null`).
- Calcul des résultats d'examen par classe (`/examens/[examenId]/resultats`) : moyenne pondérée par coefficients, gestion du tronc commun, classement standard avec ex aequo (`1, 1, 3`), apprenants incomplets placés en haut, décision `Admis` / `Refusé` selon le seuil paramétré.
- Relevé de notes et synthèse de présence intégrés sur la fiche apprenant (`/apprenants/[id]`).
- Exports **PDF (`pdfmake` avec accents UTF-8 et logo CRECK)** et **Excel (`exceljs`)** sur 4 routes dédiées : listes de présence (par séance et par période), emploi du temps hebdomadaire, résultats d'évaluation et résultats d'examen par classe.
- Tests Vitest (`notes.test.ts`) et finalisation du guide utilisateur (`docs/GUIDE_UTILISATEUR.md`).

## [0.1.0-demo-11-dec] — Jalon Démonstration

### Étape 5 — Séances, emploi du temps et appel des présences
- Page `/seances` : génération idempotente de séances sur période depuis les créneaux horaires, modification/report sur place avec contrôle anti-chevauchement, annulation avec motif obligatoire, suppression logique groupée.
- Page `/emploi-du-temps` : grille double entrée classes × jours (lundi–samedi, dimanche conditionnel), prise en charge du tronc commun, navigation par semaine, filtres (classe, enseignant, département), vue imprimable et colonne figée sur mobile.
- Page `/appel/[seanceId]` : feuille d'appel mobile-first listant automatiquement les apprenants `ACTIF`s (tronc commun inclus), statuts `PRESENT` / `ABSENT` / `ABSENT_JUSTIFIE` (motif obligatoire), bouton « Tous présents », calcul en direct du taux de présence et passage automatique de `PLANIFIEE` à `TENUE`.
- Tests Vitest (`seances.test.ts`, `presences.test.ts`) et mise à jour de `docs/GUIDE_UTILISATEUR.md`.

### Étape 4 — Tuteurs, apprenants et historique
- Page `/tuteurs` (DataTable avec recherche, tri, pagination, compteur d'apprenants suivis, CRUD et suppression logique sécurisée).
- Page `/apprenants` et fiche `/apprenants/[id]` : inscription avec génération transactionnelle du code structuré `REM-AAAA-XXXX`, création inline de tuteur, validation conditionnelle `malade` / `detailsMaladie`, matricule scolaire optionnel unique, détection visuelle des homonymes, suivi `HistoriqueApprenant` et mise à la corbeille groupée avec présences/notes.
- Tests Vitest sur les schémas Zod (`apprenants-validators.test.ts`) et mise à jour de `docs/GUIDE_UTILISATEUR.md`.

### Étape 3 — Référentiel pédagogique et créneaux horaires
- Composant réutilisable `DataTable` basé sur TanStack Table (recherche, filtres, tri par colonne, pagination, responsive).
- Sélecteur global d'année scolaire dans la barre supérieure et verrouillage automatique en lecture seule sur les années clôturées pour les non-administrateurs.
- Page `/cours` avec gestion complète (création, modification, suppression logique et journalisation) des Départements, Enseignants, Matières, Cours planifiés et Créneaux horaires.
- Contrôle anti-chevauchement des créneaux côté serveur (`creneaux.service.ts`) : enseignant, classe (avec tronc commun) et salle optionnelle, couvert par tests Vitest.
- Début de rédaction de `docs/GUIDE_UTILISATEUR.md`.

### Étape 2 — Authentification, sessions révocables et contrôle des rôles
- Intégration d'Auth.js v5 (`next-auth`) par identifiant et mot de passe haché (`bcryptjs`), avec suivi en base des sessions (`Session`) et des tentatives de connexion (`TentativeConnexion`).
- Verrouillage automatique du compte après N échecs consécutifs configurables et extraction de l'IP réelle derrière proxy (`X-Forwarded-For` / `X-Real-IP`).
- Page `/connexion`, page `/changer-mot-de-passe` (obligatoire à la première connexion si `doitChangerMotDePasse = true`), déconnexion avec révocation de session en base et journalisation `Log`.
- Protection des routes (`src/proxy.ts`), vérification serveur immédiate de révocation (`getSessionActive`), masquage des onglets d'administration pour `UTILISATEUR` et garde `/admin` pour `ADMIN`/`DELEGUE`.

### Étape 1 — Schéma Prisma complet, sécurité et données de test
- Modélisation complète dans `prisma/schema.prisma` (utilisateurs, sessions révocables, tentatives de connexion, logs, années scolaires, paramètres, départements, enseignants, matières, cours planifiés, créneaux horaires, séances, tuteurs, apprenants avec code structuré `REM-AAAA-XXXX`, historique de statut/classe, présences, examens, évaluations, notes, sauvegardes, corbeille logique).
- Centralisation des permissions serveur (`src/lib/permissions.ts`), audit sécurisé (`src/lib/audit.ts`), paramètres typés (`src/lib/parametres.ts`) et générateur de codes structurés (`src/lib/id-generator.ts`).
- Script `prisma/seed.ts` générant les données de test réalistes (~103 apprenants, 45 tuteurs, 2 années scolaires, 2 examens, anomalies volontaires, corbeille, 4 comptes) et le modèle Excel d'import.

### Étape 0 — Socle et thème
- Initialisation du projet Next.js (App Router, TypeScript strict) sous le nom `remedia`.
- Configuration de Tailwind CSS v4 aux couleurs du CRECK (vert foncé sobre sur fond clair) et polices locales sans CDN (`@fontsource/inter`).
- Mise en place du squelette d'interface responsive (360 px, 768 px, 1280 px) avec navigation latérale, menu mobile et logo `/public/logo.png` (repli typographique « Remedia »).
- Configuration du `.gitignore` strict, `.env.example`, Vitest et pipeline CI GitHub Actions (`lint`, `typecheck`, `test`).
