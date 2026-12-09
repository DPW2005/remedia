# Guide utilisateur — Remedia

**Gestion des cours de remise à niveau** · *CCRN · CRECK — réalisé par la COMTI*

---

## 1. Se connecter et sécuriser son compte

1. Ouvrez **Remedia** dans votre navigateur (ordinateur ou téléphone).
2. Saisissez votre **identifiant** et votre **mot de passe**, puis cliquez sur **Se connecter**.
3. Lors de votre première connexion (ou après une réinitialisation par l'administrateur), Remedia vous invite obligatoirement à choisir un nouveau mot de passe (au moins 8 caractères avec majuscule, minuscule et chiffre).
4. En cas de 5 tentatives erronées consécutives, le compte est temporairement verrouillé pendant 15 minutes par sécurité.

> Dans la barre supérieure, le sélecteur **Année** permet de basculer entre l'année scolaire en cours et les années précédentes clôturées (consultables en lecture seule).

---

## 2. Gérer les départements, enseignants, matières et créneaux (`/cours`)

Dans le menu latéral, ouvrez **Cours & Créneaux** (4 onglets) :

1. **Départements** : créez les disciplines (ex. *Mathématiques*, *Physique-Chimie*) et désignez éventuellement un enseignant responsable.
2. **Enseignants** : enregistrez les enseignants avec leur téléphone et leur département.
3. **Matières** : définissez chaque couple `(Matière, Classe)` avec son **coefficient** (ex. *Mathématiques — 3ème, coeff. 4*).
4. **Cours & Créneaux** :
   - Cliquez sur **Nouveau cours** pour associer une matière-classe à un enseignant.
   - Sur la ligne du cours, cliquez sur **+ Créneau** pour ajouter un ou plusieurs jours/horaires (les heures peuvent varier d'un jour à l'autre, avec une salle optionnelle).
   - Remedia bloque automatiquement tout chevauchement pour un **même enseignant**, une **même salle** ou des **classes partageant des élèves** (par exemple *3ème* et *3èmeALL*, *PS* et *PC*, *TS* et *TD*).

---

## 3. Gérer les tuteurs et inscrire un apprenant (`/tuteurs`, `/apprenants`)

1. **Tuteurs (`/tuteurs`)** : consultez ou ajoutez les parents et responsables légaux (un même tuteur peut suivre plusieurs apprenants).
2. **Inscrire un apprenant (`/apprenants`)** :
   - Cliquez sur **Inscrire un apprenant**.
   - Remedia génère automatiquement un identifiant structuré (ex. `REM-2026-0104`).
   - Le **matricule scolaire** est facultatif le jour de l'inscription et peut être ajouté ou complété plus tard (il reste unique lorsqu'il est saisi).
   - Si vous cochez une condition médicale, les **détails médicaux** sont obligatoires (ils restent confidentiels et ne sont jamais écrits dans les logs).
   - Vous pouvez choisir un **tuteur existant** ou en créer un **nouveau directement dans le formulaire**.
3. **Historique de classe et de statut** : ouvrez la fiche d'un apprenant (icône œil ou clic sur son ID) pour consulter son historique chronologique complet. Lors d'un changement de classe ou de statut (`ACTIF`, `SUSPENDU`, `EXCLU`), un motif peut être précisé.

---

## 4. Consulter et imprimer l'emploi du temps (`/emploi-du-temps`)

- La grille à double entrée affiche les **classes** en lignes et les **jours de la semaine** en colonnes (lundi à samedi, dimanche uniquement si une séance y est programmée).
- Les cours de tronc commun (ex. *3ème* pour *3èmeALL* / *3èmeESP*, *PS* pour *PC* / *PD*, *TS* pour *TC* / *TD*) apparaissent automatiquement sur les lignes des filières correspondantes.
- Utilisez les boutons **Précédente**, **Aujourd'hui** et **Suivante** pour changer de semaine, filtrez par classe/enseignant/département, ou cliquez sur **Imprimer** pour obtenir une vue imprimable.
- Sur téléphone, faites défiler horizontalement : la colonne des classes reste figée.

---

## 5. Générer les séances et faire l'appel (`/seances`, `/appel/[seanceId]`)

1. Dans **Séances & Appel**, cliquez sur **Générer des séances**, choisissez la période et éventuellement un cours précis. Relancer la génération sur la même période ne crée jamais de doublon.
2. Pour reporter ou modifier une séance (date, horaires, salle), cliquez sur l'icône crayon ; Remedia bloque tout conflit d'enseignant, de classe ou de salle. Pour annuler une séance, choisissez le statut **Annulée** et saisissez le motif obligatoire.
3. Cliquez sur **Appel** (ou directement sur un cours dans l'emploi du temps) pour ouvrir la feuille d'appel :
   - Tous les apprenants **ACTIF**s concernés (y compris les spécialisations d'un tronc commun) sont listés automatiquement.
   - Marquez chaque élève **Présent**, **Absent** ou **Justifié** (avec motif obligatoire), ou utilisez **Tous présents**, puis cliquez sur **Enregistrer l'appel**.

*(Les sections Notes, Examens et Exports sont ajoutées à l'étape suivante.)*
