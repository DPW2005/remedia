# Remedia

**Gestion des cours de remise à niveau** — *CCRN · CRECK — réalisé par la COMTI*

> **Important :** Le dépôt GitHub `remedia` est **PRIVÉ**. Ne committez jamais de fichiers `.env`, de sauvegardes, de certificats ni de vraies données d'apprenants ou de tuteurs.

## Présentation

**Remedia** est l'application web interne de gestion des cours de remise à niveau pour la CCRN (Commission des Cours de Remises à Niveau du CRECK, paroisse Saint Pierre de Kong, Yaoundé, Cameroun). Elle est conçue pour fonctionner entièrement hors ligne sur un ordinateur de bureau Windows via Docker Compose, tout en étant accessible en HTTPS sur le réseau local depuis les ordinateurs et téléphones.

## Stack technique

- **Framework** : Next.js (App Router, TypeScript strict)
- **Interface** : Tailwind CSS + shadcn/ui + TanStack Table + Recharts (thème vert CRECK, polices locales sans CDN)
- **Base de données** : PostgreSQL + Prisma ORM
- **Authentification** : Auth.js v5 (identifiant / mot de passe, sessions révocables en base)
- **Validation** : Zod (client et serveur)
- **Exports / Imports** : `exceljs` (Excel) et `pdfmake` (PDF)
- **Proxy HTTPS local** : Caddy (`tls internal`)
- **Tests** : Vitest (logique métier) et Playwright (recette)

## Installation locale (développement)

```powershell
# 1. Copier le fichier d'exemple des variables d'environnement
Copy-Item .env.example .env

# 2. Installer les dépendances
npm install

# 3. Appliquer les migrations et charger les données de test
npx prisma migrate dev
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
npm run build      # Compilation de production (mode standalone)
```

## Structure du projet

- `src/app/` : routes Next.js App Router (pages métier, administration, API)
- `src/components/` : composants d'interface réutilisables (thème CRECK, navigation responsive)
- `src/lib/` : logique partagée (`constants.ts`, `dates.ts`, permissions, sécurité, services métier)
- `prisma/` : schéma de base de données, migrations et script de seed fictif
- `tests/` : tests unitaires Vitest et scénario de recette Playwright
- `docs/` : guides utilisateur, administrateur, déploiement et architecture (ajoutés au fil des étapes)
