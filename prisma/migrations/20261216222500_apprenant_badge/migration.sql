-- Ajout du suivi de production de badge sur Apprenant
ALTER TABLE "Apprenant" ADD COLUMN "aBadge" BOOLEAN NOT NULL DEFAULT false;

-- Index dédié aux requêtes de sélection / filtrage des badges
CREATE INDEX "Apprenant_anneeScolaireId_aBadge_statut_deletedAt_idx"
  ON "Apprenant"("anneeScolaireId", "aBadge", "statut", "deletedAt");
