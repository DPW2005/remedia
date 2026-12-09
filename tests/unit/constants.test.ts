import { describe, expect, it } from "vitest";
import {
  CLASSES_LISTE,
  CLASSES_PRIORITAIRES,
  classesPartagentEleves,
  getClassesApprenantsPourCours,
  getClassesSuiviesParApprenant,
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
});
