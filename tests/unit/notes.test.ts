import { describe, expect, it } from "vitest";
import {
  calculerResultatsExamenClasse,
  calculerStatsEvaluation,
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
});
