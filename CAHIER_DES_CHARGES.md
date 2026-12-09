# MISSION

Tu es un ingénieur full-stack senior. Réalise de zéro l'application web « Remedia » : un outil de gestion des cours de remise à niveau pour la CCRN (Commission des Cours de Remises à Niveau du CRECK, paroisse Saint Pierre de Kong, Yaoundé, Cameroun). Elle est développée par la COMTI (commission informatique du CRECK).

Avant d'écrire du code, produis un PLAN D'IMPLÉMENTATION (architecture, arborescence, schéma de données, découpage en étapes) et attends ma validation. Pose-moi aussi les questions restantes sous forme de liste numérotée. Ensuite, réalise le projet par étapes, en t'arrêtant à la fin de chaque étape avec un résumé de ce qui marche et de ce qui reste.

# IDENTITÉ DU PROJET

- Nom de l'application : **Remedia**. Sous-titre : « Gestion des cours de remise à niveau ». Signature : « CCRN · CRECK — réalisé par la COMTI ».
- Le dossier du projet et le dépôt GitHub s'appellent `remedia`. Utilise ce nom partout de manière cohérente : nom du package (`remedia`), titre des pages et métadonnées, page de connexion, en-tête et pied des exports PDF et Excel, nom du projet Docker Compose (`remedia`), noms des conteneurs (`remedia-app`, `remedia-db`, `remedia-caddy`), nom de la base PostgreSQL (`remedia`), préfixe des fichiers de sauvegarde (`remedia_AAAA-MM-JJ_HHMM.dump`), titres des README et des guides.
- Le nom de la commission (CCRN) et celui du CRECK restent paramétrables dans l'onglet Paramètres, mais « Remedia » est le nom du produit et ne change pas.

# CONTEXTE MÉTIER

