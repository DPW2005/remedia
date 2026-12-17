import { describe, expect, it } from "vitest";
import { FILTRE_TRONC_COMMUN } from "@/lib/constants";
import {
  calculerResultatsExamenClasse,
  calculerStatsEvaluation,
  calculerStatsResultatsExamen,
  determinerStatutEvaluation,
  filtrerEvaluationsExamen,
  trierApprenantsEvaluation,
  trierResultatsExamen,
} from "@/lib/services/notes.service";
import { noteItemSchema } from "@/lib/validators/examens";

describe("calcul des moyennes pondérées, rangs et décisions d'examen", () => {
  const matieres = [
    { evaluationId: "ev-maths", matiereNom: "Mathématiques", coefficient: 4 },
    { evaluationId: "ev-fr", matiereNom: "Français", coefficient: 2 },
  ];

  it("calcule moyenne pondérée, ex aequo (1, 1, 3) et place les incomplets en haut", () => {
    const res = calculerResultatsExamenClasse({
      matieres,
      seuilAdmission: 10,
      apprenants: [
        {
          id: "REM-2026-0001",
          nom: "ATEBA",
          prenom: "Brice",
          notesParEvaluation: { "ev-maths": 12, "ev-fr": 15 }, // (48+30)/6 = 13.00
        },
        {
          id: "REM-2026-0002",
          nom: "MBALLA",
          prenom: "Alice",
          notesParEvaluation: { "ev-maths": 12, "ev-fr": 15 }, // ex aequo 13.00
        },
        {
          id: "REM-2026-0003",
          nom: "FOTSING",
          prenom: "Kevin",
          notesParEvaluation: { "ev-maths": 8, "ev-fr": 10 }, // (32+20)/6 = 8.67 -> Refusé
        },
        {
          id: "REM-2026-0004",
          nom: "OWONA",
          prenom: "Clarisse",
          notesParEvaluation: { "ev-maths": 16, "ev-fr": null }, // Incomplet -> en haut
        },
      ],
    });

    expect(res).toHaveLength(4);

    // 1er : Incomplet en haut
    expect(res[0]).toMatchObject({
      apprenantId: "REM-2026-0004",
      incomplet: true,
      moyenne: null,
      rang: null,
      decision: "Incomplet",
      matieresManquantes: ["Français"],
    });

    // Ex aequo rang 1
    expect(res[1]).toMatchObject({
      apprenantId: "REM-2026-0001",
      moyenne: 13,
      rang: 1,
      decision: "Admis",
    });
    expect(res[2]).toMatchObject({
      apprenantId: "REM-2026-0002",
      moyenne: 13,
      rang: 1,
      decision: "Admis",
    });

    // Saut de rang à 3 et refusé
    expect(res[3]).toMatchObject({
      apprenantId: "REM-2026-0003",
      moyenne: 8.67,
      rang: 3,
      decision: "Refusé",
    });
  });

  it("distingue la note 0 d'une note manquante (null)", () => {
    const res = calculerResultatsExamenClasse({
      matieres,
      seuilAdmission: 10,
      apprenants: [
        {
          id: "REM-2026-0010",
          nom: "ZANG",
          prenom: "Paul",
          notesParEvaluation: { "ev-maths": 0, "ev-fr": 0 },
        },
      ],
    });
    expect(res[0]).toMatchObject({
      incomplet: false,
      moyenne: 0,
      rang: 1,
      decision: "Refusé",
    });
  });

  it("valide les notes décimales et accepte les saisies vides comme null", () => {
    const vide = noteItemSchema.safeParse({ apprenantId: "a1", valeur: "" });
    expect(vide.success).toBe(true);
    if (vide.success) expect(vide.data.valeur).toBeNull();

    const virgule = noteItemSchema.safeParse({ apprenantId: "a1", valeur: "14,25" });
    expect(virgule.success).toBe(true);
    if (virgule.success) expect(virgule.data.valeur).toBe(14.25);

    const horsBornes = noteItemSchema.safeParse({ apprenantId: "a1", valeur: "21" });
    expect(horsBornes.success).toBe(false);
  });

  it("calcule les statistiques d'une évaluation", () => {
    expect(calculerStatsEvaluation([10, 15.5, null, 0])).toEqual({
      saisies: 3,
      manquantes: 1,
      moyenne: 8.5,
      min: 0,
      max: 15.5,
    });
  });

  it("détermine le statut d'une évaluation (vide, incomplète, remplie)", () => {
    expect(determinerStatutEvaluation(0, 10)).toBe("VIDE");
    expect(determinerStatutEvaluation(0, 0)).toBe("VIDE");
    expect(determinerStatutEvaluation(4, 10)).toBe("INCOMPLETE");
    expect(determinerStatutEvaluation(10, 10)).toBe("REMPLIE");
    expect(determinerStatutEvaluation(12, 10)).toBe("REMPLIE");
  });

  it("filtre les évaluations par classe, spécialité et statut", () => {
    const evals = [
      { id: "e1", classe: "3ème" as const, specialite: null, statut: "REMPLIE" as const },
      { id: "e2", classe: "3ème" as const, specialite: "ALL", statut: "INCOMPLETE" as const },
      { id: "e3", classe: "PA4" as const, specialite: "SES", statut: "VIDE" as const },
      { id: "e4", classe: "TS" as const, specialite: "C", statut: "REMPLIE" as const },
    ];

    expect(
      filtrerEvaluationsExamen(evals, {
        classe: "3ème",
        specialite: FILTRE_TRONC_COMMUN,
        statut: "TOUS",
      }).map((e) => e.id),
    ).toEqual(["e1"]);

    expect(
      filtrerEvaluationsExamen(evals, {
        classe: "PA4",
        specialite: "SES",
        statut: "VIDE",
      }).map((e) => e.id),
    ).toEqual(["e3"]);

    expect(
      filtrerEvaluationsExamen(evals, {
        classe: "TOUTES",
        specialite: "TOUTES",
        statut: "REMPLIE",
      }).map((e) => e.id),
    ).toEqual(["e1", "e4"]);

    expect(
      filtrerEvaluationsExamen(evals, {
        classe: "TOUTES",
        specialite: "TOUTES",
        statut: "INCOMPLETE",
      }).map((e) => e.id),
    ).toEqual(["e2"]);
  });

  it("remplace les notes manquantes par 0 pour l'export et recalcule moyennes, rangs et tri", () => {
    const lignesExport = calculerResultatsExamenClasse({
      matieres,
      seuilAdmission: 10,
      remplacerManquantesParZero: true,
      apprenants: [
        {
          id: "REM-2026-0001",
          nom: "ATEBA",
          prenom: "Brice",
          notesParEvaluation: { "ev-maths": 12, "ev-fr": 15 }, // (48+30)/6 = 13.00 -> Rang 1
        },
        {
          id: "REM-2026-0004",
          nom: "OWONA",
          prenom: "Clarisse",
          notesParEvaluation: { "ev-maths": 16, "ev-fr": null }, // (64+0)/6 = 10.67 -> Admis Rang 2
        },
        {
          id: "REM-2026-0003",
          nom: "FOTSING",
          prenom: "Kevin",
          notesParEvaluation: { "ev-maths": 8, "ev-fr": null }, // (32+0)/6 = 5.33 -> Refusé Rang 3
        },
      ],
    });

    expect(lignesExport.map((l) => [l.apprenantId, l.moyenne, l.rang, l.decision])).toEqual([
      ["REM-2026-0001", 13, 1, "Admis"],
      ["REM-2026-0004", 10.67, 2, "Admis"],
      ["REM-2026-0003", 5.33, 3, "Refusé"],
    ]);
    expect(lignesExport[1]!.notes["ev-fr"]).toBe(0);
    expect(calculerStatsResultatsExamen(lignesExport)).toEqual({
      totalApprenants: 3,
      admis: 2,
      refuses: 1,
      incomplets: 0,
      tauxReussite: 66.7,
    });

    // Tri par nom croissant puis décroissant
    expect(
      trierResultatsExamen(lignesExport, "nomComplet", "asc").map((l) => l.nom),
    ).toEqual(["ATEBA", "FOTSING", "OWONA"]);
    expect(
      trierResultatsExamen(lignesExport, "nomComplet", "desc").map((l) => l.nom),
    ).toEqual(["OWONA", "FOTSING", "ATEBA"]);

    // Tri par moyenne croissant
    expect(
      trierResultatsExamen(lignesExport, "moyenne", "asc").map((l) => l.apprenantId),
    ).toEqual(["REM-2026-0003", "REM-2026-0004", "REM-2026-0001"]);

    // Tri par note d'une matière (Français décroissant)
    expect(
      trierResultatsExamen(lignesExport, "ev_ev-fr", "desc").map((l) => l.apprenantId),
    ).toEqual(["REM-2026-0001", "REM-2026-0003", "REM-2026-0004"]);
  });

  it("trie les apprenants en saisie de notes par Nom ou par ID (asc/desc)", () => {
    const eleves = [
      { id: "REM-2027-0010", nom: "ATEBA", prenom: "Jean" },
      { id: "REM-2027-0002", nom: "ZANG", prenom: "Lucie" },
      { id: "REM-2027-0005", nom: "FOTSING", prenom: "Paul" },
    ];

    expect(trierApprenantsEvaluation(eleves, "nom_asc").map((e) => e.nom)).toEqual([
      "ATEBA",
      "FOTSING",
      "ZANG",
    ]);
    expect(trierApprenantsEvaluation(eleves, "nom_desc").map((e) => e.nom)).toEqual([
      "ZANG",
      "FOTSING",
      "ATEBA",
    ]);
    expect(trierApprenantsEvaluation(eleves, "id_asc").map((e) => e.id)).toEqual([
      "REM-2027-0002",
      "REM-2027-0005",
      "REM-2027-0010",
    ]);
    expect(trierApprenantsEvaluation(eleves, "id_desc").map((e) => e.id)).toEqual([
      "REM-2027-0010",
      "REM-2027-0005",
      "REM-2027-0002",
    ]);
  });
});
