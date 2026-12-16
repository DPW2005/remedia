import { describe, expect, it } from "vitest";
import {
  agregerActiviteModeles,
  detecterAppelsEnRetard,
} from "@/lib/services/activite.service";
import {
  normaliserDateImport,
  validerLignesApprenants,
  validerLignesNotes,
  validerLignesTuteurs,
} from "@/lib/services/import.service";

describe("import Excel et détection des appels en retard", () => {
  it("normalise les dates jj/mm/aaaa et AAAA-MM-JJ", () => {
    expect(normaliserDateImport("14/05/2010")).toBe("2010-05-14");
    expect(normaliserDateImport("2010-05-14")).toBe("2010-05-14");
    expect(normaliserDateImport("invalide")).toBeNull();
  });

  it("valide les apprenants Excel ligne par ligne et signale erreurs et doublons", () => {
    const apercu = validerLignesApprenants(
      [
        {
          numeroLigne: 2,
          valeurs: {
            nom: "MBALLA",
            prenom: "Brice",
            sexe: "M",
            date_naissance: "14/05/2010",
            classe: "3ème",
            specialite: "Chinoise",
            etablissement: "Lycée de Biyem-Assi",
            lieu_residence: "Kong",
            malade: "NON",
          },
        },
        {
          numeroLigne: 3,
          valeurs: {
            nom: "FOTSING",
            prenom: "Kevin",
            sexe: "M",
            date_naissance: "10/02/2009",
            classe: "CLASSE_INCONNUE",
            etablissement: "Collège Vogt",
            lieu_residence: "Kong",
            malade: "OUI",
            details_maladie: "",
          },
        },
        {
          numeroLigne: 4,
          valeurs: {
            nom: "MBALLA",
            prenom: "Brice",
            sexe: "M",
            date_naissance: "14/05/2010",
            classe: "3ème",
            specialite: "Chinoise",
            etablissement: "Lycée de Biyem-Assi",
            lieu_residence: "Kong",
            malade: "NON",
          },
        },
      ],
      { identites: new Set(), matricules: new Set() },
    );

    expect(apercu.valides).toHaveLength(1);
    expect(apercu.valides[0]?.classe).toBe("3ème");
    expect(apercu.valides[0]?.specialite).toBe("Chinoise");
    expect(apercu.erreurs).toHaveLength(1);
    expect(apercu.erreurs[0]?.ligne).toBe(3);
    expect(apercu.doublons).toHaveLength(1);
    expect(apercu.doublons[0]?.ligne).toBe(4);
  });

  it("valide les tuteurs et les notes Excel", () => {
    const tuts = validerLignesTuteurs(
      [
        {
          numeroLigne: 2,
          valeurs: {
            nom: "OWONA",
            prenom: "Marie",
            telephone: "699000202",
            lieu_residence: "Nkolbisson",
          },
        },
        {
          numeroLigne: 3,
          valeurs: { nom: "X", prenom: "Y", telephone: "123", lieu_residence: "" },
        },
      ],
      new Set(),
    );
    expect(tuts.valides).toHaveLength(1);
    expect(tuts.erreurs).toHaveLength(1);

    const notes = validerLignesNotes(
      [
        {
          numeroLigne: 2,
          valeurs: {
            apprenant_id: "REM-2026-0001",
            examen: "Séquence 1",
            matiere: "Mathématiques",
            classe: "3ème",
            note: "15,5",
          },
        },
        {
          numeroLigne: 3,
          valeurs: {
            apprenant_id: "REM-2026-0001",
            examen: "Séquence 1",
            matiere: "Mathématiques",
            classe: "3ème",
            note: "25",
          },
        },
      ],
      {
        apprenantsIds: new Set(["REM-2026-0001"]),
        evaluationsParCle: new Map([["SÉQUENCE 1::MATHÉMATIQUES::3ÈME", "ev-1"]]),
      },
    );
    expect(notes.valides).toHaveLength(1);
    expect(notes.valides[0]?.valeur).toBe(15.5);
    expect(notes.erreurs).toHaveLength(1);
  });

  it("détecte les séances sans appel dépassant le délai paramétré", () => {
    const retards = detecterAppelsEnRetard(
      [
        {
          id: "s-retard",
          dateIso: "2026-12-05",
          dateFr: "05/12/2026",
          heureFin: "10:00",
          matiereNom: "Mathématiques",
          classe: "3ème",
          enseignantNomComplet: "TCHOUNKEU Marcel",
        },
        {
          id: "s-recente",
          dateIso: "2026-12-09",
          dateFr: "09/12/2026",
          heureFin: "12:00",
          matiereNom: "Français",
          classe: "3ème",
          enseignantNomComplet: "ONDOA Jean-Claude",
        },
      ],
      24,
      new Date("2026-12-09T14:00:00Z"), // 15:00 Africa/Douala
    );
    expect(retards).toHaveLength(1);
    expect(retards[0]?.seanceId).toBe("s-retard");
    expect(retards[0]?.retardHeures).toBeGreaterThanOrEqual(24);
  });

  it("formate classe et spécialité dans les retards d'appel et agrège les modèles mis à jour", () => {
    const retards = detecterAppelsEnRetard(
      [
        {
          id: "s-ses",
          dateIso: "2026-12-05",
          dateFr: "05/12/2026",
          heureFin: "18:00",
          matiereNom: "Économie",
          classe: "PA4",
          specialite: "SES",
          enseignantNomComplet: "M. NGONO",
        },
      ],
      24,
      new Date("2026-12-09T14:00:00Z"),
    );
    expect(retards[0]?.classe).toBe("PA4");
    expect(retards[0]?.specialite).toBe("SES");
    expect(retards[0]?.classeAffichee).toBe("PA4 SES");

    const synthese = agregerActiviteModeles({
      apprenants: [
        { id: "a1", classe: "3ème", specialite: "ALL", statut: "ACTIF" },
        { id: "a2", classe: "3ème", specialite: "ALL", statut: "SUSPENDU" },
        { id: "a3", classe: "PA4", specialite: "SES", statut: "ACTIF" },
      ],
      matieres: [
        { classe: "3ème", specialite: null },
        { classe: "PA4", specialite: "SES" },
      ],
      nbCoursPlanifies: 2,
      creneaux: [{ jourSemaine: 1 }, { jourSemaine: 3 }, { jourSemaine: 6 }],
      seances: [
        { statut: "TENUE", avecAppel: true },
        { statut: "PLANIFIEE", avecAppel: false },
        { statut: "ANNULEE", avecAppel: false },
      ],
      nbExamens: 1,
      evaluations: [
        { classe: "3ème", specialite: null, notesApprenantIds: ["a1", "a3"] },
        { classe: "PA4", specialite: "SES", notesApprenantIds: [] },
      ],
    });

    expect(synthese.apprenants.actifs).toBe(2);
    expect(synthese.apprenants.suspendus).toBe(1);
    expect(synthese.apprenants.parClasseSpecialite.map((l) => [l.libelle, l.actifs, l.total])).toEqual([
      ["3ème ALL", 1, 2],
      ["PA4 SES", 1, 1],
    ]);
    expect(synthese.pedagogie).toMatchObject({
      matieresTotal: 2,
      matieresTroncCommun: 1,
      matieresSpecialisees: 1,
      creneauxFixes: 1,
      creneauxVariables: 2,
    });
    expect(synthese.seances).toMatchObject({
      total: 3,
      tenues: 1,
      planifiees: 1,
      annulees: 1,
      avecAppel: 1,
    });
    expect(synthese.examens).toMatchObject({
      total: 1,
      evaluationsTotal: 2,
      evaluationsRemplies: 1,
      evaluationsVides: 1,
      notesSaisies: 2,
    });
  });
});
