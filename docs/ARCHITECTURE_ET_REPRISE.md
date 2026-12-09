# Architecture et reprise technique — Remedia

**Gestion des cours de remise à niveau** · *CCRN · CRECK — réalisé par la COMTI*

---

## 1. Schéma des composants

```text
  [Téléphones & PC du réseau local]
                 │
         HTTPS (443) / HTTP (80 -> 443, sauf /api/certificat)
                 ▼
  ┌──────────────────────────────────────┐
  │  remedia-caddy (Caddy tls internal)  │  ← Seuls ports 80 & 443 exposés
  │  Volume persistant: remedia_caddy_*  │
  └──────────────────┬───────────────────┘
                     │ HTTP interne (port 3000)
                     ▼
  ┌──────────────────────────────────────┐
  │  remedia-app (Next.js standalone)    │  ← Tâches planifiées (crond) :
  │  Auth.js v5 · Zod · Prisma · pdfmake │     • 02h00 pg_dump + rclone Drive
  │  Volume: remedia_backups, rclone     │     • 03h00 purge logs/corbeille
  └──────────────────┬───────────────────┘
                     │ TCP interne (5432)
                     ▼
  ┌──────────────────────────────────────┐
  │  remedia-db (PostgreSQL 17 Alpine)   │  ← Aucun port exposé à l'extérieur
  │  Volume persistant: remedia_pgdata   │
  └──────────────────────────────────────┘
```

---

## 2. Modèle de données résumé (`prisma/schema.prisma`)

- **Sécurité & Audit** : `Utilisateur` (`ADMIN | DELEGUE | UTILISATEUR`), `Session` (révocable instantanément côté serveur), `TentativeConnexion` (verrouillage automatique), `Log` (sans secrets ni données médicales).
- **Pilotage & Système** : `AnneeScolaire` (une seule `EN_COURS` garantie par index partiel SQL), `Parametre`, `Sauvegarde`, `CompteurCode`.
- **Pédagogie** : `Departement` ↔ `Enseignant`, `Matiere` (par année et classe), `CoursPlanifie`, `CreneauHoraire` (heures variables par jour, anti-chevauchement), `Seance` (génération idempotente).
- **Apprenants & Suivi** : `Tuteur`, `Apprenant` (ID structuré `REM-AAAA-XXXX`, matricule unique par année), `HistoriqueApprenant`, `Presence`, `Examen`, `Evaluation`, `Note` (`null` = note manquante distincte de `0`).
- **Corbeille** : `deletedAt`, `deletedBy` et `lotSuppressionId` sur les 12 entités supprimables logiquement.

---

## 3. Guides de maintenance pour la COMTI

### Comment ajouter une nouvelle classe

1. Ajouter la valeur d'énumération dans `prisma/schema.prisma` (`enum Classe`), puis créer une migration (`npx prisma migrate dev --name ajout_classe`).
2. Ajouter le libellé exact dans `CLASSES_LISTE` (et éventuellement `TRONC_COMMUN_PAR_CLASSE` / `SPECIALISATIONS_PAR_TRONC`) dans [src/lib/constants.ts](file:///c:/Users/ndocm/Desktop/Remedia/src/lib/constants.ts).
3. Ajouter la correspondance dans `CLASSE_PRISMA_VERS_NOM` et `CLASSE_NOM_VERS_PRISMA` dans [src/lib/prisma.ts](file:///c:/Users/ndocm/Desktop/Remedia/src/lib/prisma.ts).

### Comment ajouter un nouveau rôle ou modifier une permission

1. Si un nouveau rôle est créé : ajouter l'entrée dans `enum Role` de `prisma/schema.prisma` + migration.
2. Centraliser les droits dans `PERMISSIONS_PAR_ROLE` de [src/lib/permissions.ts](file:///c:/Users/ndocm/Desktop/Remedia/src/lib/permissions.ts).
3. Vérifier l'affichage dans [src/components/layout/app-shell.tsx](file:///c:/Users/ndocm/Desktop/Remedia/src/components/layout/app-shell.tsx) et [src/components/admin/admin-nav.tsx](file:///c:/Users/ndocm/Desktop/Remedia/src/components/admin/admin-nav.tsx).

### Comment ajouter un nouvel onglet ou une nouvelle page

1. **Page d'administration** : créer `src/app/(app)/admin/<nom>/page.tsx` avec `await exigerPermissionServeur("admin:...")` et enregistrer le lien dans `ONGLETS_ADMIN` de `src/components/admin/admin-nav.tsx`.
2. **Page métier** : créer `src/app/(app)/<nom>/page.tsx` avec `await exigerPermissionServeur("metier:lire")` et ajouter l'entrée dans `NAV_METIER` de `src/components/layout/app-shell.tsx`.
3. Toute Server Action mutative doit vérifier `exigerPermissionServeur(...)`, valider les entrées avec Zod et appeler `enregistrerLog(...)`.
