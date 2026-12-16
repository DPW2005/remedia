# Guide administrateur — Remedia

**Gestion des cours de remise à niveau** · *CCRN · CRECK — réalisé par la COMTI*

---

## 1. Gestion des utilisateurs (`/admin/utilisateurs`)

- **ADMIN** : crée, modifie, désactive, supprime les comptes et réinitialise les mots de passe (avec obligation de changement à la connexion suivante et révocation immédiate des sessions actives).
- **DELEGUE** : consulte la liste des comptes en lecture seule.
- **UTILISATEUR** : n'a aucun accès aux onglets d'administration.
- Remedia empêche la suppression ou la désactivation du dernier administrateur actif.

## 2. Journaux d'activité — Logs (`/admin/logs`)

- Chaque connexion, déconnexion et opération modifiant des données est enregistrée (ID, date, heure, utilisateur, message en français, route/action appelée).
- Les mots de passe, jetons et détails médicaux ne sont **jamais** enregistrés.
- Filtrez par utilisateur, mot-clé, période et choisissez d'afficher les **100** ou **200** dernières entrées.
- Le bouton **Purger les logs** supprime les journaux dépassant la durée de conservation configurée (180 jours par défaut).

## 3. Sessions et sécurité (`/admin/sessions`)

- Visualisez toutes les sessions actives (appareil, adresse IP, début, dernière activité).
- Cliquez sur **Révoquer** pour déconnecter immédiatement un appareil (effet à sa prochaine requête).
- Débloquez manuellement les comptes verrouillés après trop d'échecs de connexion et consultez les tentatives échouées récentes.

## 4. Paramètres généraux & réglages des badges (`/admin/parametres`)

- Définissez le **seuil d'admission** aux examens (10/20 par défaut), les **jours de cours**, le nom de la commission, les durées de conservation (logs et corbeille), le délai d'inactivité des sessions, les paramètres Google Drive, les seuils de verrouillage et le **logo** (`/public/logo.png`).
- **Badges d'accès (Recto / Verso A4, réservé ADMIN)** :
  - **Dimensions du badge** (défaut format B7 : `88 × 125 mm`) et **écart entre badges** (`12 mm` par défaut). Remedia vérifie automatiquement qu'une marge minimale de **10 mm** reste autour de la grille 2×2 sur A4 portrait (`210 × 297 mm`).
  - **Libellé de signature** (défaut : `Le Responsable CCRN`), **mention d'année forcée** (vide = année scolaire en cours), **numéros de contact** du pied de page et **texte du règlement intérieur (verso)** avec bouton de restauration du texte initial.

## 5. Année scolaire & passage de fin d'année (`/admin/annee-scolaire`)

- Ouvrez une nouvelle année scolaire (en clôturant automatiquement l'année précédente si besoin) ; une seule année peut être **En cours** à la fois.
- Une année **Clôturée** est figée en lecture seule pour les utilisateurs et délégués.
- La procédure de **Passage** permet de reconduire les matières, cours et créneaux, et de reconduire individuellement les apprenants actifs en choisissant leur nouvelle classe (les autres sont archivés).

## 6. Corbeille (`/admin/corbeille`)

- Retrouvez tous les éléments supprimés logiquement avec leur auteur, date et délai restant avant purge (30 jours par défaut).
- **Restaurer** remet l'élément et ses dépendances supprimées dans le même lot (ex. un apprenant avec ses présences et notes).
- Seul l'**ADMIN** peut restaurer, supprimer définitivement ou lancer la purge des éléments expirés (le **DELEGUE** consulte en lecture seule).

## 7. Anomalies (`/admin/anomalies`)

- Détection automatique filtrable des incohérences : séances passées sans appel, absences justifiées sans motif, apprenants sans tuteur ou sans spécialité, **apprenants actifs sans badge** et **données manquantes pour le badge** (informations), doublons possibles, évaluations incomplètes ou sans apprenant, enseignants/matières/cours sans créneau, conflits d'horaires, classes actives sans cours, apprenants malades sans détails.
- Chaque ligne propose un lien **Corriger** vers la fiche ou la page concernée.

## 8. Import en masse Excel (`/admin/import`)

- Téléchargez le modèle Excel (3 feuilles : `Apprenants`, `Tuteurs`, `Notes`).
- Chargez votre fichier et cliquez sur **Analyser et prévisualiser** pour consulter le rapport ligne par ligne et les doublons détectés.
- Choisissez le mode **Transactionnel strict (tout ou rien)** ou **Importer uniquement les lignes valides**, puis validez.

## 9. Statistiques d'activité (`/admin/activite`)

- Consultez le volume d'opérations par jour et par utilisateur sur 30 jours, la dernière activité de chaque compte et les séances sans appel dépassant le délai paramétré (`delai_retard_appel_heures`).

## 10. Rapports périodiques (`/admin/rapports`)

- Générez en un clic un bilan **mensuel**, **trimestriel**, **annuel** ou **personnalisé** aux formats **PDF** et **Excel** pour présentation au bureau du CRECK.

## 11. Sauvegardes et restauration (`/admin/sauvegardes`)

- **ADMIN** : consulte l'historique des sauvegardes (date, taille, type `AUTOMATIQUE` ou `MANUELLE`, état local, état synchronisation Drive), déclenche **Sauvegarder maintenant**, télécharge un fichier `.dump` ou lance une **restauration** avec double confirmation (saisie du mot `RESTAURER`). Une sauvegarde automatique de sécurité est toujours créée avant toute restauration.
- **DELEGUE** : consulte uniquement l'état de la dernière sauvegarde.
- Sur l'environnement de test **Vercel**, les sauvegardes locales et Drive sont désactivées proprement (message explicite affiché).
