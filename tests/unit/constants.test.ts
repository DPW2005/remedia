import { describe, expect, it } from "vitest";
import {
  CLASSES_LISTE,
  CLASSES_PRIORITAIRES,
  CLASSES_SOCLES,
  classesPartagentEleves,
  extraireClasseEtSpecialite,
  formaterClasseSpecialite,
  getClassesApprenantsPourCours,
  getClassesSuiviesParApprenant,
  normaliserSpecialite,
  resoudreClasseEffectiveApprenant,
  SPECIALITES_PAR_CLASSE_SOCLE,
} from "@/lib/constants";

describe("constantes et règles de classes Remedia", () => {
  it("contient exactement les 15 classes attendues", () => {
    expect(CLASSES_LISTE).toEqual([
      "3ème",
      "3èmeALL",
      "3èmeESP",
      "PS",
      "PC",
      "PD",
      "PA4",
      "PA4ESP",
      "PA4ALL",
      "TS",
      "TC",
      "TD",
      "TA4",
      "TA4ESP",
      "TA4ALL",
    ]);
  });

  it("met en avant les 5 classes prioritaires", () => {
    expect(CLASSES_PRIORITAIRES).toEqual(["3ème", "PS", "PA4", "TS", "TA4"]);
  });

  it("rattache les filières linguistiques et scientifiques à leur tronc commun", () => {
    expect(getClassesSuiviesParApprenant("3èmeALL")).toEqual(["3èmeALL", "3ème"]);
    expect(getClassesSuiviesParApprenant("3èmeESP")).toEqual(["3èmeESP", "3ème"]);
    expect(getClassesSuiviesParApprenant("PA4ALL")).toEqual(["PA4ALL", "PA4"]);
    expect(getClassesSuiviesParApprenant("TA4ESP")).toEqual(["TA4ESP", "TA4"]);
    expect(getClassesSuiviesParApprenant("PC")).toEqual(["PC", "PS"]);
    expect(getClassesSuiviesParApprenant("TC")).toEqual(["TC", "TS"]);
    expect(getClassesSuiviesParApprenant("PS")).toEqual(["PS"]);
  });

  it("inclut les spécialisations dans les cours du tronc commun", () => {
    expect(getClassesApprenantsPourCours("3ème")).toEqual(["3ème", "3èmeALL", "3èmeESP"]);
    expect(getClassesApprenantsPourCours("PS")).toEqual(["PS", "PC", "PD"]);
    expect(getClassesApprenantsPourCours("TS")).toEqual(["TS", "TC", "TD"]);
    expect(getClassesApprenantsPourCours("3èmeALL")).toEqual(["3èmeALL"]);
  });

  it("détecte les chevauchements d'élèves entre tronc commun et spécialisations", () => {
    expect(classesPartagentEleves("3ème", "3èmeALL")).toBe(true);
    expect(classesPartagentEleves("3èmeALL", "3ème")).toBe(true);
    expect(classesPartagentEleves("PS", "PC")).toBe(true);
    expect(classesPartagentEleves("TS", "TD")).toBe(true);
    expect(classesPartagentEleves("3èmeALL", "3èmeESP")).toBe(false);
    expect(classesPartagentEleves("PC", "PD")).toBe(false);
    expect(classesPartagentEleves("3ème", "PS")).toBe(false);
  });

  it("définit les 5 classes socles et leurs spécialités prédéfinies", () => {
    expect(CLASSES_SOCLES).toEqual(["3ème", "PS", "PA4", "TS", "TA4"]);
    expect(SPECIALITES_PAR_CLASSE_SOCLE["PS"]).toEqual(["C", "D"]);
    expect(SPECIALITES_PAR_CLASSE_SOCLE["TS"]).toEqual(["C", "D"]);
    expect(SPECIALITES_PAR_CLASSE_SOCLE["3ème"]).toEqual(["ESP", "ALL"]);
    expect(SPECIALITES_PAR_CLASSE_SOCLE["PA4"]).toEqual(["ESP", "ALL"]);
    expect(SPECIALITES_PAR_CLASSE_SOCLE["TA4"]).toEqual(["ESP", "ALL"]);
  });

  it("normalise, décompose et résout la classe effective selon la spécialité", () => {
    expect(normaliserSpecialite("  all ")).toBe("ALL");
    expect(normaliserSpecialite("Chinoise")).toBe("Chinoise");
    expect(normaliserSpecialite("   ")).toBeNull();

    expect(extraireClasseEtSpecialite("3èmeALL")).toEqual({ classe: "3ème", specialite: "ALL" });
    expect(extraireClasseEtSpecialite("PC")).toEqual({ classe: "PS", specialite: "C" });
    expect(extraireClasseEtSpecialite("PA4", "SES")).toEqual({ classe: "PA4", specialite: "SES" });

    expect(resoudreClasseEffectiveApprenant("3ème", "ALL")).toBe("3èmeALL");
    expect(resoudreClasseEffectiveApprenant("3ème", "ESP")).toBe("3èmeESP");
    expect(resoudreClasseEffectiveApprenant("PS", "C")).toBe("PC");
    expect(resoudreClasseEffectiveApprenant("TS", "D")).toBe("TD");
    expect(resoudreClasseEffectiveApprenant("3ème", "Chinoise")).toBe("3ème");
    expect(resoudreClasseEffectiveApprenant("PA4", "SES")).toBe("PA4");
    expect(resoudreClasseEffectiveApprenant("PS", "Technique")).toBe("PS");

    expect(formaterClasseSpecialite("3ème", "Chinoise")).toBe("3ème Chinoise");
    expect(formaterClasseSpecialite("PS", "C")).toBe("PS C");
  });
});
