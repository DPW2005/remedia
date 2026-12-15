-- Ajout du champ specialite sur Matiere
ALTER TABLE "Matiere" ADD COLUMN "specialite" TEXT;

-- Conversion des anciennes classes spécialisées vers (classe socle, specialite)
UPDATE "Matiere"
SET
  "specialite" = CASE "classe"
    WHEN 'TROISIEME_ALL' THEN 'ALL'
    WHEN 'TROISIEME_ESP' THEN 'ESP'
    WHEN 'PC' THEN 'C'
    WHEN 'PD' THEN 'D'
    WHEN 'PA4_ALL' THEN 'ALL'
    WHEN 'PA4_ESP' THEN 'ESP'
    WHEN 'TC' THEN 'C'
    WHEN 'TD' THEN 'D'
    WHEN 'TA4_ALL' THEN 'ALL'
    WHEN 'TA4_ESP' THEN 'ESP'
    ELSE "specialite"
  END,
  "classe" = CASE "classe"
    WHEN 'TROISIEME_ALL' THEN 'TROISIEME'::"Classe"
    WHEN 'TROISIEME_ESP' THEN 'TROISIEME'::"Classe"
    WHEN 'PC' THEN 'PS'::"Classe"
    WHEN 'PD' THEN 'PS'::"Classe"
    WHEN 'PA4_ALL' THEN 'PA4'::"Classe"
    WHEN 'PA4_ESP' THEN 'PA4'::"Classe"
    WHEN 'TC' THEN 'TS'::"Classe"
    WHEN 'TD' THEN 'TS'::"Classe"
    WHEN 'TA4_ALL' THEN 'TA4'::"Classe"
    WHEN 'TA4_ESP' THEN 'TA4'::"Classe"
    ELSE "classe"
  END
WHERE "classe" IN (
  'TROISIEME_ALL',
  'TROISIEME_ESP',
  'PC',
  'PD',
  'PA4_ALL',
  'PA4_ESP',
  'TC',
  'TD',
  'TA4_ALL',
  'TA4_ESP'
);

-- Mise à jour des index sur Matiere
DROP INDEX IF EXISTS "Matiere_anneeScolaireId_classe_deletedAt_idx";
CREATE INDEX "Matiere_anneeScolaireId_classe_specialite_deletedAt_idx"
  ON "Matiere"("anneeScolaireId", "classe", "specialite", "deletedAt");

DROP INDEX IF EXISTS "Matiere_unique_active_idx";
CREATE UNIQUE INDEX "Matiere_unique_active_idx"
  ON "Matiere" ("nom", "classe", COALESCE("specialite", ''), "anneeScolaireId")
  WHERE "deletedAt" IS NULL;
