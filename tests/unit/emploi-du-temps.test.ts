import { describe, expect, it } from "vitest";
import { FILTRE_TRONC_COMMUN } from "@/lib/constants";
import {
  construireGrilleExportEdt,
  construireLignesClasseSpecialiteEdt,
  getCreneauxCelluleEdt,
  getJoursAffichesEdt,
  listerSpecialitesEdt,
  type CreneauEdtDto,
} from "@/lib/services/emploi-du-temps.service";

const CRENEAUX_EXEMPLE: CreneauEdtDto[] = [
  {
    id: "cr-1",
    coursPlanifieId: "cp-1",
    jourSemaine: 1,
    heureDebut: "16:00",
    heureFin: "18:00",
    salle: "Salle A1",
    matiereNom: "Mathématiques",
    classe: "3ème",
    specialite: null,
    enseignantId: "ens-1",
    enseignantNomComplet: "TCHOUNKEU Marcel",
    enseignantNom: "TCHOUNKEU",
    departementId: "d-1",
    departementNom: "Mathématiques",
  },
  {
    id: "cr-2",
    coursPlanifieId: "cp-2",
    jourSemaine: 5,
    heureDebut: "16:00",
    heureFin: "18:00",
    salle: "Salle B2",
    matiereNom: "Allemand",
    classe: "3ème",
    specialite: "ALL",
    enseignantId: "ens-2",
    enseignantNomComplet: "NGA Brigitte",
    enseignantNom: "NGA",
    departementId: "d-2",
    departementNom: "Langues",
  },
  {
    id: "cr-3",
    coursPlanifieId: "cp-3",
    jourSemaine: 6,
    heureDebut: "08:00",
    heureFin: "10:00",
    salle: "Salle A2",
    matiereNom: "Chinois",
    classe: "3ème",
    specialite: "Chinoise",
    enseignantId: "ens-2",
    enseignantNomComplet: "NGA Brigitte",
    enseignantNom: "NGA",
    departementId: "d-2",
    departementNom: "Langues",
  },
];

describe("emploi du temps hebdomadaire par créneaux (Classe & Spécialité)", () => {
  it("construit les 10 filières privilégiées plus les spécialités personnalisées et gère les filtres", () => {
    const couples = [{ classe: "3ème" as const, specialite: "Chinoise" }];

    const toutes = construireLignesClasseSpecialiteEdt({
      couplesSupplementaires: couples,
      filtreClasse: "TOUTES",
      filtreSpecialite: "TOUTES",
    });
    expect(toutes).toHaveLength(11);
    expect(toutes.some((l) => l.classe === "3ème" && l.specialite === "Chinoise")).toBe(true);

    const filtree3e = construireLignesClasseSpecialiteEdt({
      couplesSupplementaires: couples,
      filtreClasse: "3ème",
      filtreSpecialite: "TOUTES",
    });
    expect(filtree3e.map((l) => l.specialite)).toEqual(["ESP", "ALL", "Chinoise"]);

    const filtreeTronc = construireLignesClasseSpecialiteEdt({
      couplesSupplementaires: couples,
      filtreClasse: "3ème",
      filtreSpecialite: FILTRE_TRONC_COMMUN,
    });
    expect(filtreeTronc).toEqual([
      { cle: "3ème::__TRONC__", classe: "3ème", specialite: null },
    ]);

    expect(listerSpecialitesEdt(couples, "3ème")).toEqual(["ALL", "Chinoise", "ESP"]);
  });

  it("rattache les cours du tronc commun à chaque spécialité de la classe sans mélanger les spécialités", () => {
    const ligneAll = { cle: "3ème::ALL", classe: "3ème" as const, specialite: "ALL" };
    const ligneChinoise = {
      cle: "3ème::Chinoise",
      classe: "3ème" as const,
      specialite: "Chinoise",
    };

    expect(getCreneauxCelluleEdt(CRENEAUX_EXEMPLE, ligneAll, 1).map((c) => c.id)).toEqual(["cr-1"]);
    expect(getCreneauxCelluleEdt(CRENEAUX_EXEMPLE, ligneAll, 5).map((c) => c.id)).toEqual(["cr-2"]);
    expect(getCreneauxCelluleEdt(CRENEAUX_EXEMPLE, ligneAll, 6)).toEqual([]);

    expect(getCreneauxCelluleEdt(CRENEAUX_EXEMPLE, ligneChinoise, 1).map((c) => c.id)).toEqual([
      "cr-1",
    ]);
    expect(getCreneauxCelluleEdt(CRENEAUX_EXEMPLE, ligneChinoise, 5)).toEqual([]);
    expect(getCreneauxCelluleEdt(CRENEAUX_EXEMPLE, ligneChinoise, 6).map((c) => c.id)).toEqual([
      "cr-3",
    ]);
  });

  it("masque dimanche s'il n'y a pas de créneau et construit une grille d'export cohérente", () => {
    expect(getJoursAffichesEdt(CRENEAUX_EXEMPLE).map((j) => j.numero)).toEqual([1, 2, 3, 4, 5, 6]);

    const grille = construireGrilleExportEdt({
      creneaux: CRENEAUX_EXEMPLE,
      lignes: [{ cle: "3ème::Chinoise", classe: "3ème", specialite: "Chinoise" }],
    });
    expect(grille.entetes).toEqual([
      "Classe",
      "Spécialité",
      "Lundi",
      "Mardi",
      "Mercredi",
      "Jeudi",
      "Vendredi",
      "Samedi",
    ]);
    expect(grille.lignesFormatees[0]?.classe).toBe("3ème");
    expect(grille.lignesFormatees[0]?.specialite).toBe("Chinoise");
    expect(grille.lignesFormatees[0]?.cellules[0]).toContain("[TC] 16:00-18:00 Mathématiques");
    expect(grille.lignesFormatees[0]?.cellules[5]).toContain("08:00-10:00 Chinois");
  });
});
