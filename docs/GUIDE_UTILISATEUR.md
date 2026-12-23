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
3. **Matières** : définissez chaque couple `(Matière, Classe, Spécialité ou Tronc commun)` avec son **coefficient** (ex. *Mathématiques — 3ème (Tronc commun), coeff. 4*).
4. **Cours & Créneaux** :
   - Cliquez sur **Nouveau cours** pour associer une matière-classe à un enseignant.
   - Sur la ligne du cours, cliquez sur **+ Créneau** pour ajouter un ou plusieurs jours/horaires : du **lundi au vendredi** (sauf mercredi), le créneau est fixé à **16h00 – 18h00** ; les **mercredi, samedi et dimanche** sont librement modifiables, avec une salle optionnelle.
   - Remedia bloque automatiquement tout chevauchement pour un **même enseignant**, une **même salle** ou des **classes partageant des élèves** (par exemple *3ème* Tronc commun et *3ème ALL*, *PS* et *PC*, *TS* et *TD*).

---

## 3. Gérer les tuteurs et inscrire un apprenant (`/tuteurs`, `/apprenants`)

1. **Tuteurs (`/tuteurs`)** : consultez ou ajoutez les parents et responsables légaux (un même tuteur peut suivre plusieurs apprenants).
2. **Inscrire un apprenant (`/apprenants`)** :
   - Cliquez sur **Inscrire un apprenant**.
   - Remedia génère automatiquement un identifiant structuré basé sur la 2ᵉ année de l'année scolaire active (ex. `REM-2027-0104` pour `2026-2027`).
   - Choisissez la **classe socle** (`3ème`, `PA4`, `PS`, `TA4`, `TS`) et sa **spécialité** (`ALL`/`ESP`, `C`/`D`, ou saisissez une nouvelle spécialité telle que `Chinoise`, `Italienne`, `SES`, `Technique`).
   - Le **matricule scolaire** est facultatif le jour de l'inscription et peut être ajouté ou complété plus tard (il reste unique lorsqu'il est saisi).
   - Si vous cochez une condition médicale, les **détails médicaux** sont obligatoires (ils restent confidentiels et ne sont jamais écrits dans les logs).
   - Vous pouvez choisir un **tuteur existant** ou en créer un **nouveau directement dans le formulaire**.
3. **Historique de classe et de statut** : ouvrez la fiche d'un apprenant (`/apprenants/[id]`, icône œil ou clic sur son ID) pour consulter son historique chronologique complet, son bilan de présence et son relevé de notes. Lors d'un changement de classe, spécialité ou de statut (`ACTIF`, `SUSPENDU`, `EXCLU`), un motif peut être précisé.

---

## 4. Consulter et exporter l'emploi du temps (`/emploi-du-temps`)

- L'emploi du temps type est **fixe pour toutes les semaines** de l'année scolaire, construit automatiquement à partir des créneaux configurés dans `/cours`.
- La grille à double entrée affiche les **classes et spécialités** en lignes et les **jours de la semaine** en colonnes (lundi à samedi, dimanche uniquement si une séance y est programmée).
- Les cours de **Tronc commun** (ex. *3ème* pour *3ème ALL* / *3ème ESP*, *PS* pour *PC* / *PD*, *TS* pour *TC* / *TD*) apparaissent automatiquement sur les lignes des filières correspondantes.
- Filtrez par **Classe**, **Spécialité**, **Enseignant** ou **Département**, puis cliquez sur **Aperçu & PDF** ou **Aperçu & Excel** pour prévisualiser la grille avant de télécharger.
- Sur téléphone, faites défiler horizontalement : la colonne des classes reste figée.

---

## 5. Suivre les séances et faire l'appel (`/seances`, `/appel/[seanceId]`)

