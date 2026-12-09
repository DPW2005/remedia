import { StatutPresence } from "@prisma/client";

export interface ResumePresence {
  total: number;
  presents: number;
  absents: number;
  absentsJustifies: number;
  tauxPresence: number; // Pourcentage de présents sur le total (0..100, 1 décimale)
}

/**
 * Calcule les statistiques et le taux de présence à partir d'une liste de statuts.
 * Le taux représente la part des présences effectives (`PRESENT`) sur l'ensemble des appels enregistrés.
 */
export function calculerTauxPresence(statuts: readonly StatutPresence[]): ResumePresence {
  let presents = 0;
  let absents = 0;
  let absentsJustifies = 0;

  for (const s of statuts) {
    if (s === StatutPresence.PRESENT) presents += 1;
    else if (s === StatutPresence.ABSENT) absents += 1;
    else if (s === StatutPresence.ABSENT_JUSTIFIE) absentsJustifies += 1;
  }

  const total = presents + absents + absentsJustifies;
  const tauxPresence = total === 0 ? 0 : Math.round((presents / total) * 1000) / 10;

  return {
    total,
    presents,
    absents,
    absentsJustifies,
    tauxPresence,
  };
}
