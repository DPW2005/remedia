-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'DELEGUE', 'UTILISATEUR');

-- CreateEnum
CREATE TYPE "Classe" AS ENUM ('TROISIEME', 'TROISIEME_ALL', 'TROISIEME_ESP', 'PS', 'PC', 'PD', 'PA4', 'PA4_ESP', 'PA4_ALL', 'TS', 'TC', 'TD', 'TA4', 'TA4_ESP', 'TA4_ALL');

-- CreateEnum
CREATE TYPE "Sexe" AS ENUM ('M', 'F');

-- CreateEnum
CREATE TYPE "StatutApprenant" AS ENUM ('ACTIF', 'SUSPENDU', 'EXCLU');

-- CreateEnum
CREATE TYPE "StatutSeance" AS ENUM ('PLANIFIEE', 'TENUE', 'ANNULEE', 'REPORTEE');

-- CreateEnum
CREATE TYPE "StatutPresence" AS ENUM ('PRESENT', 'ABSENT', 'ABSENT_JUSTIFIE');

-- CreateEnum
CREATE TYPE "StatutAnneeScolaire" AS ENUM ('EN_COURS', 'CLOTUREE');

-- CreateEnum
CREATE TYPE "TypeParametre" AS ENUM ('STRING', 'NUMBER', 'BOOLEAN', 'JSON');

-- CreateEnum
CREATE TYPE "TypeSauvegarde" AS ENUM ('AUTOMATIQUE', 'MANUELLE');

-- CreateEnum
CREATE TYPE "EtatSauvegardeLocal" AS ENUM ('OK', 'ECHEC');

-- CreateEnum
CREATE TYPE "EtatSyncDrive" AS ENUM ('EN_ATTENTE', 'SYNCHRONISEE', 'ECHEC');

