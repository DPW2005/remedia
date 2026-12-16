# Remedia

**Gestion des cours de remise à niveau** — *CCRN · CRECK — réalisé par la COMTI*

> **Important :** Le dépôt GitHub `remedia` est **PRIVÉ**. Ne committez jamais de fichiers `.env`, de sauvegardes, de certificats ni de vraies données d'apprenants ou de tuteurs.

## Présentation

**Remedia** est l'application web interne de gestion des cours de remise à niveau pour la CCRN (Commission des Cours de Remises à Niveau du CRECK, paroisse Saint Pierre de Kong, Yaoundé, Cameroun). Elle fonctionne hors ligne sur un ordinateur de bureau Windows via Docker Compose et est accessible en HTTP sur le réseau local (`http://<IP>:3000`) depuis les ordinateurs et les téléphones.

## Stack technique

- **Framework** : Next.js 16 (App Router, TypeScript strict, sortie `standalone`)
- **Interface** : Tailwind CSS v4 + shadcn/ui + TanStack Table + Recharts (thème vert CRECK, polices `@fontsource/inter` embarquées sans CDN)
- **Base de données** : PostgreSQL 17/18 + Prisma ORM
- **Authentification** : Auth.js v5 (identifiant / mot de passe `bcryptjs`, sessions révocables en base, verrouillage anti-bruteforce)
- **Validation & Exports** : Zod (client & serveur), `exceljs` (Excel), `pdfmake` (rapports/listes PDF), `pdfkit` + `svg-to-pdfkit` (badges vectoriels A4)
- **Accès réseau local** : HTTP direct via Docker Compose (port `3000`)
- **Tests** : Vitest (tests unitaires) et Playwright (recette E2E & badges, responsive 360 / 768 / 1280 px)

## Lancement rapide en production (Docker Compose)

```powershell
Copy-Item .env.example .env
# Renseigner les secrets et APP_HOST dans .env, puis lancer :
docker compose up -d --build
```

Pour la vérification système : `.\scripts\healthcheck-install.ps1`.

## Installation locale (développement)

```powershell
# 1. Copier le fichier d'exemple des variables d'environnement
Copy-Item .env.example .env

# 2. Installer les dépendances
npm install

# 3. Appliquer les migrations et charger les données de test
npx prisma migrate deploy
npm run prisma:seed

# 4. Lancer le serveur de développement
npm run dev
```

L'application est alors accessible sur [http://localhost:3000](http://localhost:3000).

### Comptes de démonstration (seed)

| Identifiant | Mot de passe par défaut | Rôle | Remarque |
| :--- | :--- | :--- | :--- |
| `admin` | `SEED_ADMIN_PASSWORD` dans `.env` (ou `Admin@2026!`) | `ADMIN` | Accès complet |
| `delegue` | `Delegue@2026!` | `DELEGUE` | Lecture seule admin + rapports |
| `utilisateur` | `User@2026!` | `UTILISATEUR` | Métier uniquement |
| `nouveau` | `Bienvenue@2026!` | `UTILISATEUR` | Changement de mot de passe forcé |

## Vérifications et tests

```powershell
npm run lint       # Vérification ESLint
npm run typecheck  # Vérification TypeScript stricte
npm test           # Tests unitaires Vitest
npm run test:e2e   # Scénario de recette Playwright (desktop + mobile)
npm run build      # Compilation de production (mode standalone)
```

## Guides et documentation

- [Guide utilisateur](docs/GUIDE_UTILISATEUR.md) — prise en main quotidienne (cours, apprenants, badges d'accès, emploi du temps, appel, notes, exports).
- [Guide administrateur](docs/GUIDE_ADMINISTRATEUR.md) — utilisateurs, logs, sessions, paramètres (dont modèle de badge), année scolaire, corbeille, anomalies, import, activité, rapports, sauvegardes.
- [Guide de déploiement](docs/GUIDE_DEPLOIEMENT.md) — installation complète sous Windows + Docker Compose (HTTP port 3000), rclone Drive, Vercel et passation COMTI.
- [Architecture et reprise](docs/ARCHITECTURE_ET_REPRISE.md) — schéma des composants, modèle de données et évolution du code.

## Structure du projet

- `src/app/` : routes Next.js App Router (pages métier, administration, API)
- `src/components/` : composants d'interface réutilisables (thème CRECK, navigation responsive)
- `src/lib/` : logique partagée (`constants.ts`, `dates.ts`, permissions, sécurité, services métier)
- `prisma/` : schéma de base de données, migrations, seed fictif et modèle Excel
- `scripts/` : entrypoint Docker, sauvegarde `pg_dump`/`rclone`, restauration, maintenance, diagnostic
- `tests/` : tests unitaires Vitest et scénario de recette Playwright
