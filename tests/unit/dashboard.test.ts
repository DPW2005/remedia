import { describe, expect, it } from "vitest";
import { StatutApprenant } from "@prisma/client";
import {
  calculerSeriesMensuelles,
  trierClassesPrioritairesDAbord,
  trierCouplesClasseSpecialite,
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

  it("réconcilie l'évolution de l'effectif actif avec la table Apprenant (sans historique ou statut modifié en BD)", () => {
    const series = calculerSeriesMensuelles({
      dateDebutAnnee: new Date("2026-09-01T00:00:00Z"),
      dateFinAnnee: new Date("2026-12-31T00:00:00Z"),
      historiques: [
        {
          apprenantId: "A1",
          statut: StatutApprenant.ACTIF,
          dateEffet: new Date("2026-09-05T00:00:00Z"),
        },
        {
          apprenantId: "A2",
          statut: StatutApprenant.SUSPENDU,
          dateEffet: new Date("2026-10-10T00:00:00Z"),
        },
      ],
      datesInscription: [],
      apprenants: [
        // A1 présent dans l'historique et toujours ACTIF
        {
          id: "A1",
          statut: StatutApprenant.ACTIF,
          dateEnregistrement: new Date("2026-09-05T00:00:00Z"),
        },
        // A2 réactivé en BD directement sans nouvelle ligne d'historique
        {
          id: "A2",
          statut: StatutApprenant.ACTIF,
          dateEnregistrement: new Date("2026-09-05T00:00:00Z"),
          updatedAt: new Date("2026-11-15T00:00:00Z"),
        },
        // A3 créé/importé sans aucune ligne HistoriqueApprenant
        {
          id: "A3",
          statut: StatutApprenant.ACTIF,
          dateEnregistrement: new Date("2026-12-03T00:00:00Z"),
        },
      ],
      maintenant: new Date("2026-12-16T00:00:00Z"),
    });

    expect(series).toHaveLength(4);
    expect(series[0]).toMatchObject({ moisCle: "2026-09", effectifActif: 1, inscriptions: 2 });
    expect(series[1]).toMatchObject({ moisCle: "2026-10", effectifActif: 1, inscriptions: 0 });
    expect(series[2]).toMatchObject({ moisCle: "2026-11", effectifActif: 2, inscriptions: 0 });
    // Décembre : exactement 3 actifs = A1 + A2 + A3
    expect(series[3]).toMatchObject({ moisCle: "2026-12", effectifActif: 3, inscriptions: 1 });
  });

  it("trie les couples (Classe, Spécialité) dans l'ordre officiel des classes et spécialités", () => {
    const tries = trierCouplesClasseSpecialite([
      { classe: "PA4", specialite: "SES" },
      { classe: "3ème", specialite: "Chinoise" },
      { classe: "3ème", specialite: "ALL" },
      { classe: "3ème", specialite: "ESP" },
      { classe: "PA4", specialite: "ESP" },
    ]);
    expect(tries.map((x) => `${x.classe} ${x.specialite}`)).toEqual([
      "3ème ESP",
      "3ème ALL",
      "3ème Chinoise",
      "PA4 ESP",
      "PA4 SES",
    ]);
  });
});
