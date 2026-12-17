import { describe, expect, it } from "vitest";
import { CLASSES_SOCLES } from "@/lib/constants";
import { apprenantFormSchema, tuteurSchema } from "@/lib/validators/apprenants";

describe("validation des formulaires apprenants et tuteurs", () => {
  it("valide un tuteur complet", () => {
    const ok = tuteurSchema.safeParse({
      nom: "MBALLA",
      prenom: "Jean",
      lieuResidence: "Kong",
      telephone: "677000101",
    });
    expect(ok.success).toBe(true);
  });

  it("exige les détails médicaux uniquement si malade = true", () => {
    const base = {
      nom: "FOTSING",
      prenom: "Brice",
      sexe: "M",
      etablissement: "Lycée de Biyem-Assi",
      dateNaissance: "2009-05-14",
      classe: "3ème",
      specialite: "ALL",
      matriculeScolaire: "",
      lieuResidence: "Kong",
      anneeScolaireId: "annee-1",
      modeTuteur: "EXISTANT",
      tuteurId: "tut-1",
    };

    const maladeSansDetails = apprenantFormSchema.safeParse({
      ...base,
      malade: true,
      detailsMaladie: "",
    });
    expect(maladeSansDetails.success).toBe(false);

    const maladeAvecDetails = apprenantFormSchema.safeParse({
      ...base,
      malade: true,
      detailsMaladie: "Asthme léger",
    });
    expect(maladeAvecDetails.success).toBe(true);

    const sainSansMatricule = apprenantFormSchema.safeParse({
      ...base,
      malade: false,
      detailsMaladie: "",
    });
    expect(sainSansMatricule.success).toBe(true);
    if (sainSansMatricule.success) {
      expect(sainSansMatricule.data.matriculeScolaire).toBeNull();
    }
  });

  it("autorise la création inline d'un nouveau tuteur à l'inscription", () => {
    const ok = apprenantFormSchema.safeParse({
      nom: "OWONA",
      prenom: "Clarisse",
      sexe: "F",
      etablissement: "Collège Vogt",
      dateNaissance: "2008-11-02",
      classe: "PS",
      specialite: "C",
      lieuResidence: "Nkolbisson",
      anneeScolaireId: "annee-1",
      malade: false,
      modeTuteur: "NOUVEAU",
      nouveauTuteur: {
        nom: "OWONA",
        prenom: "Albert",
        telephone: "699112233",
        lieuResidence: "Nkolbisson",
      },
    });
    expect(ok.success).toBe(true);
  });

  it("accepte les 5 classes socles avec spécialités prédéfinies ou personnalisées et refuse les anciennes classes composées", () => {
    const base = {
      nom: "OWONA",
      prenom: "Clarisse",
      sexe: "F",
      etablissement: "Collège Vogt",
      dateNaissance: "2008-11-02",
      lieuResidence: "Nkolbisson",
      anneeScolaireId: "annee-1",
      malade: false,
      modeTuteur: "AUCUN",
    };

    for (const classeComposee of ["3èmeALL", "3èmeESP", "PC", "PD", "PA4ALL", "TC", "TA4ESP"]) {
      const res = apprenantFormSchema.safeParse({
        ...base,
        classe: classeComposee,
        specialite: "ALL",
      });
      expect(res.success).toBe(false);
    }

    for (const classeValide of CLASSES_SOCLES) {
      const res = apprenantFormSchema.safeParse({
        ...base,
        classe: classeValide,
        specialite: "Chinoise",
      });
      expect(res.success).toBe(true);
    }

    const sansSpecialite = apprenantFormSchema.safeParse({
      ...base,
      classe: "PA4",
      specialite: "   ",
    });
    expect(sansSpecialite.success).toBe(false);

    const normalisee = apprenantFormSchema.safeParse({
      ...base,
      classe: "3ème",
      specialite: "  esp ",
    });
    expect(normalisee.success).toBe(true);
    if (normalisee.success) {
      expect(normalisee.data.specialite).toBe("ESP");
    }
  });
});
