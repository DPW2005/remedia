import { describe, expect, it } from "vitest";
import {
  detecterAnomalies,
  GROUPES_TYPES_ANOMALIES,
  LIBELLES_TYPES_ANOMALIES,
  type TypeAnomalie,
} from "@/lib/services/anomalies.service";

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
          aBadge: false,
          etablissement: "",
          tuteurTelephone: null,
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
          aBadge: false,
          etablissement: "",
          tuteurTelephone: null,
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

  it("détecte les nouvelles anomalies (spécialités, conflits, examens, départements, absences) et couvre toute la liste déroulante", () => {
    const anomalies = detecterAnomalies({
      aujourdHuiIso: "2026-12-09",
      seancesPasseesSansAppel: [],
      absencesJustifieesSansMotif: [
        {
          presenceId: "pr-1",
          seanceId: "s-10",
          dateFr: "08/12/2026",
          matiereNom: "Français",
          apprenantNomComplet: "NDOUMBE Jean",
        },
      ],
      apprenants: [
        {
          id: "REM-2026-0010",
          nom: "KAMGANG",
          prenom: "Luc",
          dateNaissanceIso: "2009-01-10",
          matriculeScolaire: null,
          classe: "PA4",
          specialite: null,
          statutActif: true,
          tuteurActifPresent: true,
          aBadge: false,
          etablissement: "",
          tuteurTelephone: null,
          malade: false,
          detailsMaladie: null,
        },
        {
          id: "REM-2026-0011",
          nom: "BELLA",
          prenom: "Aline",
          dateNaissanceIso: "2009-02-12",
          matriculeScolaire: null,
          classe: "PA4",
          specialite: "SES",
          statutActif: true,
          tuteurActifPresent: true,
          aBadge: false,
          etablissement: "",
          tuteurTelephone: null,
          malade: false,
          detailsMaladie: null,
        },
      ],
      enseignants: [],
      departements: [{ id: "d-1", nom: "Lettres", responsableActifPresent: false }],
      matieres: [
        {
          id: "m-1",
          nom: "Philosophie",
          classe: "TA4",
          specialite: "ESP",
          nbCoursPlanifies: 0,
        },
      ],
      cours: [
        {
          id: "c-pa4-all",
          matiereNom: "Allemand",
          classe: "PA4",
          specialite: "ALL",
          enseignantNomComplet: "M. DUPONT",
          nbCreneauxActifs: 1,
        },
      ],
      creneaux: [
        {
          id: "cr-1",
          jourSemaine: 3,
          heureDebut: "14:00",
          heureFin: "16:00",
          salle: "Salle A",
          enseignantId: "ens-1",
          enseignantNomComplet: "M. DUPONT",
          matiereNom: "Allemand",
          classe: "PA4",
          specialite: "ALL",
        },
        {
          id: "cr-2",
          jourSemaine: 3,
          heureDebut: "15:00",
          heureFin: "17:00",
          salle: "Salle B",
          enseignantId: "ens-1",
          enseignantNomComplet: "M. DUPONT",
          matiereNom: "Histoire",
          classe: "PA4",
          specialite: "SES",
        },
      ],
      examens: [{ id: "ex-vide", nom: "Séquence 2", nbEvaluations: 0 }],
      evaluations: [
        {
          id: "ev-sans-app",
          examenId: "ex-1",
          examenNom: "Séquence 1",
          matiereNom: "Chinois",
          classe: "3ème",
          specialite: "Chinoise",
          apprenantsAttendus: 0,
          notesSaisies: 0,
        },
      ],
    });

    const types = new Set(anomalies.map((a) => a.type));
    expect(types.has("ABSENCE_JUSTIFIEE_SANS_MOTIF")).toBe(true);
    expect(types.has("APPRENANT_SANS_SPECIALITE")).toBe(true);
    expect(types.has("DEPARTEMENT_SANS_RESPONSABLE")).toBe(true);
    expect(types.has("MATIERE_SANS_COURS")).toBe(true);
    expect(types.has("CONFLIT_CRENEAU")).toBe(true);
    expect(types.has("EXAMEN_SANS_EVALUATION")).toBe(true);
    expect(types.has("EVALUATION_SANS_APPRENANT")).toBe(true);
    expect(types.has("APPRENANT_SANS_BADGE")).toBe(true);
    expect(types.has("BADGE_DONNEES_MANQUANTES")).toBe(true);
    // PA4 SES n'a ni cours PA4 tronc commun ni cours PA4 SES (seul PA4 ALL existe)
    expect(anomalies.some((a) => a.type === "CLASSE_SANS_COURS" && a.titre.includes("PA4 SES"))).toBe(
      true,
    );

    // Tous les types définis doivent être présents sans doublon dans GROUPES_TYPES_ANOMALIES
    const typesGroupes = GROUPES_TYPES_ANOMALIES.flatMap((g) => g.types);
    expect(new Set(typesGroupes).size).toBe(typesGroupes.length);
    expect(new Set(typesGroupes)).toEqual(
      new Set(Object.keys(LIBELLES_TYPES_ANOMALIES) as TypeAnomalie[]),
    );
  });
});
