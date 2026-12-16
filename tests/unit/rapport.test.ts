import { StatutApprenant, StatutPresence, StatutSeance } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { calculerDonneesRapport } from "@/lib/services/rapport.service";

describe("rapports périodiques par classe et spécialité", () => {
  it("agrège les effectifs, présences et examens par couple (Classe, Spécialité) en incluant le tronc commun", () => {
    const base = calculerDonneesRapport({
      anneeLibelle: "2026-2027",
      periodeLabel: "Bilan trimestriel",
      dateDebutMs: Date.UTC(2026, 9, 1),
      dateFinMsInclus: Date.UTC(2026, 11, 31, 23, 59, 59),
      dateDebutFr: "01/10/2026",
      dateFinFr: "31/12/2026",
      seuilAdmission: 10,
      apprenants: [
        {
          id: "REM-1",
          nom: "ATEBA",
          prenom: "Brice",
          classe: "3ème",
          specialite: "ALL",
          statut: StatutApprenant.ACTIF,
          aBadge: true,
          dateEnregistrementMs: Date.UTC(2026, 9, 5),
        },
        {
          id: "REM-2",
          nom: "BELLA",
          prenom: "Aline",
          classe: "PA4",
          specialite: "SES",
          statut: StatutApprenant.ACTIF,
          dateEnregistrementMs: Date.UTC(2026, 10, 12),
        },
      ],
      seances: [{ statut: StatutSeance.TENUE }, { statut: StatutSeance.ANNULEE }],
      presences: [
        {
          statut: StatutPresence.PRESENT,
          apprenantClasse: "3ème",
          apprenantSpecialite: "ALL",
        },
        {
          statut: StatutPresence.ABSENT,
          apprenantClasse: "PA4",
          apprenantSpecialite: "SES",
        },
      ],
      examens: [
        {
          id: "ex-1",
          nom: "Séquence 1",
          dateDebutFr: "01/11/2026",
          dateFinFr: "05/11/2026",
          evaluations: [
            // Tronc commun 3ème + spécialité ALL
            {
              id: "ev-maths-3",
              matiereNom: "Mathématiques",
              classe: "3ème",
              specialite: null,
              coefficient: 4,
              notes: [{ apprenantId: "REM-1", valeur: 14 }],
            },
            {
              id: "ev-all-3",
              matiereNom: "Allemand",
              classe: "3ème",
              specialite: "ALL",
              coefficient: 2,
              notes: [{ apprenantId: "REM-1", valeur: 12 }],
            },
            // Spécialité personnalisée PA4 SES
            {
              id: "ev-ses",
              matiereNom: "SES",
              classe: "PA4",
              specialite: "SES",
              coefficient: 3,
              notes: [{ apprenantId: "REM-2", valeur: 8 }],
            },
          ],
        },
      ],
    });

    expect(base.badges).toEqual({
      totalAvecBadge: 1,
      actifsAvecBadge: 1,
      actifsSansBadge: 1,
      tauxActifs: 50,
    });
    expect(base.presencesParClasse.map((c) => [c.classe, c.specialite, c.presents, c.absents, c.badgesProduits])).toEqual([
      ["3ème", "ALL", 1, 0, 1],
      ["PA4", "SES", 0, 1, 0],
    ]);

    const resEx = base.examens[0]!.resultatsParClasse;
    expect(resEx).toHaveLength(2);
    expect(resEx[0]).toMatchObject({
      classe: "3ème",
      specialite: "ALL",
      total: 1,
      admis: 1,
      refuses: 0,
      moyenneClasse: 13.33, // (14*4 + 12*2) / 6 = 80 / 6 = 13.33
    });
    expect(resEx[1]).toMatchObject({
      classe: "PA4",
      specialite: "SES",
      total: 1,
      admis: 0,
      refuses: 1,
      moyenneClasse: 8,
    });

    // Filtrage sur PA4 / SES uniquement
    const filtrePa4Ses = calculerDonneesRapport({
      anneeLibelle: "2026-2027",
      periodeLabel: "Bilan PA4 SES",
      dateDebutMs: Date.UTC(2026, 9, 1),
      dateFinMsInclus: Date.UTC(2026, 11, 31, 23, 59, 59),
      dateDebutFr: "01/10/2026",
      dateFinFr: "31/12/2026",
      seuilAdmission: 10,
      filtreClasse: "PA4",
      filtreSpecialite: "SES",
      apprenants: [
        {
          id: "REM-1",
          nom: "ATEBA",
          prenom: "Brice",
          classe: "3ème",
          specialite: "ALL",
          statut: StatutApprenant.ACTIF,
          aBadge: true,
          dateEnregistrementMs: Date.UTC(2026, 9, 5),
        },
        {
          id: "REM-2",
          nom: "BELLA",
          prenom: "Aline",
          classe: "PA4",
          specialite: "SES",
          statut: StatutApprenant.ACTIF,
          dateEnregistrementMs: Date.UTC(2026, 10, 12),
        },
      ],
      seances: [],
      presences: [],
      examens: [],
    });

    expect(filtrePa4Ses.presencesParClasse).toHaveLength(1);
    expect(filtrePa4Ses.presencesParClasse[0]?.classeAffichee).toBe("PA4 SES");
  });
});