- La CCRN donne des cours de remise à niveau aux élèves des classes d'examen du secondaire général : 3ème, Première, Terminale, toutes séries.
- Classes possibles : 3ème, 3èmeALL, 3èmeESP, PS, PC, PD, PA4, PA4ESP, PA4ALL, TS, TC, TD, TA4, TA4ESP, TA4ALL.
- Les inscriptions évoluent toute l'année. La plupart des apprenants sont mineurs : les données personnelles doivent être limitées et protégées.
- Utilisateurs : uniquement les membres de la CCRN et de la COMTI, jamais les apprenants.
- L'application est hébergée sur un ordinateur de bureau, hors ligne, et accessible depuis les autres ordinateurs ET les téléphones du réseau local, en HTTPS. L'interface doit donc être pleinement responsive (ordinateur, tablette, téléphone).
- Interface 100 % en français (libellés, messages d'erreur, dates au format jj/mm/aaaa, heures en 24 h, fuseau Africa/Douala).
- Identité visuelle : vert du CRECK (vert foncé sobre) sur fond clair, logo dans /public/logo.png (je le fournirai ; prévois un repli typographique « Remedia » si absent).
- Le projet sera repris par les futures commissions COMTI : la simplicité, la documentation et la reproductibilité du déploiement comptent autant que les fonctionnalités.

# STACK IMPOSÉE

- Next.js (dernière version stable, App Router, TypeScript strict), Server Actions / Route Handlers.
- Prisma ORM avec PostgreSQL partout (base hébergée pour le test Vercel, conteneur PostgreSQL pour la version finale), avec migrations.
- Tailwind CSS + shadcn/ui. TanStack Table pour les tableaux. Recharts pour les graphiques.
- Authentification : Auth.js (credentials) ou équivalent maintenu, mots de passe hachés (argon2 ou bcrypt), changement de mot de passe obligatoire à la première connexion.
- Validation des entrées avec Zod côté serveur ET client.
- Exports et imports : exceljs pour Excel, @react-pdf/renderer ou pdfmake pour PDF (accents corrects).
- Reverse proxy HTTPS : Caddy (version finale uniquement).
- Tests : Vitest pour la logique critique (génération des séances, moyennes pondérées, rangs, taux de présence, détection d'anomalies, import) + un scénario Playwright pour le parcours de recette.

# DÉPÔT GIT ET GITHUB

- Initialise le dépôt Git dans le dossier `remedia`, branche principale `main`. Le dépôt GitHub `remedia` sera PRIVÉ : rappelle-le dans le README.
- Fournis un `.gitignore` strict : `.env` et tous les fichiers de secrets, `node_modules`, `.next`, dossiers de sauvegardes (`backups/`), exports générés, certificats et clés de Caddy, configuration `rclone`, volumes Docker, fichiers de base de données locaux.
- INTERDICTION de committer : vraies données d'apprenants ou de tuteurs, mots de passe, jetons, clés, sauvegardes, fichiers d'import réels. Seules les données fictives du seed sont autorisées. Fournis `.env.example` avec des valeurs factices.
- Commits fréquents, petits et clairs, en français, au format « type: description » (par exemple « feat: appel des présences »). Fais un commit à la fin de chaque étape validée et propose un tag de version (par exemple `v0.1-demo-11-dec`, `v0.2-test`, `v1.0`).
- Ajoute un fichier CHANGELOG.md tenu à jour.
- Fournis un workflow GitHub Actions simple (lint, vérification TypeScript, tests Vitest) lancé à chaque push, sans aucun secret réel.

# MODÈLE DE DONNÉES (à traduire en schéma Prisma, avec index et contraintes)

Respecte ces entités et champs ; tu peux ajouter des champs techniques (createdAt, updatedAt) et des tables de liaison nécessaires.

- Utilisateur : id, nom, prénom, identifiant de connexion, mot de passe haché, rôle (ADMIN | DELEGUE | UTILISATEUR), actif, doitChangerMotDePasse, dernière connexion, nombre d'échecs de connexion consécutifs, verrouillé jusqu'à (date).
- Département : id, nom, responsable (référence à un Enseignant).
- Enseignant : id, nom, prénom, téléphone, département.
- Matière (Cours) : id, nom, département, classe (parmi la liste ci-dessus), coefficient. Une ligne par couple (matière, classe).
- Cours planifié : matière-classe + enseignant + créneaux.
- Créneau horaire : cours, jour de la semaine, heure de début, heure de fin, salle (optionnelle). L'heure PEUT changer selon le jour : un cours a plusieurs créneaux, chacun avec ses propres heures. Aucun chevauchement pour un même enseignant ni pour une même classe : contrôle avec message clair.
- Séance : générée à partir des créneaux sur une période choisie, avec date, heures, cours, année scolaire, statut (PLANIFIEE | TENUE | ANNULEE | REPORTEE) et motif d'annulation éventuel. Modifiable individuellement sans casser le créneau récurrent. Génération idempotente.
- Tuteur : id, nom, prénom, lieu de résidence, téléphone. Un tuteur peut avoir plusieurs apprenants.
- Apprenant : id (identifiant pour les cours), nom, prénom, sexe, établissement, date de naissance, classe, matricule scolaire, malade (booléen), détails (obligatoires si malade = vrai), lieu de résidence, tuteur, statut (ACTIF | SUSPENDU | EXCLU), date d'enregistrement.
- Historique de statut / de classe de l'apprenant : pour calculer l'évolution de l'effectif dans le temps.
- Présence : séance, apprenant, statut (PRESENT | ABSENT | ABSENT_JUSTIFIE), motif (obligatoire si ABSENT_JUSTIFIE). Unicité (séance, apprenant).
- Examen : id, nom, date de début, date de fin, année scolaire.
- Évaluation : id, cours (matière-classe), examen.
- Note : id, apprenant, évaluation, valeur sur 20 (décimale autorisée ; l'absence de note est distincte de 0). Unicité (apprenant, évaluation).
- Année scolaire : id, libellé (par exemple « 2026-2027 »), date de début, date de fin, statut (EN_COURS | CLOTUREE). Une seule année EN_COURS à la fois.
- Paramètre : clé, valeur typée (seuil d'admission, jours de cours, classes actives, nom de la commission, durée de conservation des logs et des éléments de la corbeille, nombre de lignes de logs affichées par défaut, nombre de tentatives de connexion avant verrouillage, durée de verrouillage).
- Sauvegarde : id, date et heure, nom du fichier, taille, type (AUTOMATIQUE | MANUELLE), état local (OK | ECHEC), état de synchronisation Drive (EN_ATTENTE | SYNCHRONISEE | ECHEC), message.
- Session : id, utilisateur, date de début, dernière activité, adresse IP, appareil (user agent), révoquée (booléen).
- Tentative de connexion : id, identifiant saisi, date et heure, succès (booléen), adresse IP.
- Corbeille : suppression logique (champ deletedAt et deletedBy) sur apprenants, tuteurs, enseignants, départements, matières, créneaux, séances, présences, examens, évaluations et notes. Les requêtes normales excluent les éléments supprimés.
- Log : id, date, heure, utilisateur, message, api (route ou action serveur appelée).

Les apprenants d'une classe suivent les cours de cette classe : l'appel d'une séance liste automatiquement les apprenants ACTIFS de la classe concernée.

# RÔLES ET PERMISSIONS (appliquées côté serveur, pas seulement dans l'interface)

- UTILISATEUR (membre CCRN) : crée, consulte, modifie et supprime (suppression logique) TOUTES les entités métier (apprenants, tuteurs, enseignants, départements, matières, créneaux, séances, présences, examens, évaluations, notes), fait l'appel, saisit les notes, consulte l'emploi du temps et les statistiques, exporte. AUCUN accès aux onglets d'administration (utilisateurs, logs, sauvegardes, année scolaire, paramètres, sessions, corbeille, anomalies, import, statistiques d'activité, rapports).
- DELEGUE : tout ce que fait l'UTILISATEUR, plus la CONSULTATION EN LECTURE SEULE de : la table des utilisateurs, les logs, l'état des sauvegardes, la corbeille, les anomalies, les statistiques d'activité ; et la génération des rapports périodiques. Il ne peut ni ajouter, ni modifier, ni supprimer un utilisateur, ni restaurer, ni changer un paramètre.
- ADMIN : tous les droits : gestion complète des utilisateurs, logs, sauvegardes (création, téléchargement, restauration), année scolaire, paramètres, sessions et sécurité, corbeille (restauration et suppression définitive), anomalies, import en masse, statistiques d'activité, rapports.
- Centralise la matrice de permissions dans un fichier unique (par exemple lib/permissions.ts) pour pouvoir l'ajuster facilement.

# ONGLETS D'ADMINISTRATION

1. **Logs** (ADMIN, DELEGUE en lecture) : chaque requête qui modifie des données, ainsi que les connexions et déconnexions, est enregistrée avec ID, Date, Heure, Utilisateur, Message (description lisible en français, par exemple « Création de l'apprenant #123 »), API (route ou action appelée). Affichage des 100 ou 200 dernières entrées (sélecteur), de la plus récente à la plus ancienne, avec recherche et filtre par utilisateur et par date. Ne JAMAIS enregistrer de mots de passe, de jetons ni de détails médicaux. Purge automatique selon le paramètre de conservation (par défaut 6 mois).
2. **Utilisateurs** (ADMIN : gestion complète ; DELEGUE : lecture seule) : création, modification, désactivation, suppression, réinitialisation de mot de passe.
3. **Sauvegardes** (ADMIN ; DELEGUE voit seulement l'état de la dernière) : liste (date, taille, type, état local, état de synchronisation Drive), bouton « Sauvegarder maintenant », téléchargement d'une sauvegarde, restauration avec double confirmation (saisie d'un mot de confirmation) et sauvegarde automatique de sécurité avant toute restauration.
4. **Année scolaire** (ADMIN) : définir l'année en cours avec ses dates ; clôturer une année (statistiques et examens figés, consultables en lecture seule) et en ouvrir une nouvelle ; procédure de passage à la nouvelle année permettant de reconduire les apprenants en changeant leur classe ou de les archiver. Un sélecteur d'année filtre le tableau de bord, les séances, les examens et les statistiques. Les années clôturées ne sont plus modifiables, sauf par l'ADMIN avec avertissement.
5. **Paramètres généraux** (ADMIN) : seuil d'admission (défaut 10/20), classes actives, jours de cours, nom de la commission, logo, durées de conservation, sécurité de connexion.
6. **Sessions et sécurité** (ADMIN) : liste des sessions actives, dernière connexion de chaque utilisateur, tentatives échouées, comptes verrouillés avec déverrouillage, déconnexion forcée (révocation de session). Verrouillage automatique après N échecs (paramétrable).
7. **Corbeille** (ADMIN : restaurer ou supprimer définitivement ; DELEGUE : lecture seule) : éléments supprimés avec type, auteur, date ; restauration possible pendant 30 jours (paramétrable), puis purge automatique. La restauration gère les dépendances (par exemple restaurer un apprenant avec ses présences et notes supprimées en même temps).
8. **Anomalies** (ADMIN et DELEGUE, lecture seule) : détection automatique et liste filtrable des problèmes : séances passées sans appel enregistré, apprenants sans tuteur, doublons possibles (même nom et même date de naissance, ou même matricule), évaluations dont toutes les notes ne sont pas saisies, enseignants ou cours sans créneau, apprenants actifs dans une classe sans cours, apprenants malades sans détails. Chaque anomalie renvoie vers la fiche à corriger.
9. **Import en masse** (ADMIN) : import d'apprenants, de tuteurs ou de notes depuis un fichier Excel (modèle téléchargeable), avec aperçu avant validation, rapport d'erreurs ligne par ligne, import transactionnel (tout ou rien, ou option d'ignorer les lignes en erreur) et détection de doublons.
10. **Statistiques d'activité** (ADMIN et DELEGUE) : nombre d'opérations par utilisateur et par jour, saisies de présences en retard (séances sans appel après un délai paramétrable), dernières activités par utilisateur.
11. **Rapports périodiques** (ADMIN et DELEGUE) : génération en un clic d'un bilan mensuel, trimestriel ou personnalisé au format PDF (et Excel) : effectifs, inscriptions, taux de présence global et par classe, séances tenues et annulées, résultats d'examens, au format présentable au bureau du CRECK.

# PAGES MÉTIER

1. Connexion (avec le nom Remedia et le logo), déconnexion, changement de mot de passe.
2. Gestion des entités (liste avec recherche, filtres, tri, pagination, création, modification, suppression logique avec confirmation) : apprenants, tuteurs, enseignants, départements, matières, créneaux, examens, évaluations.
3. Inscription d'un apprenant : formulaire avec création ou sélection du tuteur, validation (matricule unique, détails de maladie requis si malade). Changement de statut et de classe tracé dans l'historique.
4. Génération des séances à partir des créneaux, puis modification ou annulation d'une séance.
5. Appel : page de saisie par séance (liste des apprenants de la classe, trois statuts, motif si absent justifié), enregistrement rapide, utilisable au téléphone, modifiable ensuite.
6. Notes : saisie par évaluation (tableau de saisie rapide), moyennes pondérées par coefficient, relevé par apprenant.
7. **Résultats d'un examen par classe** (affichage ET export) : tableau avec ID, Noms et Prénoms, une colonne par matière de l'examen (note sur 20), Moyenne (pondérée par les coefficients, sur 20, deux décimales), Rang, Décision (« Admis » si la moyenne est supérieure ou égale au seuil d'admission, 10 par défaut, sinon « Refusé »). Gère les ex aequo et les notes manquantes (signale l'apprenant au lieu de calculer une moyenne trompeuse). Tri par rang.
8. **Page « Emploi du temps »** : grille à double entrée. Première ligne = jours de la semaine (lundi à samedi, dimanche si des séances y existent) ; première colonne = classes. Chaque cellule affiche les cours du jour pour la classe (matière, enseignant, heures), triés par heure. Navigation par semaine (précédente, suivante, aujourd'hui), reflétant les modifications ponctuelles de séances ; filtres par classe, enseignant ou département ; vue imprimable. Sur téléphone : défilement horizontal avec première colonne figée.
9. **Tableau de bord** : effectif total (actifs, suspendus, exclus) ; effectifs par classe avec mise en avant prioritaire de 3ème, PS, PA4, TS et TA4 ; évolution de l'effectif au cours de l'année (courbe) ; variation du nombre d'inscriptions par mois (histogramme) ; taux de présence global et par classe (priorité 3ème, PS, PA4, TS, TA4) avec filtre sur la période ; statistiques complémentaires pertinentes (répartition par sexe, par établissement, apprenants les plus absents, séances tenues et annulées, moyennes par classe aux examens). Tout est filtré par année scolaire.
10. Exports (Excel et PDF, aux couleurs du CRECK, avec le nom Remedia en en-tête ou pied de page) : listes de présence (par séance et par période) ; emploi du temps hebdomadaire ; résultats d'une évaluation ; résultats d'un examen par classe (format du point 7).

# RESPONSIVE

Interface pour ordinateur ET téléphone : navigation latérale repliable en menu mobile, tableaux qui deviennent des cartes ou défilent horizontalement, formulaires et boutons adaptés au tactile. Teste les largeurs 360, 768 et 1280 px.

# ACCÈS RÉSEAU LOCAL ET HTTPS (CADDY)

- La version finale est servie en HTTPS par Caddy, placé devant l'application dans docker-compose. Seuls les ports de Caddy (443, et 80 avec redirection vers 443) sont exposés au réseau ; l'application Next.js et PostgreSQL ne sont joignables que sur le réseau interne Docker (aucun port publié pour eux).
- L'ordinateur hôte est hors ligne : pas de certificat public possible. Configure Caddy avec son autorité de certification locale (`tls internal`). L'adresse d'accès (adresse IP fixe du poste ou nom local) est définie par variable d'environnement et injectée dans le Caddyfile ; le certificat doit être valide pour cette adresse.
- Fournis un moyen simple de récupérer le certificat racine de Caddy (par exemple un script ou une commande documentée qui l'exporte du conteneur, et une page ou un fichier à télécharger depuis le réseau local) pour l'installer une fois sur chaque appareil (Windows, macOS, Android, iOS), avec une procédure pas à pas pour chaque système dans le guide de déploiement.
- Active les cookies de session sécurisés (Secure, HttpOnly, SameSite) par défaut en production, avec les en-têtes de sécurité adaptés (HSTS prudent, car l'adresse est locale). Prévois une variable d'environnement pour désactiver l'option « secure » uniquement en développement local sans Caddy.
- Configure l'URL de l'authentification, les origines autorisées et le proxy de confiance (en-têtes X-Forwarded-*) pour que l'application fonctionne correctement derrière Caddy, y compris pour l'adresse IP enregistrée dans les sessions et tentatives de connexion.
- Le certificat et la clé de Caddy sont stockés dans un volume Docker persistant, inclus dans la procédure de sauvegarde de la configuration (hors base de données), afin de ne pas devoir réinstaller le certificat racine sur tous les appareils après une reconstruction.
- La version test sur Vercel est déjà en HTTPS : Caddy n'y est pas utilisé.

# SÉCURITÉ ET DONNÉES

- Collecte limitée aux champs listés. Pas de données hors périmètre.
- Contrôle d'accès vérifié sur chaque action serveur ; protection CSRF, en-têtes de sécurité, limitation et verrouillage des tentatives de connexion.
- Aucun secret dans le code : variables d'environnement, fichier .env.example fourni.
- Aucune dépendance à un service externe au fonctionnement : polices et ressources embarquées localement (pas de CDN). L'application doit tourner entièrement hors ligne.

# DÉPLOIEMENT ET SAUVEGARDE

- Version finale : docker-compose (projet `remedia`) avec trois services (Caddy, application Next.js en mode standalone, PostgreSQL avec volume nommé), redémarrage automatique, healthchecks, migrations Prisma appliquées au démarrage, script de seed pour créer le premier administrateur. Le tout doit se lancer avec une seule commande documentée.
- Version test : déployable sur Vercel avec une base PostgreSQL hébergée (Neon ou Supabase) ; documente les variables d'environnement. Sur Vercel, les sauvegardes locales et la synchronisation Drive sont désactivées proprement (message explicite dans l'onglet Sauvegardes).
- Sauvegarde : tâche planifiée qui fait un pg_dump compressé et daté (préfixe `remedia_`), conserve les N dernières sauvegardes localement, enregistre chaque sauvegarde dans la table Sauvegarde, puis, quand une connexion internet est détectée, les synchronise vers Google Drive avec rclone (configuration documentée). Procédure de restauration testée. On sauvegarde les DONNÉES (base PostgreSQL), pas l'image Docker, qui se reconstruit depuis le code.
- Mise à jour de l'application : procédure simple pour reconstruire l'image et redémarrer sans perdre les données.
- Tâches planifiées (sauvegarde, purge des logs, purge de la corbeille, détection des anomalies) : documente comment elles sont lancées dans Docker.
- Prévois un script de vérification de l'état de l'installation (conteneurs actifs, base joignable, certificat valide et date d'expiration, dernière sauvegarde, espace disque) pour faciliter le dépannage.

# DONNÉES DE TEST

Script de seed générant des données fictives réalistes (noms camerounais fictifs, pas de vraies personnes) : une année scolaire en cours et une année clôturée, départements, enseignants, matières pour plusieurs classes, créneaux avec des heures différentes selon les jours, une centaine d'apprenants répartis sur les classes avec des dates d'inscription étalées sur plusieurs mois, séances sur plusieurs semaines avec présences variées, quelques anomalies volontaires (séance sans appel, doublon, apprenant sans tuteur), éléments dans la corbeille, deux examens avec évaluations et notes, un compte par rôle (ADMIN, DELEGUE, UTILISATEUR), un modèle Excel d'import. Le seed doit pouvoir être relancé et effacer proprement.

# LIVRABLES

- Code source propre, structuré par fonctionnalités, commenté là où la logique est non évidente.
- README technique de Remedia (présentation, installation locale de développement, variables d'environnement, lancement, tests, structure du projet, rappel que le dépôt est privé) avec un renvoi vers les guides ci-dessous.
- **Guide utilisateur** (1 à 2 pages, en français, Markdown) : se connecter, créer un cours, inscrire un apprenant, faire l'appel, saisir des notes, exporter une liste, consulter l'emploi du temps.
- **Guide administrateur** (court, en français, Markdown) : gestion des utilisateurs, sauvegardes et restauration, année scolaire, paramètres, import, corbeille, anomalies, logs.
- **Guide de déploiement** (en français, Markdown, écrit pour un membre de la COMTI qui reprend le projet sans connaître le code ; chaque étape avec la commande exacte et le résultat attendu) :
  1. Prérequis : matériel conseillé, système d'exploitation, installation de Docker et Docker Compose, installation de Git.
  2. Récupération du code (dépôt privé `remedia`, accès GitHub) et configuration du fichier .env (chaque variable expliquée, comment générer les secrets).
  3. Fixer l'adresse IP de l'ordinateur hôte (réservation DHCP sur le routeur ou IP statique) et choix de l'adresse d'accès.
  4. Premier lancement (une seule commande), création du premier administrateur, vérification de l'état.
  5. HTTPS avec Caddy : fonctionnement, récupération du certificat racine, installation pas à pas sur Windows, macOS, Android et iOS, vérification du cadenas, que faire en cas d'avertissement du navigateur, renouvellement et expiration.
  6. Accès depuis les autres ordinateurs et les téléphones du réseau local, pare-feu à ouvrir (ports 80 et 443).
  7. Sauvegardes : fonctionnement du pg_dump planifié, configuration unique de rclone avec Google Drive (étapes détaillées), vérification que la synchronisation marche, test de restauration complet sur une machine vierge.
  8. Mise à jour de l'application sans perte de données, et retour arrière en cas de problème.
  9. Exploitation courante : démarrage automatique après coupure de courant, surveillance (script de vérification), consultation des journaux, nettoyage de l'espace disque.
  10. Dépannage : tableau des problèmes fréquents (application inaccessible, certificat refusé, base qui ne démarre pas, sauvegarde en échec, mot de passe administrateur perdu) avec solution.
  11. Déploiement de la version test sur Vercel avec base hébergée (variables, limites).
  12. **Passation entre commissions** : liste de contrôle (comptes et accès à transmettre, secrets et où ils sont conservés, accès au dépôt Git, accès au Drive de sauvegarde, adresse IP et matériel, calendrier des opérations de fin et de début d'année scolaire), et procédure de rotation des mots de passe et des secrets lors de la passation.
- **Documentation d'architecture et de reprise** (courte) : schéma des composants (Caddy, application, base, sauvegarde), modèle de données, comment ajouter une classe, un rôle ou un onglet.
- CHANGELOG.md, tests automatiques et scénario de recette.

# ORDRE DE PRIORITÉ SI LE TEMPS MANQUE

Niveau 1 (noyau, à livrer en priorité) : connexion et rôles → apprenants et tuteurs → enseignants, départements, matières et créneaux → séances et page Emploi du temps → appel et présences → notes, évaluations, examens et résultats par classe → tableau de bord → exports.
Niveau 2 (administration et déploiement) : logs → paramètres généraux → Docker avec Caddy et HTTPS → sauvegardes → guide de déploiement → année scolaire → corbeille → sessions et sécurité → anomalies → import en masse → statistiques d'activité → rapports périodiques → finitions.

Conçois dès le départ le modèle de données complet (suppression logique, année scolaire, paramètres) pour éviter des migrations lourdes plus tard, même si certains onglets sont développés après.

Étape intermédiaire à viser : une démonstration fonctionnelle pour le vendredi 11 décembre 2026 comprenant connexion, apprenants, cours, créneaux, séances, appel et grille d'emploi du temps, avec les données de test.

# CRITÈRES D'ACCEPTATION (recette)

- Deux utilisateurs peuvent, sans aide, créer un cours, inscrire un apprenant, faire l'appel et exporter la liste.
- Aucune anomalie bloquante, aucune erreur TypeScript ni de lint.
- Les permissions des trois rôles sont respectées côté serveur (un UTILISATEUR ne voit aucun onglet d'administration ; un DELEGUE consulte sans modifier ; seul l'ADMIN restaure, paramètre et importe).
- Les séances générées respectent les heures propres à chaque jour ; aucun doublon, aucun chevauchement.
- Les résultats d'examen par classe donnent moyenne pondérée, rang et décision corrects, vérifiés par un test.
- Une suppression est récupérable depuis la corbeille ; la clôture d'une année fige ses données.
- Le verrouillage de compte et la déconnexion forcée fonctionnent.
- Les anomalies injectées par le seed sont détectées.
- L'import Excel signale correctement les lignes en erreur.
- L'application est utilisable sur téléphone depuis le réseau local.
- L'application est accessible en HTTPS via Caddy, avec le cadenas affiché une fois le certificat racine installé ; les ports de l'application et de PostgreSQL ne sont pas exposés sur le réseau.
- L'application démarre et fonctionne sans connexion internet via docker compose, et redémarre seule après une coupure de courant.
- Une sauvegarde peut être créée puis restaurée avec succès.
- Le guide de déploiement a été suivi de bout en bout sur une machine vierge sans étape manquante.
- Le nom « Remedia » apparaît de façon cohérente (pages, exports, Docker, guides) ; aucun secret ni donnée réelle n'est présent dans le dépôt.

# CONSIGNES DE TRAVAIL

- Commence par le plan d'implémentation et la liste de questions avant de coder.
- Fais des choix simples et maintenables plutôt que sophistiqués ; signale tout choix qui s'écarte de ce cahier des charges.
- À chaque étape terminée, indique comment lancer et tester ce qui a été fait, puis fais le commit correspondant.
- Rédige les guides au fur et à mesure du développement, pas à la fin, pour qu'ils reflètent la réalité du code.