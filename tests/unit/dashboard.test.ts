import { describe, expect, it } from "vitest";
import { StatutApprenant } from "@prisma/client";
import {
  calculerSeriesMensuelles,
  trierClassesPrioritairesDAbord,
} from "@/lib/services/dashboard.service";

describe("agrégations du tableau de bord", () => {
  it("reconstruit l'évolution de l'effectif actif et les inscriptions par mois", () => {
    const series = calculerSeriesMensuelles({
      dateDebutAnnee: new Date("2026-09-01T00:00:00Z"),
      dateFinAnnee: new Date("2026-11-30T00:00:00Z"),
      historiques: [
        {
          apprenantId: "REM-2026-0001",
          statut: StatutApprenant.ACTIF,
          dateEffet: new Date("2026-09-10T00:00:00Z"),
        },
        {
          apprenantId: "REM-2026-0002",
          statut: StatutApprenant.ACTIF,
          dateEffet: new Date("2026-10-05T00:00:00Z"),
        },
        {
          apprenantId: "REM-2026-0001",
          statut: StatutApprenant.SUSPENDU,
          dateEffet: new Date("2026-11-12T00:00:00Z"),
        },
      ],
      datesInscription: [
        new Date("2026-09-10T00:00:00Z"),
        new Date("2026-10-05T00:00:00Z"),
        new Date("2026-10-20T00:00:00Z"),
      ],
    });

    expect(series).toHaveLength(3);
    expect(series[0]).toMatchObject({ moisCle: "2026-09", effectifActif: 1, inscriptions: 1 });
    expect(series[1]).toMatchObject({ moisCle: "2026-10", effectifActif: 2, inscriptions: 2 });
    expect(series[2]).toMatchObject({ moisCle: "2026-11", effectifActif: 1, inscriptions: 0 });
  });

  it("place 3ème, PS, PA4, TS et TA4 en tête des classes", () => {
    const ordonnees = trierClassesPrioritairesDAbord();
    expect(ordonnees.slice(0, 5)).toEqual(["3ème", "PS", "PA4", "TS", "TA4"]);
    expect(ordonnees).toHaveLength(15);
  });
});
