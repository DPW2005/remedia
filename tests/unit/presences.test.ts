import { describe, expect, it } from "vitest";
import { StatutPresence } from "@prisma/client";
import { calculerTauxPresence } from "@/lib/services/presences.service";
import { enregistrerAppelSchema } from "@/lib/validators/seances";

describe("calcul du taux de présence et validation de l'appel", () => {
  it("calcule le taux de présence à 1 décimale", () => {
    const res = calculerTauxPresence([
      StatutPresence.PRESENT,
      StatutPresence.PRESENT,
      StatutPresence.PRESENT,
      StatutPresence.ABSENT,
      StatutPresence.ABSENT_JUSTIFIE,
    ]);
    expect(res).toEqual({
      total: 5,
      presents: 3,
      absents: 1,
      absentsJustifies: 1,
      tauxPresence: 60,
    });
  });

  it("retourne 0 % lorsqu'aucun appel n'est enregistré", () => {
    expect(calculerTauxPresence([]).tauxPresence).toBe(0);
  });

  it("exige un motif lorsqu'un apprenant est ABSENT_JUSTIFIE", () => {
    const sansMotif = enregistrerAppelSchema.safeParse({
      seanceId: "s-1",
      presences: [
        { apprenantId: "REM-2026-0001", statut: StatutPresence.ABSENT_JUSTIFIE, motif: "" },
      ],
    });
    expect(sansMotif.success).toBe(false);

    const avecMotif = enregistrerAppelSchema.safeParse({
      seanceId: "s-1",
      presences: [
        {
          apprenantId: "REM-2026-0001",
          statut: StatutPresence.ABSENT_JUSTIFIE,
          motif: "Maladie",
        },
        { apprenantId: "REM-2026-0002", statut: StatutPresence.ABSENT, motif: null },
      ],
    });
    expect(avecMotif.success).toBe(true);
  });
});
