import { describe, expect, it } from "vitest";
import { detecterAnomalies } from "@/lib/services/anomalies.service";

describe("détection automatique des anomalies", () => {
  it("détecte les 7 catégories d'anomalies métier", () => {
    const anomalies = detecterAnomalies({
      aujourdHuiIso: "2026-12-09",
      seancesPasseesSansAppel: [
        {
          id: "s-1",
          dateIso: "2026-12-05",
          dateFr: "05/12/2026",
          heureDebut: "08:00",
          matiereNom: "Mathématiques",
          classe: "3ème",
        },
        {
          id: "s-futur",
          dateIso: "2026-12-12",
          dateFr: "12/12/2026",
          heureDebut: "08:00",
          matiereNom: "Français",
          classe: "3ème",
        },
      ],
      apprenants: [
        {
          id: "REM-2026-0001",
          nom: "MBALLA",
          prenom: "Brice",
          dateNaissanceIso: "2009-05-14",
          matriculeScolaire: "MAT01",
          classe: "3ème",
          statutActif: true,
          tuteurActifPresent: false,
          malade: true,
          detailsMaladie: null,
        },
        {
          id: "REM-2026-0002",
          nom: "MBALLA",
          prenom: "Brice",
          dateNaissanceIso: "2009-05-14",
          matriculeScolaire: "MAT02",
          classe: "3ème",
          statutActif: true,
          tuteurActifPresent: true,
          malade: false,
          detailsMaladie: null,
        },
        {
          id: "REM-2026-0003",
          nom: "OWONA",
          prenom: "Clarisse",
          dateNaissanceIso: "2008-03-01",
          matriculeScolaire: "MAT03",
          classe: "TA4ALL",
          statutActif: true,
          tuteurActifPresent: true,
          malade: false,
          detailsMaladie: null,
        },
      ],
      enseignants: [
        { id: "e-1", nom: "MVELE", prenom: "Gaston", nbCreneauxActifs: 0 },
      ],
      cours: [
        {
          id: "c-1",
          matiereNom: "Mathématiques",
          classe: "3ème",
          enseignantNomComplet: "TCHOUNKEU Marcel",
          nbCreneauxActifs: 0,
        },
      ],
      evaluations: [
        {
          id: "ev-1",
          examenId: "ex-1",
          examenNom: "Séquence 1",
          matiereNom: "Mathématiques",
          classe: "3ème",
          apprenantsAttendus: 10,
          notesSaisies: 8,
        },
      ],
    });

    const types = new Set(anomalies.map((a) => a.type));
    expect(types.has("SEANCE_SANS_APPEL")).toBe(true);
    expect(types.has("APPRENANT_SANS_TUTEUR")).toBe(true);
    expect(types.has("MALADE_SANS_DETAILS")).toBe(true);
    expect(types.has("DOUBLON_APPRENANT")).toBe(true);
    expect(types.has("EVALUATION_INCOMPLETE")).toBe(true);
    expect(types.has("ENSEIGNANT_SANS_CRENEAU")).toBe(true);
    expect(types.has("COURS_SANS_CRENEAU")).toBe(true);
    expect(types.has("CLASSE_SANS_COURS")).toBe(true);
    expect(anomalies.some((a) => a.id === "seance-s-futur")).toBe(false);
  });
});
