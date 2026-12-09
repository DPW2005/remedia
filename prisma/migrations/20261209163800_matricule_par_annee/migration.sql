-- Unicité du matricule scolaire scopée par année scolaire
DROP INDEX IF EXISTS "Apprenant_matricule_actif_idx";

CREATE UNIQUE INDEX "Apprenant_matricule_actif_idx"
  ON "Apprenant" ("matriculeScolaire", "anneeScolaireId")
  WHERE "matriculeScolaire" IS NOT NULL AND "deletedAt" IS NULL;