1. Dans **Séances & Appel**, les séances de la semaine affichée sont **créées automatiquement** par Remedia à partir des créneaux de l'emploi du temps. Naviguez entre les semaines via **Semaine précédente**, **Aujourd'hui** et **Semaine suivante**, et filtrez par **Classe**, **Spécialité** et **Statut**.
2. Pour **reporter** ou **modifier** une séance (date, horaires, salle), cliquez sur l'icône crayon ; Remedia bloque tout conflit d'enseignant, de classe ou de salle. Pour **annuler** une séance, choisissez le statut **Annulée** et saisissez le motif obligatoire.
3. Cliquez sur **Appel** (ou directement sur un cours dans l'emploi du temps) pour ouvrir la feuille d'appel :
   - Pour imprimer la liste d'appel papier en salle (`ID`, `Noms et Prénoms`, `Classe`, `Case à cocher`), cliquez sur **Fiche d'appel (PDF)**.
   - Tous les apprenants **ACTIF**s concernés (y compris les spécialisations d'un tronc commun) sont listés automatiquement, avec une barre de recherche par ID, nom, prénom ou classe.
   - Marquez chaque élève **Présent**, **Absent** ou **Justifié** (avec motif obligatoire), ou utilisez **Tous présents**, puis cliquez sur **Enregistrer l'appel**.

---

## 6. Saisir les notes, consulter les résultats et exporter (`/examens`)

1. **Examens & Évaluations** : créez un examen (ex. *Séquence 2*), puis ajoutez les évaluations par cours (matière-classe).
2. **Saisie des notes** : cliquez sur **Saisir les notes** sur une évaluation. Vous pouvez trier la liste par **ID** ou par **Nom** (croissant / décroissant) sans perdre les notes en cours de saisie. Saisissez une note sur 20 (décimales autorisées). Laissez la case vide si la note est manquante (une case vide est distincte de `0`).
3. **Résultats d'un examen par classe** : cliquez sur **Résultats par classe** puis choisissez la classe. Remedia affiche les notes par matière (y compris le tronc commun), la moyenne pondérée par coefficients, le rang (ex aequo gérés : 1, 1, 3…) et la décision (**Admis** / **Refusé** selon le seuil configuré). Les apprenants ayant au moins une note manquante apparaissent en haut du tableau avec la mention **Incomplet**.
4. **Relevé individuel** : ouvrez la fiche d'un apprenant (`/apprenants/[id]`) pour consulter sa synthèse de présence et son relevé de notes par examen.
5. **Exports PDF et Excel** :
   - **Apprenants & Tuteurs** : boutons **Exporter PDF** et **Exporter Excel** avec aperçu préalable sur `/apprenants` et `/tuteurs`.
   - **Listes de présence** : par séance depuis la feuille d'appel (liste d'appel en salle).
   - **Emploi du temps hebdomadaire** : boutons **PDF** et **Excel** avec aperçu préalable sur `/emploi-du-temps`.
   - **Évaluation & Résultats d'examen par classe** : boutons **Export PDF** et **Export Excel** avec aperçu préalable en haut de chaque vue, ainsi que **Fiches de report (PDF)** à côté de **Résultats par classe** sur chaque examen (génère une fiche par évaluation avec enseignant, matière, classe, coefficient, session et tableau anonymisé des **ID des élèves par ordre croissant** avec cases **Note / 20**).

---

## 7. Gérer et imprimer les badges d'accès (`/apprenants/badges`)

Dans le menu **Apprenants**, cliquez sur **Gérer les badges** :

1. **Filtrer, trier et choisir les couleurs par niveau** :
   - Par défaut, seuls les apprenants **ACTIF**s **sans badge** (`aBadge = false`) sont affichés, triés par **Nom ↑, Prénom ↑**.
   - Filtrez par **Niveau** (`3ème`, `Première`, `Terminale`), **Classe** (`3ème`, `PS`, `PA4`, `TS`, `TA4`), **Spécialité**, **Statut du badge**, **Statut élève** (pour inclure suspendus/exclus) ou recherchez par nom/matricule.
   - Choisissez directement les couleurs de la pastille **CLASSE :** par niveau (par défaut : **Jaune** pour `3ème`, **Rouge** pour `Première` / `PS`–`PA4`, **Bleu** pour `Terminale` / `TS`–`TA4`) et cliquez sur **Enregistrer les couleurs** pour les conserver.
   - Cliquez sur les en-têtes de colonne (**Classe** suit l'ordre logique `3ème → PS → PA4 → TS → TA4`, **Nom**, **Prénom**, **Niveau**, **Spécialité**, **Matricule**, **Établissement**, **Enregistrement**) ou utilisez **+ Critère** pour un tri multi-critères (ex. *Classe ↑, Nom ↑*).
2. **Sélectionner et prévisualiser** :
   - Cochez des apprenants un par un ou cliquez sur **Tout sélectionner** (porte sur **tous les résultats filtrés**, pas seulement la page affichée).
   - La barre de synthèse indique en permanence le nombre d'élèves, le nombre de **feuilles A4** nécessaires (4 badges par feuille, sans saut de page entre classes) et le tri actif. Un avertissement s'affiche si un élève sélectionné possède déjà son badge (réimpression).
   - Cliquez sur **Aperçu** pour vérifier la mise en page A4 (Recto et Verso symétrique, zoom, navigation feuille par feuille) ou sur l'icône œil d'une ligne pour inspecter un badge isolé.
3. **Imprimer en Recto et verso** :
   - Cliquez sur **Exporter en PDF (Recto et verso)**. Si certains élèves ont des données manquantes (matricule, contact parent ou établissement), choisissez **Corriger d'abord** ou **Continuer quand même** (les champs manquants s'impriment avec des pointillés à compléter à la main).
   - Dans les réglages de votre imprimante, sélectionnez **Impression recto-verso** avec **retournement sur le bord long** (en impression manuelle, retournez la pile sur le grand côté gauche/droite sans la faire pivoter tête-bêche).
   - Découpez le long des repères gris extérieurs sans entamer le contenu du badge.
4. **Marquer comme badge produit / Réimprimer** :
   - L'export PDF ne modifie jamais automatiquement le statut d'un élève (une impression peut échouer).
   - Une fois l'impression vérifiée, cliquez sur **Marquer produit** (ou utilisez l'interrupteur en ligne **A son badge**) : les élèves marqués quittent la liste par défaut.
   - Pour réimprimer un badge perdu, affichez **Badge produit uniquement** ou **Tous**, utilisez **Retirer statut badge** si besoin, puis relancez l'export.