-- CreateTable
CREATE TABLE "Utilisateur" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "identifiant" TEXT NOT NULL,
    "motDePasseHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'UTILISATEUR',
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "doitChangerMotDePasse" BOOLEAN NOT NULL DEFAULT true,
    "derniereConnexion" TIMESTAMP(3),
    "echecsConsecutifs" INTEGER NOT NULL DEFAULT 0,
    "verrouilleJusqua" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "dateDebut" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "derniereActivite" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adresseIp" TEXT,
    "userAgent" TEXT,
    "revoquee" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TentativeConnexion" (
    "id" TEXT NOT NULL,
    "identifiantSaisi" TEXT NOT NULL,
    "dateHeure" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "succes" BOOLEAN NOT NULL,
    "adresseIp" TEXT,

    CONSTRAINT "TentativeConnexion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Log" (
    "id" TEXT NOT NULL,
    "dateHeure" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "utilisateurId" TEXT,
    "message" TEXT NOT NULL,
    "api" TEXT NOT NULL,

    CONSTRAINT "Log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnneeScolaire" (
    "id" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "dateDebut" DATE NOT NULL,
    "dateFin" DATE NOT NULL,
    "statut" "StatutAnneeScolaire" NOT NULL DEFAULT 'EN_COURS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnneeScolaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Parametre" (
    "cle" TEXT NOT NULL,
    "valeur" TEXT NOT NULL,
    "type" "TypeParametre" NOT NULL DEFAULT 'STRING',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Parametre_pkey" PRIMARY KEY ("cle")
);

-- CreateTable
CREATE TABLE "CompteurCode" (
    "cle" TEXT NOT NULL,
    "valeur" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompteurCode_pkey" PRIMARY KEY ("cle")
);

-- CreateTable
CREATE TABLE "Departement" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "responsableId" TEXT,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Departement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Enseignant" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "departementId" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Enseignant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Matiere" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "departementId" TEXT NOT NULL,
    "classe" "Classe" NOT NULL,
    "coefficient" DECIMAL(4,2) NOT NULL,
    "anneeScolaireId" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Matiere_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoursPlanifie" (
    "id" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,
    "anneeScolaireId" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CoursPlanifie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreneauHoraire" (
    "id" TEXT NOT NULL,
    "coursPlanifieId" TEXT NOT NULL,
    "jourSemaine" INTEGER NOT NULL,
    "heureDebut" TEXT NOT NULL,
    "heureFin" TEXT NOT NULL,
    "salle" TEXT,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreneauHoraire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Seance" (
    "id" TEXT NOT NULL,
    "coursPlanifieId" TEXT NOT NULL,
    "creneauSourceId" TEXT,
    "anneeScolaireId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "heureDebut" TEXT NOT NULL,
    "heureFin" TEXT NOT NULL,
    "salle" TEXT,
    "statut" "StatutSeance" NOT NULL DEFAULT 'PLANIFIEE',
    "motifAnnulation" TEXT,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Seance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tuteur" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "lieuResidence" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tuteur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Apprenant" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "sexe" "Sexe" NOT NULL,
    "etablissement" TEXT NOT NULL,
    "dateNaissance" DATE NOT NULL,
    "classe" "Classe" NOT NULL,
    "matriculeScolaire" TEXT,
    "malade" BOOLEAN NOT NULL DEFAULT false,
    "detailsMaladie" TEXT,
    "lieuResidence" TEXT NOT NULL,
    "tuteurId" TEXT,
    "statut" "StatutApprenant" NOT NULL DEFAULT 'ACTIF',
    "dateEnregistrement" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anneeScolaireId" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Apprenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoriqueApprenant" (
    "id" TEXT NOT NULL,
    "apprenantId" TEXT NOT NULL,
    "anneeScolaireId" TEXT NOT NULL,
    "classe" "Classe" NOT NULL,
    "statut" "StatutApprenant" NOT NULL,
    "dateEffet" DATE NOT NULL,
    "motif" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HistoriqueApprenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Presence" (
    "id" TEXT NOT NULL,
    "seanceId" TEXT NOT NULL,
    "apprenantId" TEXT NOT NULL,
    "statut" "StatutPresence" NOT NULL,
    "motif" TEXT,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Presence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Examen" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "dateDebut" DATE NOT NULL,
    "dateFin" DATE NOT NULL,
    "anneeScolaireId" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Examen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evaluation" (
    "id" TEXT NOT NULL,
    "examenId" TEXT NOT NULL,
    "coursPlanifieId" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Evaluation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Note" (
    "id" TEXT NOT NULL,
    "evaluationId" TEXT NOT NULL,
    "apprenantId" TEXT NOT NULL,
    "valeur" DECIMAL(5,2),
    "deletedAt" TIMESTAMP(3),
    "deletedBy" TEXT,
    "lotSuppressionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sauvegarde" (
    "id" TEXT NOT NULL,
    "dateHeure" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nomFichier" TEXT NOT NULL,
    "tailleOctets" BIGINT NOT NULL DEFAULT 0,
    "type" "TypeSauvegarde" NOT NULL,
    "etatLocal" "EtatSauvegardeLocal" NOT NULL,
    "etatDrive" "EtatSyncDrive" NOT NULL DEFAULT 'EN_ATTENTE',
    "message" TEXT,

    CONSTRAINT "Sauvegarde_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_identifiant_key" ON "Utilisateur"("identifiant");

-- CreateIndex
CREATE INDEX "Utilisateur_role_actif_idx" ON "Utilisateur"("role", "actif");

-- CreateIndex
CREATE INDEX "Session_utilisateurId_revoquee_idx" ON "Session"("utilisateurId", "revoquee");

-- CreateIndex
CREATE INDEX "Session_derniereActivite_idx" ON "Session"("derniereActivite");

-- CreateIndex
CREATE INDEX "TentativeConnexion_identifiantSaisi_dateHeure_idx" ON "TentativeConnexion"("identifiantSaisi", "dateHeure");

-- CreateIndex
CREATE INDEX "TentativeConnexion_dateHeure_idx" ON "TentativeConnexion"("dateHeure");

-- CreateIndex
CREATE INDEX "Log_dateHeure_idx" ON "Log"("dateHeure");

-- CreateIndex
CREATE INDEX "Log_utilisateurId_dateHeure_idx" ON "Log"("utilisateurId", "dateHeure");

-- CreateIndex
CREATE UNIQUE INDEX "AnneeScolaire_libelle_key" ON "AnneeScolaire"("libelle");

-- CreateIndex
CREATE INDEX "AnneeScolaire_statut_idx" ON "AnneeScolaire"("statut");

-- CreateIndex
CREATE INDEX "Departement_deletedAt_idx" ON "Departement"("deletedAt");

-- CreateIndex
CREATE INDEX "Departement_nom_idx" ON "Departement"("nom");

-- CreateIndex
CREATE INDEX "Enseignant_departementId_deletedAt_idx" ON "Enseignant"("departementId", "deletedAt");

-- CreateIndex
CREATE INDEX "Enseignant_nom_prenom_idx" ON "Enseignant"("nom", "prenom");

-- CreateIndex
CREATE INDEX "Matiere_anneeScolaireId_classe_deletedAt_idx" ON "Matiere"("anneeScolaireId", "classe", "deletedAt");

-- CreateIndex
CREATE INDEX "Matiere_departementId_deletedAt_idx" ON "Matiere"("departementId", "deletedAt");

-- CreateIndex
CREATE INDEX "CoursPlanifie_anneeScolaireId_deletedAt_idx" ON "CoursPlanifie"("anneeScolaireId", "deletedAt");

-- CreateIndex
CREATE INDEX "CoursPlanifie_enseignantId_deletedAt_idx" ON "CoursPlanifie"("enseignantId", "deletedAt");

-- CreateIndex
CREATE INDEX "CoursPlanifie_matiereId_deletedAt_idx" ON "CoursPlanifie"("matiereId", "deletedAt");

-- CreateIndex
CREATE INDEX "CreneauHoraire_coursPlanifieId_jourSemaine_deletedAt_idx" ON "CreneauHoraire"("coursPlanifieId", "jourSemaine", "deletedAt");

-- CreateIndex
CREATE INDEX "CreneauHoraire_jourSemaine_deletedAt_idx" ON "CreneauHoraire"("jourSemaine", "deletedAt");

-- CreateIndex
CREATE INDEX "Seance_anneeScolaireId_date_deletedAt_idx" ON "Seance"("anneeScolaireId", "date", "deletedAt");

-- CreateIndex
CREATE INDEX "Seance_coursPlanifieId_date_deletedAt_idx" ON "Seance"("coursPlanifieId", "date", "deletedAt");

-- CreateIndex
CREATE INDEX "Seance_statut_date_idx" ON "Seance"("statut", "date");

-- CreateIndex
CREATE INDEX "Tuteur_deletedAt_idx" ON "Tuteur"("deletedAt");

-- CreateIndex
CREATE INDEX "Tuteur_nom_prenom_idx" ON "Tuteur"("nom", "prenom");

-- CreateIndex
CREATE INDEX "Apprenant_anneeScolaireId_classe_statut_deletedAt_idx" ON "Apprenant"("anneeScolaireId", "classe", "statut", "deletedAt");

-- CreateIndex
CREATE INDEX "Apprenant_tuteurId_deletedAt_idx" ON "Apprenant"("tuteurId", "deletedAt");

-- CreateIndex
CREATE INDEX "Apprenant_nom_prenom_dateNaissance_idx" ON "Apprenant"("nom", "prenom", "dateNaissance");

-- CreateIndex
CREATE INDEX "HistoriqueApprenant_apprenantId_dateEffet_idx" ON "HistoriqueApprenant"("apprenantId", "dateEffet");

-- CreateIndex
CREATE INDEX "HistoriqueApprenant_anneeScolaireId_dateEffet_idx" ON "HistoriqueApprenant"("anneeScolaireId", "dateEffet");

-- CreateIndex
CREATE INDEX "Presence_apprenantId_deletedAt_idx" ON "Presence"("apprenantId", "deletedAt");

-- CreateIndex
CREATE INDEX "Presence_seanceId_deletedAt_idx" ON "Presence"("seanceId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Presence_seanceId_apprenantId_key" ON "Presence"("seanceId", "apprenantId");

-- CreateIndex
CREATE INDEX "Examen_anneeScolaireId_deletedAt_idx" ON "Examen"("anneeScolaireId", "deletedAt");

-- CreateIndex
CREATE INDEX "Evaluation_examenId_deletedAt_idx" ON "Evaluation"("examenId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Evaluation_examenId_coursPlanifieId_key" ON "Evaluation"("examenId", "coursPlanifieId");

-- CreateIndex
CREATE INDEX "Note_apprenantId_deletedAt_idx" ON "Note"("apprenantId", "deletedAt");

-- CreateIndex
CREATE INDEX "Note_evaluationId_deletedAt_idx" ON "Note"("evaluationId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Note_evaluationId_apprenantId_key" ON "Note"("evaluationId", "apprenantId");

-- CreateIndex
CREATE INDEX "Sauvegarde_dateHeure_idx" ON "Sauvegarde"("dateHeure");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Log" ADD CONSTRAINT "Log_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Departement" ADD CONSTRAINT "Departement_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES "Enseignant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enseignant" ADD CONSTRAINT "Enseignant_departementId_fkey" FOREIGN KEY ("departementId") REFERENCES "Departement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Matiere" ADD CONSTRAINT "Matiere_departementId_fkey" FOREIGN KEY ("departementId") REFERENCES "Departement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Matiere" ADD CONSTRAINT "Matiere_anneeScolaireId_fkey" FOREIGN KEY ("anneeScolaireId") REFERENCES "AnneeScolaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursPlanifie" ADD CONSTRAINT "CoursPlanifie_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursPlanifie" ADD CONSTRAINT "CoursPlanifie_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "Enseignant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursPlanifie" ADD CONSTRAINT "CoursPlanifie_anneeScolaireId_fkey" FOREIGN KEY ("anneeScolaireId") REFERENCES "AnneeScolaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreneauHoraire" ADD CONSTRAINT "CreneauHoraire_coursPlanifieId_fkey" FOREIGN KEY ("coursPlanifieId") REFERENCES "CoursPlanifie"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Seance" ADD CONSTRAINT "Seance_coursPlanifieId_fkey" FOREIGN KEY ("coursPlanifieId") REFERENCES "CoursPlanifie"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Seance" ADD CONSTRAINT "Seance_creneauSourceId_fkey" FOREIGN KEY ("creneauSourceId") REFERENCES "CreneauHoraire"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Seance" ADD CONSTRAINT "Seance_anneeScolaireId_fkey" FOREIGN KEY ("anneeScolaireId") REFERENCES "AnneeScolaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Apprenant" ADD CONSTRAINT "Apprenant_tuteurId_fkey" FOREIGN KEY ("tuteurId") REFERENCES "Tuteur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Apprenant" ADD CONSTRAINT "Apprenant_anneeScolaireId_fkey" FOREIGN KEY ("anneeScolaireId") REFERENCES "AnneeScolaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoriqueApprenant" ADD CONSTRAINT "HistoriqueApprenant_apprenantId_fkey" FOREIGN KEY ("apprenantId") REFERENCES "Apprenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoriqueApprenant" ADD CONSTRAINT "HistoriqueApprenant_anneeScolaireId_fkey" FOREIGN KEY ("anneeScolaireId") REFERENCES "AnneeScolaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Presence" ADD CONSTRAINT "Presence_seanceId_fkey" FOREIGN KEY ("seanceId") REFERENCES "Seance"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Presence" ADD CONSTRAINT "Presence_apprenantId_fkey" FOREIGN KEY ("apprenantId") REFERENCES "Apprenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Examen" ADD CONSTRAINT "Examen_anneeScolaireId_fkey" FOREIGN KEY ("anneeScolaireId") REFERENCES "AnneeScolaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evaluation" ADD CONSTRAINT "Evaluation_examenId_fkey" FOREIGN KEY ("examenId") REFERENCES "Examen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evaluation" ADD CONSTRAINT "Evaluation_coursPlanifieId_fkey" FOREIGN KEY ("coursPlanifieId") REFERENCES "CoursPlanifie"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_evaluationId_fkey" FOREIGN KEY ("evaluationId") REFERENCES "Evaluation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_apprenantId_fkey" FOREIGN KEY ("apprenantId") REFERENCES "Apprenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Index d'unicité partielle PostgreSQL spécifiques à Remedia
CREATE UNIQUE INDEX "AnneeScolaire_une_en_cours_idx"
  ON "AnneeScolaire" ("statut")
  WHERE "statut" = 'EN_COURS';

CREATE UNIQUE INDEX "Apprenant_matricule_actif_idx"
  ON "Apprenant" ("matriculeScolaire")
  WHERE "matriculeScolaire" IS NOT NULL AND "deletedAt" IS NULL;

CREATE UNIQUE INDEX "Matiere_unique_active_idx"
  ON "Matiere" ("nom", "classe", "anneeScolaireId")
  WHERE "deletedAt" IS NULL;

CREATE UNIQUE INDEX "Seance_idempotence_idx"
  ON "Seance" ("coursPlanifieId", "creneauSourceId", "date")
  WHERE "creneauSourceId" IS NOT NULL AND "deletedAt" IS NULL;
